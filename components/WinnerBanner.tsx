import { StyleSheet, View } from 'react-native';

import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { TeamRecap } from '@/lib/statsRecap';
import type { TeamRow } from '@/lib/types';

type Props = {
  winnerTeam: TeamRow | undefined;
  teams: TeamRow[];
  recap: Record<string, TeamRecap>;
};

export function WinnerBanner({ winnerTeam, teams, recap }: Props) {
  return (
    <View style={styles.container}>
      <ThemedView type="backgroundSelected" style={styles.banner}>
        <ThemedText type="title">🏆 {winnerTeam?.name ?? 'Winner'} wins!</ThemedText>
      </ThemedView>

      {teams.map((team) => {
        const stats = recap[team.id] ?? { placementsCorrect: 0, placementsIncorrect: 0, tokensEarned: 0, tradesUsed: 0 };
        return (
          <View key={team.id} style={styles.teamSection}>
            <ThemedView type="backgroundElement" style={styles.statsRow}>
              <ThemedText type="smallBold">{team.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                ✓ {stats.placementsCorrect} · ✕ {stats.placementsIncorrect} · 🎤 {stats.tokensEarned} tokens · 🔁{' '}
                {stats.tradesUsed} trades
              </ThemedText>
            </ThemedView>
            <TeamTimeline team={team} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  banner: {
    alignItems: 'center',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.four,
  },
  teamSection: {
    gap: Spacing.two,
  },
  statsRow: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.half,
  },
});
