import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const PALETTE = ['#F0563A', '#7B5EA7', '#2FB8A6', '#E8930C', '#E8618C', '#3F7DD8'];
const PIECE_COUNT = 26;
const FALL_DISTANCE = 640;

type PieceSpec = {
  left: number;
  width: number;
  height: number;
  color: string;
  round: boolean;
  duration: number;
  delay: number;
};

function ConfettiPiece({ spec }: { spec: PieceSpec }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(spec.delay, withTiming(1, { duration: spec.duration, easing: Easing.in(Easing.quad) }));
    // Runs once on mount — RevealOverlay's parent Modal mounts fresh each
    // time the reveal phase starts, so this never needs to re-trigger itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -20 + progress.value * FALL_DISTANCE }, { rotate: `${progress.value * 720}deg` }],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: `${spec.left}%`,
          width: spec.width,
          height: spec.height,
          backgroundColor: spec.color,
          borderRadius: spec.round ? 999 : 2,
        },
        style,
      ]}
    />
  );
}

// A one-shot falling/rotating confetti burst — mount this fresh each time
// you want it to play (it doesn't loop or reset itself).
export function ConfettiBurst() {
  const pieces = useMemo<PieceSpec[]>(
    () =>
      Array.from({ length: PIECE_COUNT }, (_, i) => ({
        left: Math.random() * 100,
        width: 6 + Math.random() * 7,
        height: 10 + Math.random() * 8,
        color: PALETTE[i % PALETTE.length],
        round: Math.random() > 0.5,
        duration: 1100 + Math.random() * 900,
        delay: Math.random() * 350,
      })),
    []
  );

  return (
    <>
      {pieces.map((spec, i) => (
        <ConfettiPiece key={i} spec={spec} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    top: -20,
  },
});
