import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { describeRoundEvent } from '@/lib/activityFeed';
import type { RoundHistoryRow } from '@/hooks/useRoundHistory';
import type { TeamRow } from '@/lib/types';

export function ActivityFeed({ rows, teams }: { rows: RoundHistoryRow[]; teams: TeamRow[] }) {
  const lines = rows
    .map((row) => {
      const teamName = teams.find((team) => team.id === row.team_id)?.name ?? 'A team';
      const text = describeRoundEvent(row, teamName);
      return text ? { id: row.id, text } : null;
    })
    .filter((entry): entry is { id: string; text: string } => entry !== null);

  if (lines.length === 0) return null;

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <ThemedText type="small" themeColor="textSecondary">
        RECENT ACTIVITY
      </ThemedText>
      {lines.map((line) => (
        <View key={line.id}>
          <ThemedText type="small">{line.text}</ThemedText>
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
});
