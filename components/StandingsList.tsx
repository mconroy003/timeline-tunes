import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { getTeamColor, withAlpha } from '@/lib/teamColors';
import { mergedTimeline } from '@/lib/timeline';
import type { TeamRow } from '@/lib/types';

type Props = {
  teams: TeamRow[];
  // Independent — a row can show both at once (your own team happens to be
  // the one currently playing), one, or neither.
  playingTeamId?: string | null;
  youTeamId?: string | null;
  onEditTeam?: (team: TeamRow) => void;
};

// The ranked-team-rows rendering shared by the GM's StandingsSheet (a modal)
// and the player Standings tab (plain embedded content) — same rows, two
// different containers.
export function StandingsList({ teams, playingTeamId = null, youTeamId = null, onEditTeam }: Props) {
  const ranked = [...teams].sort((a, b) => b.timeline.length - a.timeline.length);

  return (
    <ScrollView contentContainerStyle={styles.list}>
      {ranked.map((team) => {
        const color = getTeamColor(team.color_index);
        const isPlaying = team.id === playingTeamId;
        const isYou = team.id === youTeamId;
        const highlighted = isPlaying || isYou;
        // Chronological order (seed included) matches how TimelineRail shows
        // the same board during play, rather than only the scored cards.
        const merged = mergedTimeline(team);
        return (
          <View
            key={team.id}
            style={[
              styles.row,
              {
                backgroundColor: highlighted ? withAlpha(color, 0.1) : SpotlightColors.white,
                borderColor: highlighted ? withAlpha(color, 0.5) : 'rgba(0,0,0,0.05)',
                borderWidth: highlighted ? 1.5 : 1,
              },
            ]}
          >
            <View style={styles.rowTop}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text style={styles.rowName}>{team.name}</Text>
              {isYou ? (
                <View style={[styles.badge, { backgroundColor: color }]}>
                  <Text style={styles.badgeText}>YOU</Text>
                </View>
              ) : null}
              {isPlaying ? (
                <View style={[styles.badge, { backgroundColor: color }]}>
                  <Text style={styles.badgeText}>PLAYING</Text>
                </View>
              ) : null}
              <Text style={styles.rowStat}>{team.timeline.length} 🎵</Text>
              <Text style={styles.rowStat}>{team.tokens} 🎟️</Text>
              {onEditTeam ? (
                <Pressable onPress={() => onEditTeam(team)} hitSlop={8}>
                  <Text style={styles.editLink}>✎</Text>
                </Pressable>
              ) : null}
            </View>
            {merged.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipsRow}>
                  {merged.map((entry) => (
                    <View
                      key={entry.id}
                      style={[styles.chip, { backgroundColor: entry.isSeed ? SpotlightColors.dark : color }]}
                    >
                      <Text style={styles.chipText}>{entry.releaseDate.slice(0, 4)}</Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    paddingBottom: 30,
    paddingTop: 4,
    gap: 10,
  },
  row: {
    borderRadius: 16,
    padding: 12,
    paddingHorizontal: 14,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 9,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  rowName: {
    flex: 1,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  badge: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  badgeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 10,
    color: SpotlightColors.white,
  },
  rowStat: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  editLink: {
    fontSize: 14,
    color: SpotlightColors.muted,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  chip: {
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 9,
  },
  chipText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.white,
  },
});
