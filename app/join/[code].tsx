import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivityFeed } from '@/components/ActivityFeed';
import { PlacementResultBanner } from '@/components/PlacementResultBanner';
import { RoomCodeBanner } from '@/components/RoomCodeBanner';
import { Scoreboard } from '@/components/Scoreboard';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnIndicator } from '@/components/TurnIndicator';
import { Spacing } from '@/constants/theme';
import { fetchSessionByCode, useSession } from '@/hooks/useSession';
import { useRoundHistory } from '@/hooks/useRoundHistory';
import { useTeams } from '@/hooks/useTeams';

// The code -> session id lookup is a one-shot fetch (a wrong or missing code
// gets a "not found" screen, not the board). Once resolved, useSession/
// useTeams take over with live Realtime subscriptions (§9 step 5) — a write
// on the GM device now shows up here without reloading.
// Song identity is never fetched here at all — only §4's public fields.
export default function JoinScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lookupDone, setLookupDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLookupDone(false);
    fetchSessionByCode(code ?? '').then((result) => {
      if (!cancelled) {
        setSessionId(result?.id ?? null);
        setLookupDone(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const { session, loading: sessionLoading } = useSession(sessionId);
  const { teams, loading: teamsLoading } = useTeams(sessionId);
  const { rows: historyRows } = useRoundHistory(sessionId);

  useEffect(() => {
    if (session?.status === 'ended') {
      router.replace({ pathname: '/join/who-won', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  if (!lookupDone || sessionLoading) return null;
  if (session?.status === 'ended') return null;

  if (!sessionId || !session) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.notFoundSafeArea}>
          <ThemedText type="title">Room not found</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            No active game with code &quot;{code}&quot;. Double-check the code with your GM.
          </ThemedText>
          <Link href="/">
            <ThemedText type="linkPrimary">Back to Home</ThemedText>
          </Link>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (teamsLoading) return null;

  const phase = session.current_round?.phase ?? null;
  // Once a result banner takes over (placement/bonus judged), the generic
  // phase label would just repeat the same info in duller form — only show
  // it for the two phases that don't have a banner of their own.
  const statusLabel =
    phase === 'playing_audio' ? '🎵 Song playing…' : phase === 'awaiting_placement' ? '🤔 Placing the card…' : null;
  const placementCorrect = session.current_round?.placement_correct;
  const tokenGuessCorrect = session.current_round?.token_guess_correct;
  const showPlacementBanner = placementCorrect !== undefined && (phase === 'awaiting_token_guess' || phase === 'resolved');

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <RoomCodeBanner code={session.code} />
          <TurnIndicator teams={teams} currentTeamId={session.current_team_id} />
          {statusLabel ? (
            <ThemedText type="smallBold" themeColor="textSecondary">
              {statusLabel}
            </ThemedText>
          ) : null}
          {showPlacementBanner ? <PlacementResultBanner correct={placementCorrect ?? false} /> : null}
          {phase === 'resolved' && tokenGuessCorrect !== undefined ? (
            <ThemedText type="small" themeColor="textSecondary">
              🎤 Bonus (song + artist naming): {tokenGuessCorrect ? '✓ Correct — +1 token' : '✕ Incorrect'}
            </ThemedText>
          ) : null}
        </View>

        <Scoreboard teams={teams} targetScore={session.target_score} />
        <ActivityFeed rows={historyRows} teams={teams} />

        <ScrollView style={styles.boards} contentContainerStyle={styles.boardsContent}>
          {teams.map((team) => (
            <TeamTimeline key={team.id} team={team} isCurrentTurn={team.id === session.current_team_id} />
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
  notFoundSafeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  boards: {
    flex: 1,
  },
  boardsContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
});
