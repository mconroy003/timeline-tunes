import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { nextTeamInOrder } from '@/lib/timeline';
import type { TeamRow } from '@/lib/types';

export function TurnIndicator({ teams, currentTeamId }: { teams: TeamRow[]; currentTeamId: string | null }) {
  const currentTeam = teams.find((team) => team.id === currentTeamId);
  const nextTeam = nextTeamInOrder(teams, currentTeamId);

  return (
    <View style={styles.container}>
      {/* A dedicated, larger banner for whose turn it is now — the pill row
          below was easy to miss entirely, which was the actual complaint. */}
      {currentTeam ? (
        <ThemedView type="backgroundSelected" style={styles.activeBanner}>
          <ThemedText type="subtitle">🎤 {currentTeam.name}&apos;s turn</ThemedText>
          {nextTeam && nextTeam.id !== currentTeam.id ? (
            <ThemedText type="small" themeColor="textSecondary">
              Up next: {nextTeam.name}
            </ThemedText>
          ) : null}
        </ThemedView>
      ) : null}
      <View style={styles.row}>
        {teams.map((team) => {
          const isActive = team.id === currentTeamId;
          return (
            <ThemedView
              key={team.id}
              type={isActive ? 'backgroundSelected' : 'backgroundElement'}
              style={[styles.pill, isActive && styles.pillActive]}
            >
              <ThemedText type={isActive ? 'smallBold' : 'small'}>
                {isActive ? '🎤 ' : ''}
                {team.name}
              </ThemedText>
            </ThemedView>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  activeBanner: {
    alignItems: 'center',
    borderRadius: Spacing.three,
    borderWidth: 2,
    borderColor: '#3c87f7',
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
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
  pillActive: {
    borderWidth: 1,
    borderColor: '#3c87f7',
  },
});
