import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

const BAR_COLORS = ['#F5B301', '#2FB8A6', '#F0563A', '#E8618C'];
const PAUSED_SCALE = [0.3, 0.6, 0.4, 0.7];

function EqBar({ index, playing }: { index: number; playing: boolean }) {
  const scale = useSharedValue(PAUSED_SCALE[index]);

  useEffect(() => {
    if (playing) {
      scale.value = withDelay(
        index * 150,
        withRepeat(withSequence(withTiming(1, { duration: 350 }), withTiming(0.3, { duration: 350 })), -1, true)
      );
    } else {
      scale.value = withTiming(PAUSED_SCALE[index], { duration: 200 });
    }
  }, [playing, index, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.value }] }));

  return <Animated.View style={[styles.eqBar, { backgroundColor: playing ? BAR_COLORS[index] : 'rgba(255,255,255,0.35)' }, style]} />;
}

// Shared by NowPlayingCard (GM, interactive) and NowPlayingReadOnly
// (players) — both need the exact same 4-bar animated visualizer.
export function EqBars({ playing }: { playing: boolean }) {
  return (
    <View style={styles.eqRow}>
      {[0, 1, 2, 3].map((i) => (
        <EqBar key={i} index={i} playing={playing} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  eqRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 20,
  },
  eqBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
});
