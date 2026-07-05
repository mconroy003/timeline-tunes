import { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConfettiBurst } from '@/components/ConfettiBurst';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { getCardAccent, getTeamColor, withAlpha } from '@/lib/teamColors';
import type { TeamRecap } from '@/lib/statsRecap';
import type { TeamRow } from '@/lib/types';

const MEDALS = ['🥇', '🥈', '🥉'];
const EMPTY_RECAP: TeamRecap = { placementsCorrect: 0, placementsIncorrect: 0, tokensEarned: 0, tradesUsed: 0 };

type Action = { label: string; onPress: () => void; disabled?: boolean };

type Props = {
  code: string;
  teams: TeamRow[];
  winnerTeamId: string | null;
  recap: Record<string, TeamRecap>;
  // Highlights a "YOU" badge in the standings — only the player screen has
  // a claimed team to compare against.
  youTeamId?: string | null;
  errorMessage?: string | null;
  // Only the GM can actually write a rematch (RLS), so this is the one
  // piece of the shared design that differs by role: the GM gets a real
  // "Play again" button, players get a passive waiting line instead.
  primaryAction?: Action;
  waitingMessage?: string;
  onHome: () => void;
};

// The imported design shows one persona-agnostic celebration screen — real
// app has two (GM can rematch, players can't per RLS), so this owns every
// bit of shared layout (confetti, champion spotlight, standings, footer)
// and the two screens just supply the one differing action.
export function WhoWonContent({ code, teams, winnerTeamId, recap, youTeamId = null, errorMessage, primaryAction, waitingMessage, onHome }: Props) {
  const ranked = useMemo(() => [...teams].sort((a, b) => b.timeline.length - a.timeline.length || b.tokens - a.tokens), [teams]);
  const champion = teams.find((t) => t.id === winnerTeamId) ?? ranked[0] ?? null;
  const championColor = champion ? getTeamColor(champion.color_index) : SpotlightColors.dark;

  return (
    <View style={[styles.screen, { backgroundColor: withAlpha(championColor, 0.09) }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ConfettiBurst />
      </View>
      {/* React Native has no radial-gradient primitive, so this approximates
          the design's soft glow with three concentric, decreasingly-opaque
          circles instead of one hard-edged shape. */}
      <View style={styles.glowWrap} pointerEvents="none">
        <View style={[styles.glow, styles.glowOuter, { backgroundColor: withAlpha(championColor, 0.1) }]} />
        <View style={[styles.glow, styles.glowMid, { backgroundColor: withAlpha(championColor, 0.14) }]} />
        <View style={[styles.glow, styles.glowInner, { backgroundColor: withAlpha(championColor, 0.18) }]} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.pillRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              Room {code} · Game over
            </Text>
          </View>
        </View>

        {champion ? (
          <View style={styles.championBlock}>
            <Text style={styles.trophy}>🏆</Text>
            <Text style={styles.championLabel}>Champions</Text>
            <View style={styles.championNameRow}>
              <View style={[styles.dot, { backgroundColor: championColor }]} />
              <Text style={styles.championName}>{champion.name}</Text>
            </View>

            <View style={styles.statPillsRow}>
              <View style={styles.statPill}>
                <Text style={[styles.statValue, { color: championColor }]}>{champion.timeline.length}</Text>
                <Text style={styles.statLabel}>🎵 songs placed</Text>
              </View>
              <View style={styles.statPill}>
                <Text style={[styles.statValue, { color: championColor }]}>{champion.tokens}</Text>
                <Text style={styles.statLabel}>🎟️ tokens left</Text>
              </View>
            </View>

            {champion.timeline.length > 0 ? (
              <View style={styles.railBlock}>
                <Text style={styles.railLabel}>THE WINNING TIMELINE</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railRow}>
                  {champion.timeline.map((entry, i) => (
                    <View key={entry.id} style={styles.railCard}>
                      <View style={[styles.railTag, { backgroundColor: getCardAccent(i) }]}>
                        <Text style={styles.railTagText}>{entry.releaseDate.slice(0, 4)}</Text>
                      </View>
                      <View style={styles.railBody}>
                        <Text style={styles.railTitle} numberOfLines={2}>
                          {entry.title}
                        </Text>
                        <Text style={styles.railArtist} numberOfLines={1}>
                          {entry.artist}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.standingsBlock}>
          <Text style={styles.standingsLabel}>Final standings</Text>
          {ranked.map((team, i) => {
            const color = getTeamColor(team.color_index);
            const stats = recap[team.id] ?? EMPTY_RECAP;
            const isChampion = team.id === champion?.id;
            const isYou = team.id === youTeamId;
            return (
              <View
                key={team.id}
                style={[
                  styles.standingsRow,
                  {
                    backgroundColor: isChampion ? SpotlightColors.white : withAlpha(SpotlightColors.white, 0.66),
                    borderColor: isChampion ? withAlpha(championColor, 0.55) : 'rgba(0,0,0,0.05)',
                    borderWidth: isChampion ? 2 : 1,
                  },
                ]}
              >
                <View style={styles.standingsRowTop}>
                  <Text style={i < 3 ? styles.medal : styles.medalNumber}>{i < 3 ? MEDALS[i] : i + 1}</Text>
                  <View style={[styles.dotSmall, { backgroundColor: color }]} />
                  <Text style={styles.standingsName} numberOfLines={1}>
                    {team.name}
                  </Text>
                  {isYou ? (
                    <View style={[styles.youBadge, { backgroundColor: color }]}>
                      <Text style={styles.youBadgeText}>YOU</Text>
                    </View>
                  ) : null}
                  <Text style={styles.standingsCount}>{team.timeline.length} 🎵</Text>
                  <Text style={styles.standingsTokens}>{team.tokens} 🎟️</Text>
                </View>
                <Text style={styles.statsLine}>
                  ✓ {stats.placementsCorrect} · ✕ {stats.placementsIncorrect} · 🎤 {stats.tokensEarned} tokens · 🔁 {stats.tradesUsed} trades
                </Text>
              </View>
            );
          })}
        </View>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <View style={styles.actions}>
          {primaryAction ? (
            <Pressable style={styles.primaryButton} onPress={primaryAction.onPress} disabled={primaryAction.disabled}>
              {primaryAction.disabled ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.primaryButtonText}>{primaryAction.label}</Text>}
            </Pressable>
          ) : waitingMessage ? (
            <Text style={styles.waitingText}>{waitingMessage}</Text>
          ) : null}
          <Pressable style={styles.secondaryButton} onPress={onHome}>
            <Text style={styles.secondaryButtonText}>Back to home</Text>
          </Pressable>
        </View>

        <Text style={[styles.ggText, { color: championColor }]}>🎉 GG — see you next round 🎉</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  glowWrap: {
    position: 'absolute',
    top: -120,
    left: '50%',
    alignItems: 'center',
  },
  glow: {
    position: 'absolute',
  },
  glowOuter: {
    width: 460,
    height: 460,
    borderRadius: 230,
    marginLeft: -230,
  },
  glowMid: {
    width: 340,
    height: 340,
    borderRadius: 170,
    marginLeft: -170,
    top: 60,
  },
  glowInner: {
    width: 220,
    height: 220,
    borderRadius: 110,
    marginLeft: -110,
    top: 120,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 58,
    paddingBottom: 36,
    alignItems: 'center',
    gap: 4,
  },
  pillRow: {
    alignItems: 'center',
  },
  pill: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 13,
  },
  pillText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
  },
  championBlock: {
    alignItems: 'center',
    width: '100%',
    marginTop: 16,
  },
  trophy: {
    fontSize: 58,
  },
  championLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
    marginTop: 10,
  },
  championNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: 6,
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  championName: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 34,
    lineHeight: 44,
    color: SpotlightColors.dark,
  },
  statPillsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  statPill: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  statValue: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 24,
    lineHeight: 30,
  },
  statLabel: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 0.4,
    color: SpotlightColors.muted,
    marginTop: 3,
  },
  railBlock: {
    width: '100%',
    marginTop: 20,
  },
  railLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
    marginHorizontal: 2,
    marginBottom: 8,
  },
  railRow: {
    gap: 6,
    paddingVertical: 2,
  },
  railCard: {
    width: 88,
    backgroundColor: SpotlightColors.white,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  railTag: {
    paddingVertical: 7,
    alignItems: 'center',
  },
  railTagText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 21,
    color: SpotlightColors.white,
  },
  railBody: {
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 8,
  },
  railTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 10,
    lineHeight: 13,
    color: SpotlightColors.dark,
  },
  railArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 9,
    lineHeight: 12,
    color: SpotlightColors.muted,
    marginTop: 2,
  },
  standingsBlock: {
    width: '100%',
    marginTop: 26,
    gap: 9,
  },
  standingsLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.dark,
    marginHorizontal: 2,
    marginBottom: 3,
  },
  standingsRow: {
    borderRadius: 15,
    padding: 12,
    paddingHorizontal: 14,
    gap: 5,
  },
  standingsRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  medal: {
    fontSize: 19,
    width: 26,
    textAlign: 'center',
    lineHeight: 22,
  },
  medalNumber: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    color: SpotlightColors.mutedLight,
    width: 26,
    textAlign: 'center',
  },
  dotSmall: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  standingsName: {
    flex: 1,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  youBadge: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  youBadgeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 10,
    color: SpotlightColors.white,
  },
  standingsCount: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  standingsTokens: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    color: SpotlightColors.mutedLight,
  },
  statsLine: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 11,
    color: SpotlightColors.muted,
    marginLeft: 36,
  },
  errorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.danger,
    textAlign: 'center',
    marginTop: 16,
  },
  actions: {
    width: '100%',
    marginTop: 24,
    gap: 10,
  },
  primaryButton: {
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  primaryButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    color: SpotlightColors.white,
  },
  waitingText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 14,
    color: SpotlightColors.muted,
    textAlign: 'center',
    paddingVertical: 8,
  },
  secondaryButton: {
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(42,32,24,0.14)',
  },
  secondaryButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  ggText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    marginTop: 16,
  },
});
