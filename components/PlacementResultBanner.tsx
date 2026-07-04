import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

// Shared between the GM screen (shown the instant a slot is tapped — auto
// -judged, no GM decision needed) and the player/join screen (shown once
// `current_round.placement_correct` broadcasts the same result to viewers).
export function PlacementResultBanner({ correct }: { correct: boolean }) {
  return (
    <View style={[styles.banner, correct ? styles.correct : styles.incorrect]}>
      <ThemedText type="subtitle" themeColor="background">
        {correct ? '✓ Correct placement!' : '✕ Wrong placement'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
  },
  correct: {
    backgroundColor: '#2e9e5b',
  },
  incorrect: {
    backgroundColor: '#c0392b',
  },
});
