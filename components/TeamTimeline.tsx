import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { mergedTimeline } from '@/lib/timeline';
import type { TeamRow } from '@/lib/types';

type Props = {
  team: TeamRow;
  selectable?: boolean;
  onSelectSlot?: (slotIndex: number) => void;
  onEditPress?: () => void;
  // Styles the whole board so it's obvious at a glance whose turn it is,
  // not just the small pill in TurnIndicator above the boards list.
  isCurrentTurn?: boolean;
  // The card that was just placed this round — briefly highlighted and
  // auto-scrolled into view, since a full-insertion placement can land
  // anywhere in the timeline and is otherwise easy to lose track of.
  highlightEntryId?: string | null;
};

function Slot({ index, selectable, onPress }: { index: number; selectable: boolean; onPress?: (i: number) => void }) {
  if (!selectable) return <View style={styles.slotSpacer} />;
  return (
    <Pressable style={styles.slot} onPress={() => onPress?.(index)}>
      <ThemedText type="smallBold">+</ThemedText>
    </Pressable>
  );
}

export function TeamTimeline({ team, selectable = false, onSelectSlot, onEditPress, isCurrentTurn = false, highlightEntryId = null }: Props) {
  const entries = mergedTimeline(team);
  const scrollRef = useRef<ScrollView>(null);
  const scrolledForId = useRef<string | null>(null);

  useEffect(() => {
    if (!highlightEntryId) scrolledForId.current = null;
  }, [highlightEntryId]);

  return (
    <View style={[styles.container, isCurrentTurn && styles.containerActive]}>
      <View style={styles.header}>
        <ThemedText type="smallBold">
          {isCurrentTurn ? '▶ ' : ''}
          {team.name}
        </ThemedText>
        <View style={styles.headerRight}>
          <ThemedText type="small" themeColor="textSecondary">
            {team.timeline.length} cards · {team.tokens} tokens
          </ThemedText>
          {onEditPress ? (
            <Pressable onPress={onEditPress}>
              <ThemedText type="small" themeColor="textSecondary">
                ✎ Edit
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Slot index={0} selectable={selectable} onPress={onSelectSlot} />
        {entries.map((entry, i) => {
          const isHighlighted = entry.id === highlightEntryId;
          return (
            <View
              key={entry.id}
              style={styles.cardGroup}
              onLayout={(e) => {
                if (!isHighlighted || scrolledForId.current === entry.id) return;
                scrolledForId.current = entry.id;
                const x = e.nativeEvent.layout.x;
                scrollRef.current?.scrollTo({ x: Math.max(0, x - Spacing.four), animated: true });
              }}
            >
              <ThemedView
                type={entry.isSeed ? 'backgroundSelected' : 'backgroundElement'}
                style={[styles.card, isHighlighted && styles.cardHighlighted]}
              >
                {entry.isSeed ? (
                  <ThemedText type="code" themeColor="textSecondary">
                    START
                  </ThemedText>
                ) : null}
                <ThemedText type="small">{entry.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {entry.artist}
                </ThemedText>
                <ThemedText type="code">{entry.releaseDate.slice(0, 4)}</ThemedText>
              </ThemedView>
              <Slot index={i + 1} selectable={selectable} onPress={onSelectSlot} />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: Spacing.one,
  },
  containerActive: {
    borderColor: '#3c87f7',
    backgroundColor: 'rgba(60,135,247,0.08)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  row: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  cardGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  card: {
    width: 130,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.half,
  },
  cardHighlighted: {
    borderWidth: 2,
    borderColor: '#f7b13c',
  },
  slot: {
    width: 28,
    height: 28,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotSpacer: {
    width: Spacing.two,
  },
});
