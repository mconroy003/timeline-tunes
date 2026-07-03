import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoomCodeBanner } from '@/components/RoomCodeBanner';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnIndicator } from '@/components/TurnIndicator';
import { Spacing } from '@/constants/theme';
import { useGameState } from '@/lib/game-state';

// Reads from the same in-memory GameStateProvider as the GM screen — there's
// no real per-code session lookup until Supabase is wired up (§9 step 4).
// Song identity (title/artist/date) is deliberately never read here, only
// `state.phase` — mirrors the DB-level hiding the real backend will enforce.
export default function JoinScreen() {
  const { state } = useGameState();

  if (!state.roomCode) return <Redirect href="/" />;

  const isPlaying = state.phase !== 'idle';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <RoomCodeBanner code={state.roomCode} />
          <TurnIndicator teams={state.teams} currentTeamId={state.currentTeamId} />
          {isPlaying ? <ThemedText type="smallBold">🎵 Playing…</ThemedText> : null}
        </View>

        <ScrollView style={styles.boards} contentContainerStyle={styles.boardsContent}>
          {state.teams.map((team) => (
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
  boards: {
    flex: 1,
  },
  boardsContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
});
