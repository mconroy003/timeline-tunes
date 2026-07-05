import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EqBars } from '@/components/EqBars';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type Props = {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onRestart: () => void;
};

export function NowPlayingCard({ isPlaying, currentTime, duration, onTogglePlay, onRestart }: Props) {
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable style={styles.playButton} onPress={onTogglePlay} hitSlop={6}>
          <Text style={styles.playIcon}>{isPlaying ? '⏸' : '▶'}</Text>
        </Pressable>
        <Pressable style={styles.restartButton} onPress={onRestart} hitSlop={6}>
          <Text style={styles.restartIcon}>↺</Text>
        </Pressable>
        <View style={styles.label}>
          <Text style={styles.title}>Mystery sample</Text>
          <Text style={styles.time}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Text>
        </View>
        <EqBars playing={isPlaying} />
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: SpotlightColors.dark,
    borderRadius: 18,
    padding: 12,
    paddingHorizontal: 14,
    gap: 11,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  playButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: SpotlightColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    fontSize: 17,
    color: SpotlightColors.dark,
  },
  restartButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restartIcon: {
    fontSize: 17,
    color: SpotlightColors.white,
  },
  label: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13.5,
    color: SpotlightColors.white,
  },
  time: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: SpotlightColors.amber,
    borderRadius: 3,
  },
});
