import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type Props = {
  label: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
};

// A slim, fixed-height transport bar docked below the boards — previously
// these two controls lived in the control panel above, competing for
// attention with whichever phase-specific buttons were also showing there.
// Pulling them down here (plus a big, unambiguous circular play/pause)
// keeps the top of the screen to just the decision the GM needs to make
// right now, and leaves the boards their own room instead of losing a
// fixed 40% of the screen to a full media-player-style layout.
export function AudioPlayerBar({ label, isPlaying, onTogglePlay, onReplay }: Props) {
  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      <View style={styles.controls}>
        <Pressable style={styles.replayButton} onPress={onReplay} hitSlop={8}>
          <ThemedText style={styles.replayIcon}>🔁</ThemedText>
        </Pressable>
        <Pressable style={styles.playButton} onPress={onTogglePlay} hitSlop={8}>
          <ThemedText themeColor="background" style={styles.playIcon}>
            {isPlaying ? '⏸' : '▶'}
          </ThemedText>
        </Pressable>
        {/* Balances the replay button on the left so the play circle reads
            as centered rather than shifted right. */}
        <View style={styles.spacer} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    gap: Spacing.one,
  },
  label: {
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  replayButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replayIcon: {
    fontSize: 20,
    lineHeight: 24,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3c87f7',
  },
  playIcon: {
    fontSize: 30,
    lineHeight: 36,
  },
  spacer: {
    width: 44,
  },
});
