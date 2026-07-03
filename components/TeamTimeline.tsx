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
};

function Slot({ index, selectable, onPress }: { index: number; selectable: boolean; onPress?: (i: number) => void }) {
  if (!selectable) return <View style={styles.slotSpacer} />;
  return (
    <Pressable style={styles.slot} onPress={() => onPress?.(index)}>
      <ThemedText type="smallBold">+</ThemedText>
    </Pressable>
  );
}

export function TeamTimeline({ team, selectable = false, onSelectSlot, onEditPress }: Props) {
  const entries = mergedTimeline(team);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{team.name}</ThemedText>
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Slot index={0} selectable={selectable} onPress={onSelectSlot} />
        {entries.map((entry, i) => (
          <View key={entry.id} style={styles.cardGroup}>
            <ThemedView type={entry.isSeed ? 'backgroundSelected' : 'backgroundElement'} style={styles.card}>
              {entry.isSeed ? (
                <ThemedText type="code" themeColor="textSecondary">
                  START
                </ThemedText>
              ) : null}
              <ThemedText type="small" numberOfLines={2}>
                {entry.title}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {entry.artist}
              </ThemedText>
              <ThemedText type="code">{entry.releaseDate.slice(0, 4)}</ThemedText>
            </ThemedView>
            <Slot index={i + 1} selectable={selectable} onPress={onSelectSlot} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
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
    width: 96,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.half,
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
