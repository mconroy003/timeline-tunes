import { StyleSheet, View } from 'react-native';

import { SpotlightColors } from '@/constants/spotlightTheme';

// Progress indicator shared by the Host Setup wizard's Teams, Answer
// Visibility, and Win Condition steps (dot 1 always on; dot/bar N light up
// once you're on or past step N; the final dot stays dim — it represents
// the handoff screen, which this component doesn't need to actively
// highlight for).
export function StepDots({ step }: { step: 1 | 2 | 3 }) {
  const step2On = step >= 2;
  const step3On = step >= 3;
  return (
    <View style={styles.row}>
      <View style={[styles.dot, styles.dotOn]} />
      <View style={[styles.bar, step2On && styles.barOn]} />
      <View style={[styles.dot, step2On && styles.dotOn]} />
      <View style={[styles.bar, step3On && styles.barOn]} />
      <View style={[styles.dot, step3On && styles.dotOn]} />
      <View style={styles.bar} />
      <View style={styles.dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: 'rgba(42,32,24,0.18)',
  },
  dotOn: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: SpotlightColors.danger,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(42,32,24,0.14)',
  },
  barOn: {
    backgroundColor: SpotlightColors.danger,
  },
});
