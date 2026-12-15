import { useCallback } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { drawSong, recordSongPlay, shuffle } from '@/lib/song-drawing';
import { correctSlotIndex, insertAtSlot, mergedTimeline, nextTeamInOrder } from '@/lib/timeline';
import type { CurrentRound, Song, TeamRow, TimelineEntry } from '@/lib/types';

// 4 digits (not the old 6-char alphanumeric) — Host Setup's Join screen is a
// literal number pad, which can't produce letters. Plenty of headroom at
// personal-game-night scale, and the existing collision-retry loop below
// covers the rest.
function generateRoomCode(): string {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
}

const UNIQUE_VIOLATION = '23505';

// GM-only write operations (§7).
export function useGmActions() {
  const { session: authSession } = useAuth();
  const gmUserId = authSession?.user.id;

  const createSession = useCallback(
    async (
      teams: { name: string; colorIndex: number }[],
      targetScore: number,
      gmTeamIndex: number | null = null,
      screencastMode = false,
      stealEnabled = false
    ): Promise<{ sessionId: string; code: string }> => {
      if (!gmUserId) throw new Error('Not signed in yet — try again in a moment.');

      let sessionId: string | null = null;
      let code = '';
      for (let attempt = 0; attempt < 5 && !sessionId; attempt++) {
        code = generateRoomCode();
        const { data, error } = await supabase
          .from('sessions')
          .insert({ code, gm_user_id: gmUserId, target_score: targetScore, status: 'lobby', screencast_mode: screencastMode, steal_enabled: stealEnabled })
          .select('id')
          .single();

        if (error) {
          if (error.code === UNIQUE_VIOLATION) continue; // code collision, retry with a new one
          throw error;
        }
        sessionId = data.id;
      }
      if (!sessionId) throw new Error('Could not generate a unique room code — please try again.');

      // Seed cards need real records now — this GM can read song_library
      // since the session row above already makes them qualify (RLS §4).
      const { data: library, error: libraryError } = await supabase
        .from('song_library')
        .select('id, title, artist, release_date')
        .eq('for_review', false);
      if (libraryError) throw libraryError;
      if (!library || library.length < teams.length) {
        throw new Error('Not enough songs in the library to seed every team.');
      }
      const seedSongs = shuffle(library).slice(0, teams.length);

      // order()'s column must be part of select() for a bulk insert's
      // RETURNING — PostgREST otherwise errors with "column does not exist".
      const { data: teamRows, error: teamsError } = await supabase
        .from('teams')
        .insert(
          teams.map((team, index) => ({
            session_id: sessionId,
            name: team.name,
            turn_order: index,
            color_index: team.colorIndex,
            is_gm_team: index === gmTeamIndex,
            seed_card: {
              id: seedSongs[index].id,
              title: seedSongs[index].title,
              artist: seedSongs[index].artist,
              releaseDate: seedSongs[index].release_date,
            },
          }))
        )
        .select('id, turn_order')
        .order('turn_order');
      if (teamsError) throw teamsError;

      // First team's turn by default so the turn indicator has something to show.
      await supabase.from('sessions').update({ current_team_id: teamRows[0].id }).eq('id', sessionId);

      return { sessionId, code };
    },
    [gmUserId]
  );

  // Draws a song, logs the play against this GM's history, and publishes
  // only the opaque {song_id, preview_url, phase} to the shared session row
  // — title/artist/date never leave this device (§4).
  const playSong = useCallback(
    async (sessionId: string): Promise<Song> => {
      if (!gmUserId) throw new Error('Not signed in yet — try again in a moment.');

      const song = await drawSong(sessionId, gmUserId);
      if (!song) throw new Error('No songs left to draw from the library for this room.');

      await recordSongPlay(gmUserId, song.id);

      // Goes straight to `awaiting_placement` — the song plays and the team
      // can tap a slot at the same time, no separate "ready for guess" step
      // (Spotlight Stage's merged `isPlacing` state).
      const currentRound: CurrentRound = { song_id: song.id, preview_url: song.previewUrl, phase: 'awaiting_placement' };
      await supabase.from('sessions').update({ current_round: currentRound, status: 'playing' }).eq('id', sessionId);

      return song;
    },
    [gmUserId]
  );

  // Spends 3 tokens to discard the current song and draw a fresh one for the
  // same team, restarting the round from `awaiting_placement` (§5's Trading rule).
  const tradeSong = useCallback(
    async (params: { sessionId: string; team: TeamRow; discardedSongId: string }): Promise<Song> => {
      const { sessionId, team, discardedSongId } = params;
      if (!gmUserId) throw new Error('Not signed in yet — try again in a moment.');
      if (team.tokens < 3) throw new Error('Not enough tokens to trade.');

      const song = await drawSong(sessionId, gmUserId);
      if (!song) throw new Error('No songs left to draw from the library for this room.');

      await supabase.from('teams').update({ tokens: team.tokens - 3 }).eq('id', team.id);
      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'trade', song_id: discardedSongId });

      await recordSongPlay(gmUserId, song.id);
      const currentRound: CurrentRound = { song_id: song.id, preview_url: song.previewUrl, phase: 'awaiting_placement' };
      await supabase.from('sessions').update({ current_round: currentRound }).eq('id', sessionId);

      return song;
    },
    [gmUserId]
  );

  // Placement is auto-judged against the real release date — no GM
  // judgment call here, just the tap. Returns whether it was correct so the
  // caller can show that result immediately (GM-only, not persisted).
  const placeCard = useCallback(
    async (params: {
      sessionId: string;
      team: TeamRow;
      song: Song;
      slotIndex: number;
      currentRound: CurrentRound;
    }): Promise<boolean> => {
      const { sessionId, team, song, slotIndex, currentRound } = params;
      const merged = mergedTimeline(team);
      const correct = correctSlotIndex(merged, song.releaseDate) === slotIndex;

      // The actual insert into `teams.timeline` is deferred to
      // judgeTokenGuess below, even though correctness is already decided
      // here — `teams.timeline` is the always-visible shared board (by
      // design, every player sees every team's full board at all times),
      // so writing it now would reveal the song exactly as much as
      // broadcasting title/artist would. Both stay withheld until the GM
      // has judged the bonus.
      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'placement', song_id: song.id, correct });

      // Goes straight to `awaiting_token_guess` — the placement result and
      // bonus judging question show together in one merged overlay (no
      // separate "reveal, then choose whether to attempt the bonus" step).
      // Identity (and the board update for a correct placement) only
      // happens once judgeTokenGuess below resolves the round — every
      // device still sees it the moment it's no longer a secret worth
      // keeping, just not a beat early.
      const next: CurrentRound = {
        ...currentRound,
        phase: 'awaiting_token_guess',
        placement_correct: correct,
      };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);

      return correct;
    },
    []
  );

  const judgeTokenGuess = useCallback(
    async (params: {
      sessionId: string;
      team: TeamRow;
      song: Song;
      correct: boolean;
      currentRound: CurrentRound;
      // Whether a missed guess should route to the steal offer instead of
      // resolving straight away — the caller already knows session.steal_enabled
      // and the team count, no reason to duplicate that check in here.
      stealEligible: boolean;
    }) => {
      const { sessionId, team, song, correct, currentRound, stealEligible } = params;

      // Recomputes the same insert position placeCard already decided on —
      // safe since nothing else can write to this team's timeline between
      // the two calls (single-GM-device model), and cheaper than plumbing
      // the original slotIndex through the broadcast just to avoid a
      // recompute.
      if (currentRound.placement_correct) {
        const insertIndex = correctSlotIndex(team.timeline, song.releaseDate);
        const newTimeline = insertAtSlot(team.timeline, insertIndex, song);
        await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
      }

      if (correct) {
        await supabase.from('teams').update({ tokens: team.tokens + 1 }).eq('id', team.id);
      }

      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'token_guess', song_id: song.id, correct });

      // A miss with steal offered holds identity back one beat longer —
      // judgeSteal/skipSteal are what actually let it join the broadcast in
      // that case. Otherwise, identity joins right here, same as always.
      const offerSteal = !correct && stealEligible;
      const next: CurrentRound = offerSteal
        ? { ...currentRound, phase: 'awaiting_steal', token_guess_correct: false }
        : {
            ...currentRound,
            phase: 'resolved',
            token_guess_correct: correct,
            title: song.title,
            artist: song.artist,
            release_date: song.releaseDate,
          };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);
    },
    []
  );

  // Judges one team's attempt to steal the token after the active team
  // missed it. A correct attempt awards the token and resolves the round
  // (identity attached, same as judgeTokenGuess); an incorrect one just logs
  // the attempt and leaves phase at 'awaiting_steal' so the GM can offer it
  // to another team or call skipSteal.
  const judgeSteal = useCallback(
    async (params: { sessionId: string; team: TeamRow; song: Song; correct: boolean; currentRound: CurrentRound }) => {
      const { sessionId, team, song, correct, currentRound } = params;

      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'steal', song_id: song.id, correct });

      if (!correct) return;

      await supabase.from('teams').update({ tokens: team.tokens + 1 }).eq('id', team.id);

      const next: CurrentRound = {
        ...currentRound,
        phase: 'resolved',
        steal_team_id: team.id,
        title: song.title,
        artist: song.artist,
        release_date: song.releaseDate,
      };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);
    },
    []
  );

  // "No one got it" — closes out the steal offer with nothing to log (no
  // team attempted it, so there's no round_history row to write).
  const skipSteal = useCallback(async (params: { sessionId: string; song: Song; currentRound: CurrentRound }) => {
    const { sessionId, song, currentRound } = params;
    const next: CurrentRound = {
      ...currentRound,
      phase: 'resolved',
      title: song.title,
      artist: song.artist,
      release_date: song.releaseDate,
    };
    await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);
  }, []);

  const continueToNextTeam = useCallback(
    async (params: { sessionId: string; teams: TeamRow[]; currentTeamId: string; round: number }) => {
      const { sessionId, teams, currentTeamId, round } = params;
      const nextTeam = nextTeamInOrder(teams, currentTeamId);
      if (!nextTeam) return;
      // A new round starts once turn order wraps back to the first team —
      // mirrors the imported design's own round-tracking logic.
      const sorted = [...teams].sort((a, b) => a.turn_order - b.turn_order);
      const wrapped = nextTeam.id === sorted[0]?.id;
      await supabase
        .from('sessions')
        .update({ current_team_id: nextTeam.id, current_round: null, round: wrapped ? round + 1 : round })
        .eq('id', sessionId);
    },
    []
  );

  // §5's "check target_score" step — called instead of continueToNextTeam
  // once a team's timeline has reached the target. Every subscribed device
  // reacts to the status flip and swaps to the Who Won screen.
  const endGame = useCallback(async (params: { sessionId: string; winnerTeamId: string }) => {
    const { sessionId, winnerTeamId } = params;
    await supabase
      .from('sessions')
      .update({ status: 'ended', winner_team_id: winnerTeamId, current_round: null })
      .eq('id', sessionId);
  }, []);

  // Resets team state but keeps `session_id` — round_history from the prior
  // game stays tied to this id, so the within-game draw exclusion (§6)
  // automatically keeps every previously-played song out of the rematch too.
  const rematch = useCallback(async (params: { sessionId: string; teams: TeamRow[] }) => {
    const { sessionId, teams } = params;
    await Promise.all(
      teams.map((team) => supabase.from('teams').update({ timeline: [], tokens: 0 }).eq('id', team.id))
    );
    const sorted = [...teams].sort((a, b) => a.turn_order - b.turn_order);
    await supabase
      .from('sessions')
      .update({ status: 'lobby', current_team_id: sorted[0].id, winner_team_id: null, current_round: null })
      .eq('id', sessionId);
  }, []);

  // Manual board correction (§5's Edit Mode) — removes a card outright.
  const deleteCard = useCallback(async (params: { sessionId: string; team: TeamRow; index: number }) => {
    const { sessionId, team, index } = params;
    const removed = team.timeline[index];
    const newTimeline = team.timeline.filter((_, i) => i !== index);
    await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
    await supabase
      .from('round_history')
      .insert({ session_id: sessionId, team_id: team.id, event_type: 'edit', song_id: removed.id });
  }, []);

  // Corrects any combination of a card's title/artist/release date. Only
  // re-sorts into a new chronological spot when the date actually changes,
  // since the rest of the app assumes `timeline` stays sorted.
  const updateCard = useCallback(
    async (params: { sessionId: string; team: TeamRow; index: number; title?: string; artist?: string; releaseDate?: string }) => {
      const { sessionId, team, index, title, artist, releaseDate } = params;
      const entry = team.timeline[index];
      const updatedEntry: TimelineEntry = {
        ...entry,
        ...(title !== undefined ? { title } : {}),
        ...(artist !== undefined ? { artist } : {}),
        ...(releaseDate !== undefined ? { releaseDate } : {}),
      };

      let newTimeline: TimelineEntry[];
      if (releaseDate !== undefined && releaseDate !== entry.releaseDate) {
        const withoutEntry = team.timeline.filter((_, i) => i !== index);
        const insertIndex = correctSlotIndex(withoutEntry, releaseDate);
        newTimeline = insertAtSlot(withoutEntry, insertIndex, updatedEntry);
      } else {
        newTimeline = team.timeline.map((e, i) => (i === index ? updatedEntry : e));
      }

      await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
      await supabase.from('round_history').insert({
        session_id: sessionId,
        team_id: team.id,
        event_type: 'edit',
        song_id: entry.id,
        release_date_override: releaseDate ?? entry.releaseDate,
      });
    },
    []
  );

  // Corrects the seed/starting card's title/artist/date. It lives in
  // `teams.seed_card`, not `timeline`, so this is a separate update from
  // updateCard — no re-sorting needed since it's not part of the scored
  // sequence.
  const updateSeedCard = useCallback(
    async (params: { sessionId: string; team: TeamRow; title?: string; artist?: string; releaseDate?: string }) => {
      const { sessionId, team, title, artist, releaseDate } = params;
      if (!team.seed_card) return;
      const updatedSeed: Song = {
        ...team.seed_card,
        ...(title !== undefined ? { title } : {}),
        ...(artist !== undefined ? { artist } : {}),
        ...(releaseDate !== undefined ? { releaseDate } : {}),
      };
      await supabase.from('teams').update({ seed_card: updatedSeed }).eq('id', team.id);
      await supabase.from('round_history').insert({
        session_id: sessionId,
        team_id: team.id,
        event_type: 'edit',
        song_id: team.seed_card.id,
        release_date_override: releaseDate ?? team.seed_card.releaseDate,
      });
    },
    []
  );

  // Fixes a bad song_library record right from the round it's caught in
  // (the right/wrong screen's inline edit) and re-judges the team's already-
  // locked-in slot against the correction — e.g. the library said 2001 but
  // the card is really from 1964, and the wrong placement was actually
  // right all along.
  const correctRoundSong = useCallback(
    async (params: {
      sessionId: string;
      team: TeamRow;
      currentRound: CurrentRound;
      song: Song;
      lockedSlotIndex: number;
      title: string;
      artist: string;
      releaseDate: string;
    }): Promise<{ correct: boolean; song: Song }> => {
      const { sessionId, team, currentRound, song, lockedSlotIndex, title, artist, releaseDate } = params;
      const updatedSong: Song = { id: song.id, title, artist, releaseDate };

      // Corrects the shared catalog row too, so future draws get the fix,
      // not just this one team's copy. Only takes effect for users in
      // `catalog_editors` (migration 0011); for any other GM, RLS makes this
      // a no-op and the correction stays in this game.
      await supabase.from('song_library').update({ title, artist, release_date: releaseDate }).eq('id', song.id);

      // Recompute against the same merged (seed + scored) sequence placeCard
      // originally judged `lockedSlotIndex` against, with this round's own
      // card filtered out of the baseline first (it may already be sitting
      // in `timeline` if the round already resolved as correct).
      const baselineTimeline = team.timeline.filter((entry) => entry.id !== song.id);
      const mergedBaseline = mergedTimeline({ ...team, timeline: baselineTimeline });
      const correct = correctSlotIndex(mergedBaseline, releaseDate) === lockedSlotIndex;

      // Only touch `teams.timeline` once the round has actually resolved —
      // before that, judgeTokenGuess hasn't run yet and is what decides the
      // real insert once it does (reading `placement_correct` fresh off
      // `current_round`); touching the board earlier here would double-
      // insert once it runs.
      if (currentRound.phase === 'resolved') {
        const alreadyOnBoard = team.timeline.some((entry) => entry.id === song.id);
        if (correct) {
          const insertIndex = correctSlotIndex(baselineTimeline, releaseDate);
          await supabase.from('teams').update({ timeline: insertAtSlot(baselineTimeline, insertIndex, updatedSong) }).eq('id', team.id);
        } else if (alreadyOnBoard) {
          await supabase.from('teams').update({ timeline: baselineTimeline }).eq('id', team.id);
        }
      }

      await supabase.from('round_history').insert({
        session_id: sessionId,
        team_id: team.id,
        event_type: 'edit',
        song_id: song.id,
        correct,
        release_date_override: releaseDate,
      });

      // Identity fields only join the broadcast once the round has
      // resolved (mirrors judgeTokenGuess) — writing them earlier would
      // leak the answer to players before the bonus question is judged.
      const next: CurrentRound = {
        ...currentRound,
        placement_correct: correct,
        ...(currentRound.phase === 'resolved' ? { title, artist, release_date: releaseDate } : {}),
      };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);

      return { correct, song: updatedSong };
    },
    []
  );

  // One-way "this song's data is bad, stop drawing it" flag — a data-
  // hygiene action, not a round event, so no round_history row (its team_id
  // is required and this isn't scoped to one team anyway).
  const setSongReview = useCallback(async (params: { songId: string; forReview: boolean }) => {
    const { songId, forReview } = params;
    await supabase.from('song_library').update({ for_review: forReview }).eq('id', songId);
  }, []);

  // Manually inserts a card the GM knows should be on this team's board —
  // e.g. a placement that auto-judged incorrect because of a bad
  // `release_date` in the library. Inserted at its correct chronological
  // spot like any other card, so `correctSlotIndex` keeps working normally.
  const addCard = useCallback(async (params: { sessionId: string; team: TeamRow; song: Song }) => {
    const { sessionId, team, song } = params;
    const insertIndex = correctSlotIndex(team.timeline, song.releaseDate);
    const newTimeline = insertAtSlot(team.timeline, insertIndex, song);
    await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
    await supabase.from('round_history').insert({
      session_id: sessionId,
      team_id: team.id,
      event_type: 'edit',
      song_id: song.id,
      correct: true,
      release_date_override: song.releaseDate,
    });
  }, []);

  // Manual token correction — e.g. the GM tapped the wrong button judging
  // the title+artist bonus and needs to fix it after the fact. Not tied to
  // a specific song, so `song_id` stays null in the audit log.
  const adjustTokens = useCallback(async (params: { sessionId: string; team: TeamRow; delta: number }) => {
    const { sessionId, team, delta } = params;
    const newTokens = Math.max(0, team.tokens + delta);
    await supabase.from('teams').update({ tokens: newTokens }).eq('id', team.id);
    await supabase.from('round_history').insert({ session_id: sessionId, team_id: team.id, event_type: 'edit' });
  }, []);

  return {
    createSession,
    playSong,
    placeCard,
    judgeTokenGuess,
    judgeSteal,
    skipSteal,
    continueToNextTeam,
    tradeSong,
    deleteCard,
    updateCard,
    updateSeedCard,
    endGame,
    rematch,
    addCard,
    adjustTokens,
    correctRoundSong,
    setSongReview,
  };
}
