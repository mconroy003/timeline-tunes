import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoomCodeBanner } from '@/components/RoomCodeBanner';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnIndicator } from '@/components/TurnIndicator';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';

export default function GmGameScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);

  if (!sessionId) return <Redirect href="/gm/setup" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/gm/setup" />;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <RoomCodeBanner code={session.code} />
          <TurnIndicator teams={teams} currentTeamId={session.current_team_id} />
        </View>

        <ThemedView type="backgroundElement" style={styles.controlPanel}>
          <ThemedText type="small" themeColor="textSecondary">
            Room created — the round loop (play song, judge placement) comes back in build step 6, once song
            drawing from the real library is wired up.
          </ThemedText>
        </ThemedView>

        <ScrollView style={styles.boards} contentContainerStyle={styles.boardsContent}>
          {teams.map((team) => (
            <TeamTimeline key={team.id} team={team} />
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
  controlPanel: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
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
