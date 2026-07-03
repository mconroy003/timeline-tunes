import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WinnerBanner } from '@/components/WinnerBanner';
import { Spacing } from '@/constants/theme';
import { useGmActions } from '@/hooks/useGmActions';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { computeRecap, type TeamRecap } from '@/lib/statsRecap';

export default function GmWhoWonScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);
  const { rematch } = useGmActions();

  const [recap, setRecap] = useState<Record<string, TeamRecap>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    computeRecap(sessionId).then(setRecap);
  }, [sessionId]);

  useEffect(() => {
    if (session && session.status !== 'ended') {
      router.replace({ pathname: '/gm/game', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  if (!sessionId) return <Redirect href="/gm/setup" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/gm/setup" />;
  if (session.status !== 'ended') return null;

  const winnerTeam = teams.find((team) => team.id === session.winner_team_id);

  const handleRematch = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await rematch({ sessionId: session.id, teams });
      router.replace({ pathname: '/gm/game', params: { sessionId: session.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a rematch — try again.');
      setPending(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <WinnerBanner winnerTeam={winnerTeam} teams={teams} recap={recap} />

          {error ? (
            <ThemedText type="small" style={styles.error}>
              {error}
            </ThemedText>
          ) : null}

          <Pressable style={styles.rematchButton} onPress={handleRematch} disabled={pending}>
            <ThemedText type="smallBold" themeColor="background">
              {pending ? 'Starting rematch…' : '🔁 Rematch'}
            </ThemedText>
          </Pressable>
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
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
  rematchButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    backgroundColor: '#3c87f7',
  },
  error: {
    color: '#c0392b',
  },
});
