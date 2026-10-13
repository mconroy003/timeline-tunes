import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NowPlayingCard } from '@/components/NowPlayingCard';
import { ResultOverlay, type GuessNeighbors } from '@/components/ResultOverlay';
import { SkippedSongModal } from '@/components/SkippedSongModal';
import { StandingsSheet } from '@/components/StandingsSheet';
import { TimelineRail } from '@/components/TimelineRail';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { useAudioPreview } from '@/hooks/useAudioPreview';
import { useGmActions } from '@/hooks/useGmActions';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { getTeamColor, withAlpha } from '@/lib/teamColors';
import { getErrorMessage } from '@/lib/errors';
import { fetchSongById } from '@/lib/song-drawing';
import { isSuddenDeath, mergedTimeline, nextTeamInOrder, resolveRoundWinner } from '@/lib/timeline';
import type { Song, TeamRow } from '@/lib/types';

export default function GmGameScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);
  const actions = useGmActions();

  const [resolvedSong, setResolvedSong] = useState<Song | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  // Tapping a gap only tentatively selects it — committing is a separate
  // "Lock it in" tap, matching the imported design's two-step placement
  // (our old flow committed the instant a slot was tapped).
  const [chosenSlotIndex, setChosenSlotIndex] = useState<number | null>(null);
  // The just-placed card's id, so the rail can highlight + auto-scroll to
  // it — a full-insertion placement can land anywhere, not just at the end.
  const [lastPlacedSongId, setLastPlacedSongId] = useState<string | null>(null);
  // placeCard() already returns the correct/incorrect verdict synchronously
  // — this device decided it locally, no need to wait on a Realtime
  // round-trip to read it back off session.current_round. Deriving the
  // ResultOverlay's headline reactively from the synced row instead of this
  // caused a one-frame "Not quite" flash whenever that value briefly lagged
  // behind (the derived read falls back to `?? false` if current_round
  // hasn't caught up yet for any reason).
  const [lastPlacementCorrect, setLastPlacementCorrect] = useState<boolean | null>(null);
  const [standingsOpen, setStandingsOpen] = useState(false);
  // Snapshot of the slot the team actually locked in and its board
  // neighbors at that moment — needed to re-judge a placement if the GM
  // later corrects the song's data (ResultOverlay's inline edit), and to
  // show the team what range they guessed. Captured in handleLockIn, before
  // chosenSlotIndex is cleared.
  const [lockedSlotIndex, setLockedSlotIndex] = useState<number | null>(null);
  const [guessNeighbors, setGuessNeighbors] = useState<GuessNeighbors | null>(null);
  // The song just traded away via a token reroll — surfaced in a blocking
  // popup (see the audio-restart effect below and handleDismissSkipped)
  // until the GM clears it.
  const [skippedSong, setSkippedSong] = useState<Song | null>(null);
  // Steal-offer state — GM-device-only, never broadcast (only the final
  // outcome, current_round.steal_team_id, needs to reach other devices).
  // stealActiveTeamId is which team's attempt is currently being judged;
  // stealAttemptedTeamIds tracks who's already missed so they don't get
  // offered it twice in the same round.
  const [stealActiveTeamId, setStealActiveTeamId] = useState<string | null>(null);
  const [stealAttemptedTeamIds, setStealAttemptedTeamIds] = useState<string[]>([]);

  const songId = session?.current_round?.song_id ?? null;
  useEffect(() => {
    let cancelled = false;
    if (!songId) {
      setResolvedSong(null);
      return;
    }
    fetchSongById(songId).then((song) => {
      if (!cancelled) setResolvedSong(song);
    });
    return () => {
      cancelled = true;
    };
  }, [songId]);

  // Kept alive for the whole round, not just while placing — the audio is
  // explicitly paused (not unloaded) once a placement locks in, see
  // handleLockIn below.
  const previewUrl = session?.current_round?.preview_url ?? null;
  const audio = useAudioPreview(previewUrl);
  useEffect(() => {
    // Best-effort — web browsers can block autoplay this far from the
    // originating click (it fires after a Realtime round-trip), so the
    // manual play/restart controls on NowPlayingCard are the reliable path.
    // Skipped while the reroll popup is up — handleDismissSkipped restarts
    // it manually once the GM clears the popup, so the new song's audio
    // (and the placement UI it unblocks) only kicks in after that.
    if (previewUrl && !skippedSong) audio.restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

  useEffect(() => {
    if (session?.status === 'ended') {
      router.replace({ pathname: '/gm/who-won', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  // Reset per-round local state once the round has actually ended
  // (current_round back to null), confirmed via Realtime.
  const phaseForReset = session?.current_round?.phase ?? null;
  useEffect(() => {
    if (!phaseForReset) {
      setRevealed(false);
      setChosenSlotIndex(null);
      setLastPlacedSongId(null);
      setLastPlacementCorrect(null);
      setLockedSlotIndex(null);
      setGuessNeighbors(null);
      setStealActiveTeamId(null);
      setStealAttemptedTeamIds([]);
    }
  }, [phaseForReset]);

  if (!sessionId) return <Redirect href="/gm/setup" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/gm/setup" />;
  if (session.status === 'ended') return null;

  const currentTeam = teams.find((team) => team.id === session.current_team_id);
  const phase = session.current_round?.phase ?? null;
  // The GM's own designated team needs the hide-until-reveal gate so the GM
  // operating the device can't see the answer before their own team
  // places/guesses. Screencast mode extends that same gate to every team's
  // turn, since a shared/mirrored display means the currently-guessing team
  // could otherwise just read the answer off the screen everyone's watching.
  const isGmTeamTurn = currentTeam?.is_gm_team === true;
  const identityHidden = session.screencast_mode || isGmTeamTurn;
  // Prefer the locally-known verdict (see lastPlacementCorrect above); fall
  // back to the synced row only if this device doesn't have one yet (e.g.
  // a fresh page load mid-round, where there was no local placeCard() call
  // to capture it from).
  const placementCorrect = lastPlacementCorrect ?? (session.current_round?.placement_correct ?? false);
  const tokenGuessOutcome = session.current_round?.token_guess_correct ?? null;
  const teamColor = currentTeam ? getTeamColor(currentTeam.color_index) : SpotlightColors.dark;
  const suddenDeath = isSuddenDeath(teams, session.target_score);
  const stealEligible = session.steal_enabled && teams.length >= 2;
  const stealActiveTeam = teams.find((team) => team.id === stealActiveTeamId) ?? null;
  const stealCandidates = teams
    .filter((team) => team.id !== currentTeam?.id && !stealAttemptedTeamIds.includes(team.id))
    .map((team) => ({ id: team.id, name: team.name, color: getTeamColor(team.color_index) }));

  const runAction = async (fn: () => Promise<void>) => {
    if (pending) return;
    setPending(true);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      console.error('[gm-action]', err);
      setActionError(getErrorMessage(err, 'Something went wrong — try again.'));
    } finally {
      setPending(false);
    }
  };

  const handlePlaySong = () => runAction(async () => {
    await actions.playSong(session.id);
  });

  const handleChooseSlot = (index: number) => {
    if (phase !== 'awaiting_placement') return;
    setChosenSlotIndex(index);
  };

  const handleLockIn = () => runAction(async () => {
    if (!currentTeam || !resolvedSong || !session.current_round || chosenSlotIndex === null) return;
    // Snapshot before it's judged — both for the guess-range display and so
    // a later correction (ResultOverlay's inline edit) knows what slot to
    // re-check the fixed date against.
    const merged = mergedTimeline(currentTeam);
    setGuessNeighbors({
      before: chosenSlotIndex > 0 ? merged[chosenSlotIndex - 1] : null,
      after: chosenSlotIndex < merged.length ? merged[chosenSlotIndex] : null,
    });
    setLockedSlotIndex(chosenSlotIndex);

    const correct = await actions.placeCard({
      sessionId: session.id,
      team: currentTeam,
      song: resolvedSong,
      slotIndex: chosenSlotIndex,
      currentRound: session.current_round,
    });
    setLastPlacedSongId(correct ? resolvedSong.id : null);
    setLastPlacementCorrect(correct);
    setChosenSlotIndex(null);
    audio.pause();
  });

  const handleTradeSong = () => runAction(async () => {
    if (!currentTeam || !resolvedSong) return;
    // Identity is always resolved client-side regardless of hiding (see
    // fetchSongById above) — grab it before the trade replaces
    // `resolvedSong` with the next draw, so it can be shown in the popup.
    const discarded = resolvedSong;
    await actions.tradeSong({ sessionId: session.id, team: currentTeam, discardedSongId: resolvedSong.id });
    setChosenSlotIndex(null);
    setSkippedSong(discarded);
  });

  const handleDismissSkipped = () => {
    setSkippedSong(null);
    audio.restart();
  };

  const handleJudgeTokenGuess = (correct: boolean) => runAction(async () => {
    if (!currentTeam || !resolvedSong || !session.current_round) return;
    await actions.judgeTokenGuess({
      sessionId: session.id,
      team: currentTeam,
      song: resolvedSong,
      correct,
      currentRound: session.current_round,
      stealEligible,
    });
  });

  const handleSelectStealTeam = (teamId: string) => setStealActiveTeamId(teamId);

  const handleJudgeSteal = (correct: boolean) => runAction(async () => {
    if (!stealActiveTeam || !resolvedSong || !session.current_round) return;
    await actions.judgeSteal({ sessionId: session.id, team: stealActiveTeam, song: resolvedSong, correct, currentRound: session.current_round });
    if (!correct) {
      setStealAttemptedTeamIds((prev) => [...prev, stealActiveTeam.id]);
      setStealActiveTeamId(null);
    }
  });

  const handleSkipSteal = () => runAction(async () => {
    if (!resolvedSong || !session.current_round) return;
    await actions.skipSteal({ sessionId: session.id, song: resolvedSong, currentRound: session.current_round });
  });

  const handleSaveRoundEdit = async (draft: { title: string; artist: string; releaseDate: string }) => {
    if (!currentTeam || !resolvedSong || !session.current_round || lockedSlotIndex === null) {
      throw new Error('Nothing to correct right now — try again.');
    }
    const result = await actions.correctRoundSong({
      sessionId: session.id,
      team: currentTeam,
      currentRound: session.current_round,
      song: resolvedSong,
      lockedSlotIndex,
      title: draft.title,
      artist: draft.artist,
      releaseDate: draft.releaseDate,
    });
    setResolvedSong(result.song);
    setLastPlacementCorrect(result.correct);
  };

  const handleFlagRoundSongForReview = async () => {
    if (!resolvedSong) return;
    await actions.setSongReview({ songId: resolvedSong.id, forReview: true });
  };

  // "Answer back": don't end the game the instant someone hits
  // target_score — only decide a winner once the round would otherwise
  // wrap back to the first team, so every team gets an equal shot at it
  // this round. A tie at/above target_score isn't a winner yet (see
  // resolveRoundWinner) — falls through to another round instead.
  const handleNextTeam = () => runAction(async () => {
    if (!session.current_team_id) return;
    const sorted = [...teams].sort((a, b) => a.turn_order - b.turn_order);
    const upNext = nextTeamInOrder(teams, session.current_team_id);
    const roundJustCompleted = upNext?.id === sorted[0]?.id;

    if (roundJustCompleted) {
      const winner = resolveRoundWinner(teams, session.target_score);
      if (winner) {
        await actions.endGame({ sessionId: session.id, winnerTeamId: winner.id });
        return;
      }
    }

    await actions.continueToNextTeam({ sessionId: session.id, teams, currentTeamId: session.current_team_id, round: session.round });
  });

  const handleRestart = () => runAction(async () => {
    await actions.rematch({ sessionId: session.id, teams });
    setStandingsOpen(false);
  });

  const handleEditTeam = (team: TeamRow) => {
    setStandingsOpen(false);
    router.push({ pathname: '/gm/edit-team', params: { sessionId: session.id, teamId: team.id } });
  };

  // Manual early stop — e.g. everyone's ready to quit before anyone hits
  // target_score. Whoever's ahead becomes the "winner" so the Who Won recap
  // still has something sensible to show.
  const confirmEndGameEarly = () => {
    const message = 'This ends the game now for everyone. The current leader will be shown as the winner.';
    const doEndGame = () =>
      runAction(async () => {
        const leader = [...teams].sort((a, b) => b.timeline.length - a.timeline.length || a.turn_order - b.turn_order)[0];
        await actions.endGame({ sessionId: session.id, winnerTeamId: leader.id });
      });

    // RN's Alert.alert() is a documented no-op on web, so fall back to
    // window.confirm there instead of silently doing nothing when tapped.
    if (Platform.OS === 'web') {
      if (window.confirm(`End Game Early?\n\n${message}`)) doEndGame();
      return;
    }

    Alert.alert('End Game Early?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, End Game', style: 'destructive', onPress: doEndGame },
    ]);
  };

  const showRail = currentTeam && (phase === 'awaiting_placement' || !phase);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable style={styles.teamPill} onPress={() => setStandingsOpen(true)} disabled={!currentTeam}>
            <View style={[styles.teamDot, { backgroundColor: teamColor }]} />
            <Text style={styles.teamPillName}>{currentTeam?.name ?? '—'}</Text>
            <Text style={styles.chevron}>▾</Text>
          </Pressable>
          <View style={styles.topBarRight}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>ROUND {session.round}</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>🎟️ {currentTeam?.tokens ?? 0}</Text>
            </View>
          </View>
        </View>

        {suddenDeath ? (
          <View style={styles.suddenDeathBanner}>
            <Text style={styles.suddenDeathText}>🔥 Sudden death — tied at the target, first to break away wins</Text>
          </View>
        ) : null}

        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

        <View style={styles.focalArea}>
          {!phase && currentTeam ? (
            <View style={styles.readyBlock}>
              <View style={styles.upNextText}>
                <Text style={styles.upNextSmall}>It&apos;s</Text>
                <Text style={[styles.upNextTeam, { color: teamColor }]}>{currentTeam.name}</Text>
                <Text style={styles.upNextSmall}>up next</Text>
              </View>
              <Pressable
                style={[styles.playCircle, { backgroundColor: teamColor, shadowColor: teamColor }]}
                onPress={handlePlaySong}
                disabled={pending}
              >
                {pending ? <ActivityIndicator color={SpotlightColors.white} size="large" /> : <Text style={styles.playCircleIcon}>▶</Text>}
              </Pressable>
              <Text style={styles.playCaption}>Play the mystery sample</Text>
            </View>
          ) : null}

          {phase === 'awaiting_placement' ? (
            <View style={styles.placingBlock}>
              <NowPlayingCard
                isPlaying={audio.isPlaying}
                currentTime={audio.currentTime}
                duration={audio.duration}
                onTogglePlay={() => (audio.isPlaying ? audio.pause() : audio.resume())}
                onRestart={() => audio.restart()}
              />
              <View style={styles.placingHeadline}>
                <Text style={styles.placingTitle}>Tap where it belongs</Text>
                <Text style={styles.placingSubtitle}>Slot it into {currentTeam?.name}&apos;s timeline below ↓</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Swap discards the song that's already loaded and draws a new one
            — it only makes sense once there's actually something loaded to
            discard (awaiting_placement), unlike the imported design's demo
            data, which models a pre-play "ready" state with its own
            already-queued (but unplayed) song. Our playSong draws and plays
            together, so there's no such pre-play moment here. Placed above
            the timeline (not in bottomAction) so it's harder to miss — it's
            only available before a slot is picked, i.e. exactly when a
            team's about to commit to a placement. */}
        {showRail && currentTeam && phase === 'awaiting_placement' && chosenSlotIndex === null && currentTeam.tokens >= 3 ? (
          <View style={styles.swapAction}>
            <Pressable style={styles.swapButton} onPress={handleTradeSong} disabled={pending}>
              <Text style={styles.swapButtonText}>🎟️🎟️🎟️ Swap this song for a new one</Text>
            </Pressable>
          </View>
        ) : null}

        {showRail && currentTeam ? (
          <TimelineRail
            team={currentTeam}
            selectable={phase === 'awaiting_placement'}
            chosenIndex={chosenSlotIndex}
            onSelectSlot={handleChooseSlot}
            highlightEntryId={lastPlacedSongId}
          />
        ) : null}

        <View style={styles.bottomAction}>
          {phase === 'awaiting_placement' && chosenSlotIndex !== null ? (
            <Pressable style={styles.lockInButton} onPress={handleLockIn} disabled={pending}>
              {pending ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.lockInText}>Lock it in</Text>}
            </Pressable>
          ) : null}
          {phase === 'awaiting_placement' && chosenSlotIndex === null && !(currentTeam && currentTeam.tokens >= 3) ? (
            <Text style={styles.placeHint}>Pick a slot above to lock in…</Text>
          ) : null}
        </View>
      </SafeAreaView>

      <ResultOverlay
        visible={phase === 'awaiting_token_guess' || phase === 'awaiting_steal' || phase === 'resolved'}
        correct={placementCorrect}
        identityHidden={identityHidden}
        revealed={revealed}
        onReveal={() => setRevealed(true)}
        teamName={currentTeam?.name ?? ''}
        teamColor={teamColor}
        song={resolvedSong}
        outcome={tokenGuessOutcome}
        onJudge={handleJudgeTokenGuess}
        onNext={handleNextTeam}
        stealPhase={phase === 'awaiting_steal'}
        stealCandidates={stealCandidates}
        activeStealTeam={stealActiveTeam ? { id: stealActiveTeam.id, name: stealActiveTeam.name, color: getTeamColor(stealActiveTeam.color_index) } : null}
        onSelectStealTeam={handleSelectStealTeam}
        onJudgeSteal={handleJudgeSteal}
        onSkipSteal={handleSkipSteal}
        disabled={pending}
        audioIsPlaying={audio.isPlaying}
        audioCurrentTime={audio.currentTime}
        audioDuration={audio.duration}
        onAudioTogglePlay={() => (audio.isPlaying ? audio.pause() : audio.resume())}
        onAudioRestart={() => audio.restart()}
        guessNeighbors={guessNeighbors}
        onSaveEdit={handleSaveRoundEdit}
        onFlagForReview={handleFlagRoundSongForReview}
      />

      <SkippedSongModal song={skippedSong} onDismiss={handleDismissSkipped} />

      <StandingsSheet
        visible={standingsOpen}
        onClose={() => setStandingsOpen(false)}
        teams={teams}
        currentTeamId={session.current_team_id}
        round={session.round}
        code={session.code}
        onRestart={handleRestart}
        onEditTeam={handleEditTeam}
        onEndGameEarly={confirmEndGameEarly}
        restarting={pending}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 14,
    paddingBottom: 26,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SpotlightColors.white,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 9,
    paddingRight: 12,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  teamDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  teamPillName: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.dark,
  },
  chevron: {
    fontSize: 10,
    color: SpotlightColors.mutedLight,
    marginTop: 1,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 11,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pillText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  suddenDeathBanner: {
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: withAlpha(SpotlightColors.amber, 0.3),
  },
  suddenDeathText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.danger,
  },
  focalArea: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 0,
  },
  readyBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  upNextText: {
    alignItems: 'center',
  },
  upNextSmall: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  upNextTeam: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 40,
  },
  playCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.42,
    shadowRadius: 34,
    shadowOffset: { width: 0, height: 16 },
    elevation: 8,
  },
  playCircleIcon: {
    fontSize: 52,
    color: SpotlightColors.white,
    marginLeft: 8,
  },
  playCaption: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  placingBlock: {
    justifyContent: 'center',
    gap: 16,
  },
  placingHeadline: {
    alignItems: 'center',
  },
  placingTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 24,
    lineHeight: 32,
    color: SpotlightColors.dark,
  },
  placingSubtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    marginTop: 2,
  },
  bottomAction: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapAction: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  lockInButton: {
    width: '100%',
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  lockInText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 19,
    color: SpotlightColors.white,
  },
  swapButton: {
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  swapButtonText: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  placeHint: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.mutedLight,
  },
});
