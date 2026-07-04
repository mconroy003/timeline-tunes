import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JudgeControls } from '@/components/JudgeControls';
import { RoomCodeBanner } from '@/components/RoomCodeBanner';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnIndicator } from '@/components/TurnIndicator';
import { Spacing } from '@/constants/theme';
import { useAudioPreview } from '@/hooks/useAudioPreview';
import { useGmActions } from '@/hooks/useGmActions';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { fetchSongById } from '@/lib/song-drawing';
import type { Song } from '@/lib/types';

// `disabled` alone gives no visual feedback that a tap registered, which is
// exactly what invites a user to keep tapping through a slow network
// round-trip (drawing a song touches song_library + round_history +
// gm_song_plays). `loading` swaps in a spinner so a single tap visibly
// "took" while it's in flight.
function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable style={[styles.primaryButton, loading && styles.primaryButtonLoading]} onPress={onPress} disabled={disabled}>
      {loading ? (
        <ActivityIndicator color="#ffffff" size="small" />
      ) : (
        <ThemedText type="smallBold" themeColor="background">
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

// Placement is auto-judged the instant the GM taps a slot — showing this
// immediately (no tap required) keeps it visually distinct from the
// token-guess question below, which does require GM judgment.
function PlacementResultBanner({ correct }: { correct: boolean }) {
  return (
    <View style={[styles.placementBanner, correct ? styles.placementCorrect : styles.placementIncorrect]}>
      <ThemedText type="subtitle" themeColor="background">
        {correct ? '✓ Correct placement!' : '✕ Wrong placement'}
      </ThemedText>
    </View>
  );
}

export default function GmGameScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);
  const actions = useGmActions();

  const [resolvedSong, setResolvedSong] = useState<Song | null>(null);
  const [lastPlacementCorrect, setLastPlacementCorrect] = useState<boolean | null>(null);
  const [lastTokenGuessCorrect, setLastTokenGuessCorrect] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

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

  // preview_url is public per §4 (only title/artist/date are GM-only), so
  // this doesn't need to wait on the resolvedSong fetch above.
  const isPlayingPhase = session?.current_round?.phase === 'playing_audio';
  const previewUrl = isPlayingPhase ? session?.current_round?.preview_url ?? null : null;
  const audio = useAudioPreview(previewUrl);
  useEffect(() => {
    // Best-effort — web browsers can block autoplay this far from the
    // originating click (it fires after a Realtime round-trip), so the
    // manual Play/Replay button below is the reliable path, not this.
    if (previewUrl) audio.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

  useEffect(() => {
    if (session?.status === 'ended') {
      router.replace({ pathname: '/gm/who-won', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  // Only clear the ephemeral result banners once the phase has actually
  // (confirmed via Realtime) moved past `resolved` — clearing them
  // immediately on the Next Team click, before that round-trip lands, made
  // the banner briefly render as "incorrect" (null ?? false) while the UI
  // was still showing the resolved phase for the round that just ended.
  const phaseForReset = session?.current_round?.phase ?? null;
  useEffect(() => {
    if (!phaseForReset) {
      setLastPlacementCorrect(null);
      setLastTokenGuessCorrect(null);
      setRevealed(false);
    }
  }, [phaseForReset]);

  if (!sessionId) return <Redirect href="/gm/setup" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/gm/setup" />;
  if (session.status === 'ended') return null;

  const currentTeam = teams.find((team) => team.id === session.current_team_id);
  const phase = session.current_round?.phase ?? null;
  // The GM might also be playing on one team — don't let their own control
  // screen show the answer before that team gets to guess. Placement stays
  // auto-judged either way, so only the identity display + token-guess
  // reveal timing change; nothing else about the round loop does.
  const isGmTeamTurn = currentTeam?.is_gm_team === true;
  const showSongIdentity = !isGmTeamTurn;

  const runAction = async (fn: () => Promise<void>) => {
    if (pending) return;
    setPending(true);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong — try again.');
    } finally {
      setPending(false);
    }
  };

  const handlePlaySong = () => runAction(async () => {
    await actions.playSong(session.id);
  });

  const handleReadyForGuess = () => runAction(async () => {
    if (session.current_round) await actions.readyForGuess(session.id, session.current_round);
  });

  const handleSelectSlot = (slotIndex: number) => runAction(async () => {
    if (!currentTeam || !resolvedSong || !session.current_round) return;
    const correct = await actions.placeCard({
      sessionId: session.id,
      team: currentTeam,
      song: resolvedSong,
      slotIndex,
      currentRound: session.current_round,
    });
    setLastPlacementCorrect(correct);
  });

  const handleJudgeTokenGuess = (correct: boolean) => runAction(async () => {
    if (!currentTeam || !resolvedSong || !session.current_round) return;
    await actions.judgeTokenGuess({ sessionId: session.id, team: currentTeam, song: resolvedSong, correct, currentRound: session.current_round });
    setLastTokenGuessCorrect(correct);
  });

  const handleTradeSong = () => runAction(async () => {
    if (!currentTeam || !resolvedSong) return;
    await actions.tradeSong({ sessionId: session.id, team: currentTeam, discardedSongId: resolvedSong.id });
  });

  const handleNextTeam = () => runAction(async () => {
    if (!session.current_team_id) return;
    if (currentTeam && currentTeam.timeline.length >= session.target_score) {
      await actions.endGame({ sessionId: session.id, winnerTeamId: currentTeam.id });
      return;
    }
    await actions.continueToNextTeam({ sessionId: session.id, teams, currentTeamId: session.current_team_id });
  });

  // Manual early stop — e.g. everyone's ready to quit before anyone hits
  // target_score, or (in practice) a leftover test session that never
  // reached a real end state. Whoever's ahead becomes the "winner" so the
  // Who Won recap still has something sensible to show.
  const confirmEndGameEarly = () => {
    const message = 'This ends the game now for everyone. Whoever is currently ahead will be shown as the winner.';
    const doEndGame = () =>
      runAction(async () => {
        const leader = [...teams].sort((a, b) => b.timeline.length - a.timeline.length || a.turn_order - b.turn_order)[0];
        await actions.endGame({ sessionId: session.id, winnerTeamId: leader.id });
      });

    // RN's Alert.alert() is a documented no-op on web (react-native-web has
    // no dialog UI backing it), so this app also targets web (per
    // app.json), fall back to window.confirm there instead of silently
    // doing nothing when tapped.
    if (Platform.OS === 'web') {
      if (window.confirm(`End Game Early?\n\n${message}`)) doEndGame();
      return;
    }

    Alert.alert('End Game Early?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, End Game', style: 'destructive', onPress: doEndGame },
    ]);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.topRow}>
            <Pressable onPress={confirmEndGameEarly} disabled={pending} hitSlop={8}>
              <ThemedText type="small" themeColor="textSecondary">
                End Game
              </ThemedText>
            </Pressable>
          </View>
          <RoomCodeBanner code={session.code} />
          <TurnIndicator teams={teams} currentTeamId={session.current_team_id} />
        </View>

        <ThemedView type="backgroundElement" style={styles.controlPanel}>
          {actionError ? (
            <ThemedText type="small" style={styles.error}>
              {actionError}
            </ThemedText>
          ) : null}

          {!phase ? <PrimaryButton label="▶ Play Song" onPress={handlePlaySong} disabled={pending} loading={pending} /> : null}

          {phase === 'playing_audio' && resolvedSong ? (
            <>
              {showSongIdentity ? (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    🎵 Now playing (GM only)
                  </ThemedText>
                  <ThemedText type="smallBold">
                    {resolvedSong.title} — {resolvedSong.artist} ({resolvedSong.releaseDate.slice(0, 4)})
                  </ThemedText>
                </>
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  🎵 Now playing — hidden, it&apos;s your team&apos;s turn
                </ThemedText>
              )}
              <View style={styles.audioRow}>
                <Pressable style={styles.audioButton} onPress={() => (audio.isPlaying ? audio.pause() : audio.play())}>
                  <ThemedText type="smallBold" themeColor="background">
                    {audio.isPlaying ? '⏸ Pause' : '▶ Play'}
                  </ThemedText>
                </Pressable>
                <Pressable style={styles.audioButton} onPress={() => audio.play()}>
                  <ThemedText type="smallBold" themeColor="background">
                    🔁 Replay
                  </ThemedText>
                </Pressable>
              </View>
              <PrimaryButton label="Ready for Guess" onPress={handleReadyForGuess} disabled={pending} loading={pending} />
            </>
          ) : null}

          {phase === 'awaiting_placement' && resolvedSong && currentTeam ? (
            <>
              {showSongIdentity ? (
                <ThemedText type="small" themeColor="textSecondary">
                  🎵 {resolvedSong.title} — {resolvedSong.artist} ({resolvedSong.releaseDate.slice(0, 4)})
                </ThemedText>
              ) : null}
              <ThemedText type="smallBold">Tap the correct slot in {currentTeam.name}&apos;s timeline below</ThemedText>
              <Pressable
                style={[styles.tradeButton, currentTeam.tokens < 3 && styles.tradeButtonDisabled]}
                onPress={handleTradeSong}
                disabled={pending || currentTeam.tokens < 3}
              >
                {pending ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <ThemedText type="smallBold" themeColor="background">
                    🔁 Trade Song (3 tokens)
                  </ThemedText>
                )}
              </Pressable>
            </>
          ) : null}

          {phase === 'awaiting_token_guess' && currentTeam && isGmTeamTurn && !revealed ? (
            <>
              <PlacementResultBanner correct={lastPlacementCorrect ?? false} />
              <View style={styles.divider} />
              <ThemedText type="smallBold">
                Have {currentTeam.name} say the song title + artist out loud, then reveal to judge.
              </ThemedText>
              <PrimaryButton label="🔒 Reveal Answer" onPress={() => setRevealed(true)} disabled={pending} />
            </>
          ) : null}

          {phase === 'awaiting_token_guess' && currentTeam && (!isGmTeamTurn || revealed) ? (
            <>
              <PlacementResultBanner correct={lastPlacementCorrect ?? false} />
              <View style={styles.divider} />
              {isGmTeamTurn && resolvedSong ? (
                <ThemedText type="small" themeColor="textSecondary">
                  🎵 {resolvedSong.title} — {resolvedSong.artist} ({resolvedSong.releaseDate.slice(0, 4)})
                </ThemedText>
              ) : null}
              <ThemedText type="small" themeColor="textSecondary">
                🎤 SEPARATE BONUS — not the placement above
              </ThemedText>
              <JudgeControls
                label={`Did ${currentTeam.name} name the song title + artist out loud correctly?`}
                onCorrect={() => handleJudgeTokenGuess(true)}
                onIncorrect={() => handleJudgeTokenGuess(false)}
              />
            </>
          ) : null}

          {phase === 'resolved' ? (
            <>
              <PlacementResultBanner correct={lastPlacementCorrect ?? false} />
              <ThemedText type="small" themeColor="textSecondary">
                🎤 Bonus (song + artist naming): {lastTokenGuessCorrect ? '✓ Correct — +1 token' : '✕ Incorrect'}
              </ThemedText>
              <PrimaryButton label="Next Team" onPress={handleNextTeam} disabled={pending} loading={pending} />
            </>
          ) : null}
        </ThemedView>

        <ScrollView style={styles.boards} contentContainerStyle={styles.boardsContent}>
          {teams.map((team) => (
            <TeamTimeline
              key={team.id}
              team={team}
              selectable={phase === 'awaiting_placement' && team.id === session.current_team_id}
              onSelectSlot={handleSelectSlot}
              onEditPress={() => router.push({ pathname: '/gm/edit-team', params: { sessionId: session.id, teamId: team.id } })}
            />
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  header: {
    gap: Spacing.two,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  controlPanel: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  primaryButton: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    minWidth: 44,
    alignItems: 'center',
    backgroundColor: '#3c87f7',
  },
  primaryButtonLoading: {
    opacity: 0.8,
  },
  audioRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  audioButton: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    backgroundColor: '#3c87f7',
  },
  tradeButton: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    backgroundColor: '#8e5cd9',
  },
  tradeButtonDisabled: {
    opacity: 0.4,
  },
  placementBanner: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
  },
  placementCorrect: {
    backgroundColor: '#2e9e5b',
  },
  placementIncorrect: {
    backgroundColor: '#c0392b',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(128,128,128,0.3)',
  },
  error: {
    color: '#c0392b',
  },
  boards: {
    flex: 1,
  },
  boardsContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
});
