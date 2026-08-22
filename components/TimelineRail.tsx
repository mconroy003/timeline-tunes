import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { formatMonthDay } from '@/lib/dateFormat';
import { getCardAccent, withAlpha } from '@/lib/teamColors';
import { mergedTimeline } from '@/lib/timeline';
import type { TeamRow } from '@/lib/types';

type Props = {
  team: TeamRow;
  // Gaps are only tappable while a round is actively being placed — this is
  // the Spotlight Stage design's own rail, kept separate from the original
  // TeamTimeline (still used by the not-yet-redesigned join screen) so this
  // reskin doesn't leak onto a screen that hasn't been visually updated yet.
  selectable: boolean;
  // Tapping a gap only *selects* it (tentative, local) — committing happens
  // via a separate "Lock it in" action once chosen, matching the imported
  // design's two-step placement (not our old one-tap-commits flow).
  chosenIndex: number | null;
  onSelectSlot: (slotIndex: number) => void;
  highlightEntryId?: string | null;
};

function Gap({
  index,
  selectable,
  chosen,
  onPress,
}: {
  index: number;
  selectable: boolean;
  chosen: boolean;
  onPress: (i: number) => void;
}) {
  return (
    <Pressable
      disabled={!selectable}
      onPress={() => onPress(index)}
      style={[
        styles.gap,
        selectable ? styles.gapActive : styles.gapInactive,
        chosen && styles.gapChosen,
        selectable && !chosen && styles.gapActiveIdle,
      ]}
    >
      {chosen ? <Text style={styles.gapNote}>♪</Text> : null}
      {selectable && !chosen ? <Text style={styles.gapPlus}>+</Text> : null}
    </Pressable>
  );
}

export function TimelineRail({ team, selectable, chosenIndex, onSelectSlot, highlightEntryId = null }: Props) {
  const entries = mergedTimeline(team);
  const scrollRef = useRef<ScrollView>(null);
  const scrolledForId = useRef<string | null>(null);

  useEffect(() => {
    if (!highlightEntryId) scrolledForId.current = null;
  }, [highlightEntryId]);

  return (
    <View style={[styles.container, selectable ? styles.containerActive : styles.containerIdle]}>
      <View style={styles.header}>
        <Text style={styles.headerLabel}>{team.name}&apos;s timeline</Text>
        <Text style={styles.headerCount}>{team.timeline.length} songs</Text>
      </View>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Gap index={0} selectable={selectable} chosen={chosenIndex === 0} onPress={onSelectSlot} />
        {entries.map((entry, i) => {
          const isHighlighted = entry.id === highlightEntryId;
          const accent = entry.isSeed ? SpotlightColors.dark : getCardAccent(i);
          return (
            <View
              key={entry.id}
              style={styles.cardGroup}
              onLayout={(e) => {
                if (!isHighlighted || scrolledForId.current === entry.id) return;
                scrolledForId.current = entry.id;
                scrollRef.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 24), animated: true });
              }}
            >
              <View style={[styles.card, isHighlighted && { shadowColor: accent }, isHighlighted && styles.cardHighlighted]}>
                <View style={[styles.cardTag, { backgroundColor: accent }]}>
                  {entry.isSeed ? (
                    <>
                      <Text style={styles.cardTagLabel}>START</Text>
                      <Text style={styles.cardTagYear}>{entry.releaseDate.slice(0, 4)}</Text>
                    </>
                  ) : (
                    <Text style={styles.cardTagText}>{entry.releaseDate.slice(0, 4)}</Text>
                  )}
                  {/* Same-year cards otherwise look identical on the board,
                      making it hard to tell why a placement was wrong when
                      the mistake was actually about month/day ordering
                      within that year. */}
                  <Text style={styles.cardTagMonthDay}>{formatMonthDay(entry.releaseDate)}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {entry.title}
                  </Text>
                  <Text style={styles.cardArtist} numberOfLines={2}>
                    {entry.artist}
                  </Text>
                </View>
              </View>
              <Gap index={i + 1} selectable={selectable} chosen={chosenIndex === i + 1} onPress={onSelectSlot} />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 22,
    padding: 12,
    paddingBottom: 14,
  },
  containerActive: {
    backgroundColor: SpotlightColors.white,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  containerIdle: {
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  headerLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
  },
  headerCount: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 11,
    color: SpotlightColors.mutedLight,
  },
  row: {
    // Every card is now a fixed CARD_HEIGHT (see `card` below) regardless of
    // how many lines its title/artist actually use, so stretch is safe
    // again here — every card and every Gap box ends up exactly the same
    // height, instead of each Gap matching whichever card in the row
    // happened to need the most lines.
    alignItems: 'stretch',
    gap: 2,
  },
  cardGroup: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 2,
  },
  gap: {
    alignSelf: 'stretch',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gapActive: {
    width: 40,
  },
  gapInactive: {
    width: 6,
    borderWidth: 2,
    borderColor: 'transparent',
    borderStyle: 'dashed',
  },
  gapActiveIdle: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: withAlpha(SpotlightColors.danger, 0.5),
    backgroundColor: withAlpha(SpotlightColors.danger, 0.08),
  },
  gapChosen: {
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: SpotlightColors.danger,
    backgroundColor: SpotlightColors.danger,
  },
  gapNote: {
    color: SpotlightColors.white,
    fontSize: 16,
  },
  gapPlus: {
    color: SpotlightColors.danger,
    fontSize: 19,
    fontFamily: SpotlightFonts.displayExtraBold,
  },
  card: {
    // Widened from 90 and title/artist bumped to numberOfLines={2} — at 90px
    // with a single line, longer titles/artists ("Billionaire (feat. Bruno
    // Mars)") were truncating with "…" and the year tag felt cramped.
    width: 132,
    // Fixed height (not auto-sized) — a 1-line title sits above blank space
    // rather than shrinking the card, so every card in the rail (and every
    // Gap box beside it, via `row`'s stretch above) comes out identical in
    // size. cardTag + cardBody below are sized to add up to this exactly.
    height: 152,
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHighlighted: {
    shadowOpacity: 0.3,
    shadowRadius: 14,
    transform: [{ translateY: -5 }],
  },
  cardTag: {
    // Fixed height so the seed's three-line "START" + year + month/day
    // badge and a scored card's two-line year + month/day both take up the
    // same vertical space — otherwise the seed card would always end up
    // taller than the rest. Bumped from 50 to fit the added month/day line
    // (see cardTagMonthDay) — same-year cards otherwise look identical on
    // the board.
    height: 64,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTagText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 17,
    // Baloo 2 (a chunky rounded display face) needs more vertical room than
    // a tight ratio gives it — on native this clipped the tops of digits
    // even though it looked fine in a web-only screenshot check.
    lineHeight: 22,
    color: SpotlightColors.white,
  },
  // The seed card's real release date matters just as much as any scored
  // card's — without it, there's no year to actually compare a new
  // placement against. "START" alone (no date) was the actual bug behind
  // repeated "the date is missing" reports, since the seed is the only
  // card on the board until a first placement lands.
  cardTagLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.5,
    color: SpotlightColors.white,
  },
  cardTagYear: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    lineHeight: 19,
    color: SpotlightColors.white,
  },
  cardTagMonthDay: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 10,
    lineHeight: 13,
    color: 'rgba(255,255,255,0.8)',
  },
  cardBody: {
    // Fills whatever's left of the fixed `card` height below the fixed
    // `cardTag` — a short 1-line title/artist just leaves blank space at
    // the bottom instead of shrinking the card.
    flex: 1,
    paddingHorizontal: 8,
    paddingTop: 7,
    paddingBottom: 9,
    gap: 2,
  },
  cardTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11.5,
    lineHeight: 17,
    color: SpotlightColors.dark,
  },
  cardArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 10.5,
    lineHeight: 15,
    color: SpotlightColors.muted,
    marginTop: 1,
  },
});
