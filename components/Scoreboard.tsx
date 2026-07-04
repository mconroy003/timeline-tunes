import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { TeamRow } from '@/lib/types';

// A compact "who's ahead" summary for the player screen — previously the
// only way to tell was scanning every team's full timeline and counting.
export function Scoreboard({ teams, targetScore }: { teams: TeamRow[]; targetScore: number }) {
  const ranked = [...teams].sort((a, b) => b.timeline.length - a.timeline.length);

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      {ranked.map((team, index) => (
        <View key={team.id} style={styles.row}>
          <ThemedText type="small" themeColor="textSecondary">
            {index === 0 && team.timeline.length > 0 ? '🏆 ' : ''}
            {team.name}
          </ThemedText>
          <ThemedText type="smallBold">
            {team.timeline.length}/{targetScore} · 🎤 {team.tokens}
          </ThemedText>
        </View>
      ))}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
