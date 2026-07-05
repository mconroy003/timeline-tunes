import { StyleSheet, Text, View } from 'react-native';

import { EqBars } from '@/components/EqBars';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

// The player device never plays audio itself (the host's device is the
// only speaker) and nothing broadcasts the GM's real play/pause state or
// position, so this is a generic "something's playing" indicator, not a
// synced player — no buttons, no progress bar, just the label + EQ bars.
export function NowPlayingReadOnly() {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <Text style={styles.iconText}>🎧</Text>
      </View>
      <View style={styles.label}>
        <Text style={styles.title}>Mystery sample</Text>
        <Text style={styles.subtitle}>host controls playback</Text>
      </View>
      <EqBars playing />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: SpotlightColors.dark,
    borderRadius: 18,
    padding: 13,
    paddingHorizontal: 15,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 18,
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
  subtitle: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
  },
});
