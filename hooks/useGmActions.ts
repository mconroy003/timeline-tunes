import { useCallback } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { drawSong, recordSongPlay, shuffle } from '@/lib/song-drawing';
import { correctSlotIndex, insertAtSlot, mergedTimeline, nextTeamInOrder, realInsertIndex } from '@/lib/timeline';
import type { CurrentRound, Song, TeamRow, TimelineEntry } from '@/lib/types';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

const UNIQUE_VIOLATION = '23505';

// GM-only write operations (§7).
export function useGmActions() {
  const { session: authSession } = useAuth();
  const gmUserId = authSession?.user.id;

  const createSession = useCallback(
    async (
      teamNames: string[],
      targetScore: number,
      gmTeamIndex: number | null = null
    ): Promise<{ sessionId: string; code: string }> => {
      if (!gmUserId) throw new Error('Not signed in yet — try again in a moment.');

      let sessionId: string | null = null;
      let code = '';
      for (let attempt = 0; attempt < 5 && !sessionId; attempt++) {
        code = generateRoomCode();
        const { data, error } = await supabase
          .from('sessions')
          .insert({ code, gm_user_id: gmUserId, target_score: targetScore, status: 'lobby' })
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
        .select('id, title, artist, release_date');
      if (libraryError) throw libraryError;
      if (!library || library.length < teamNames.length) {
        throw new Error('Not enough songs in the library to seed every team.');
      }
      const seedSongs = shuffle(library).slice(0, teamNames.length);

      // order()'s column must be part of select() for a bulk insert's
      // RETURNING — PostgREST otherwise errors with "column does not exist".
      const { data: teamRows, error: teamsError } = await supabase
        .from('teams')
        .insert(
          teamNames.map((name, index) => ({
            session_id: sessionId,
            name,
            turn_order: index,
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

      const currentRound: CurrentRound = { song_id: song.id, preview_url: song.previewUrl, phase: 'playing_audio' };
      await supabase.from('sessions').update({ current_round: currentRound, status: 'playing' }).eq('id', sessionId);

      return song;
    },
    [gmUserId]
  );

  const readyForGuess = useCallback(async (sessionId: string, currentRound: CurrentRound) => {
    const next: CurrentRound = { ...currentRound, phase: 'awaiting_placement' };
    await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);
  }, []);

  // Spends 3 tokens to discard the current song and draw a fresh one for the
  // same team, restarting the round from `playing_audio` (§5's Trading rule).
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
      const currentRound: CurrentRound = { song_id: song.id, preview_url: song.previewUrl, phase: 'playing_audio' };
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

      if (correct) {
        const newTimeline = insertAtSlot(team.timeline, realInsertIndex(merged, slotIndex), song);
        await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
      }

      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'placement', song_id: song.id, correct });

      // `placement_correct` is a plain boolean, not song identity, so it's
      // safe to broadcast — it's what lets player devices show a result
      // banner even though they never see the song itself (§4).
      const next: CurrentRound = { ...currentRound, phase: 'awaiting_token_guess', placement_correct: correct };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);

      return correct;
    },
    []
  );

  const judgeTokenGuess = useCallback(
    async (params: { sessionId: string; team: TeamRow; song: Song; correct: boolean; currentRound: CurrentRound }) => {
      const { sessionId, team, song, correct, currentRound } = params;

      if (correct) {
        await supabase.from('teams').update({ tokens: team.tokens + 1 }).eq('id', team.id);
      }

      await supabase
        .from('round_history')
        .insert({ session_id: sessionId, team_id: team.id, event_type: 'token_guess', song_id: song.id, correct });

      const next: CurrentRound = { ...currentRound, phase: 'resolved', token_guess_correct: correct };
      await supabase.from('sessions').update({ current_round: next }).eq('id', sessionId);
    },
    []
  );

  const continueToNextTeam = useCallback(
    async (params: { sessionId: string; teams: TeamRow[]; currentTeamId: string }) => {
      const { sessionId, teams, currentTeamId } = params;
      const nextTeam = nextTeamInOrder(teams, currentTeamId);
      if (!nextTeam) return;
      await supabase.from('sessions').update({ current_team_id: nextTeam.id, current_round: null }).eq('id', sessionId);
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

  // Corrects a card's release date and re-sorts it into its new chronological
  // spot, since the rest of the app assumes `timeline` stays sorted.
  const correctCardDate = useCallback(
    async (params: { sessionId: string; team: TeamRow; index: number; newReleaseDate: string }) => {
      const { sessionId, team, index, newReleaseDate } = params;
      const entry = team.timeline[index];
      const updatedEntry: TimelineEntry = { ...entry, releaseDate: newReleaseDate };
      const withoutEntry = team.timeline.filter((_, i) => i !== index);
      const insertIndex = correctSlotIndex(withoutEntry, newReleaseDate);
      const newTimeline = insertAtSlot(withoutEntry, insertIndex, updatedEntry);
      await supabase.from('teams').update({ timeline: newTimeline }).eq('id', team.id);
      await supabase.from('round_history').insert({
        session_id: sessionId,
        team_id: team.id,
        event_type: 'edit',
        song_id: entry.id,
        release_date_override: newReleaseDate,
      });
    },
    []
  );

  // Corrects the seed/starting card's date. It lives in `teams.seed_card`,
  // not `timeline`, so this is a separate update from correctCardDate —
  // no re-sorting needed since it's not part of the scored sequence.
  const correctSeedCardDate = useCallback(
    async (params: { sessionId: string; team: TeamRow; newReleaseDate: string }) => {
      const { sessionId, team, newReleaseDate } = params;
      if (!team.seed_card) return;
      const updatedSeed: Song = { ...team.seed_card, releaseDate: newReleaseDate };
      await supabase.from('teams').update({ seed_card: updatedSeed }).eq('id', team.id);
      await supabase.from('round_history').insert({
        session_id: sessionId,
        team_id: team.id,
        event_type: 'edit',
        song_id: team.seed_card.id,
        release_date_override: newReleaseDate,
      });
    },
    []
  );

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
    readyForGuess,
    placeCard,
    judgeTokenGuess,
    continueToNextTeam,
    tradeSong,
    deleteCard,
    correctCardDate,
    correctSeedCardDate,
    endGame,
    rematch,
    addCard,
    adjustTokens,
  };
}
