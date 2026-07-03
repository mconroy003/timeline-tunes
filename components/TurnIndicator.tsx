import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { TeamRow } from '@/lib/types';

export function TurnIndicator({ teams, currentTeamId }: { teams: TeamRow[]; currentTeamId: string | null }) {
  return (
    <View style={styles.row}>
      {teams.map((team) => {
        const isActive = team.id === currentTeamId;
        return (
          <ThemedView
            key={team.id}
            type={isActive ? 'backgroundSelected' : 'backgroundElement'}
            style={styles.pill}
          >
            <ThemedText type={isActive ? 'smallBold' : 'small'}>
              {isActive ? '🎤 ' : ''}
              {team.name}
            </ThemedText>
          </ThemedView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  pill: {
    borderRadius: Spacing.four,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
});
