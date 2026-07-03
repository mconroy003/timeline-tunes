import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WinnerBanner } from '@/components/WinnerBanner';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { computeRecap, type TeamRecap } from '@/lib/statsRecap';

export default function JoinWhoWonScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);

  const [recap, setRecap] = useState<Record<string, TeamRecap>>({});

  useEffect(() => {
    if (!sessionId) return;
    computeRecap(sessionId).then(setRecap);
  }, [sessionId]);

  // Once the GM starts a rematch, status flips back to 'lobby' — follow them
  // back to the live board rather than staying stuck on this recap.
  useEffect(() => {
    if (session && session.status !== 'ended') {
      router.replace({ pathname: '/join/[code]', params: { code: session.code } });
    }
  }, [session?.status, session?.code]);

  if (!sessionId) return <Redirect href="/" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/" />;
  if (session.status !== 'ended') return null;

  const winnerTeam = teams.find((team) => team.id === session.winner_team_id);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <WinnerBanner winnerTeam={winnerTeam} teams={teams} recap={recap} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.waiting}>
            Waiting for the GM to start a rematch…
          </ThemedText>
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
  waiting: {
    textAlign: 'center',
  },
});
