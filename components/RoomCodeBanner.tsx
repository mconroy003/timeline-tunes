import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

// Hideable per-device (not synced) — mainly for a GM screen that's being
// cast/mirrored, so a late walk-up can't grab the code off the shared
// display once everyone who needs it has already joined. Hiding collapses
// the whole banner down to a single small line rather than just swapping
// the code for dots at the same title-sized text — the point is to give
// the screen space back, not merely obscure the digits.
export function RoomCodeBanner({ code }: { code: string }) {
  const [hidden, setHidden] = useState(false);

  if (hidden) {
    return (
      <Pressable onPress={() => setHidden(false)} hitSlop={8}>
        <ThemedView type="backgroundElement" style={styles.collapsedContainer}>
          <ThemedText type="small" themeColor="textSecondary">
            🙈 Room code hidden — tap to show
          </ThemedText>
        </ThemedView>
      </Pressable>
    );
  }

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <Pressable style={styles.headerRow} onPress={() => setHidden(true)} hitSlop={8}>
        <ThemedText type="small" themeColor="textSecondary">
          ROOM CODE
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          🙈 Hide
        </ThemedText>
      </Pressable>
      <ThemedText type="title" style={styles.code}>
        {code}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    gap: Spacing.half,
  },
  collapsedContainer: {
    alignItems: 'center',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  code: {
    letterSpacing: 4,
  },
});
