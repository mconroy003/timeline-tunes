import { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ConfettiBurst } from '@/components/ConfettiBurst';
import { WaitingDots } from '@/components/WaitingDots';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

type Props = {
  visible: boolean;
  correct: boolean;
  isYourTeam: boolean;
  activeTeamName: string;
  song: { title: string; artist: string; releaseDate: string } | null;
  outcome: boolean | null;
};

// Read-only counterpart to ResultOverlay — same merged "result + bonus"
// moment, no buttons, ends on "waiting for the host" throughout.
export function PlayerResultOverlay({ visible, correct, isYourTeam, activeTeamName, song, outcome }: Props) {
  const floodColor = correct ? SpotlightColors.success : SpotlightColors.danger;
  const floodScale = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      floodScale.value = 0;
      floodScale.value = withTiming(1, { duration: 550 });
    }
  }, [visible, floodScale]);

  const floodStyle = useAnimatedStyle(() => ({ transform: [{ scale: floodScale.value }] }));

  const headline = isYourTeam ? (correct ? 'You nailed it!' : 'Not this time') : `${activeTeamName}${correct ? ' nailed it!' : ' missed'}`;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.container}>
        <Animated.View style={[styles.flood, { backgroundColor: floodColor }, floodStyle]} />
        {visible ? <ConfettiBurst /> : null}

        <View style={styles.content}>
          <Text style={styles.emoji}>{correct ? '🎉' : '🙈'}</Text>
          <Text style={styles.headline}>{headline}</Text>

          {song ? (
            <View style={styles.identityCard}>
              <Text style={styles.year}>{song.releaseDate.slice(0, 4)}</Text>
              <Text style={styles.songTitle}>{song.title}</Text>
              <Text style={styles.songArtist}>{song.artist}</Text>
            </View>
          ) : null}

          <Text style={styles.subtext}>
            {correct ? `Added to ${activeTeamName}'s timeline ✓` : `No card this round for ${activeTeamName}`}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.bonusPrompt}>
            {isYourTeam
              ? 'Called out the title & artist before the reveal? The host is confirming your bonus token now 🎟️'
              : `${activeTeamName} could earn a bonus token if they named the title & artist before seeing this — the host is confirming now 🎟️`}
          </Text>

          {outcome !== null ? <Text style={styles.outcomeText}>{outcome ? '🎟️ Token earned!' : 'No token this time'}</Text> : null}

          <View style={styles.waitingRow}>
            <Text style={styles.waitingText}>Waiting for the host</Text>
            <WaitingDots color="rgba(255,255,255,0.8)" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 30,
    backgroundColor: SpotlightColors.cardBackground,
    overflow: 'hidden',
  },
  flood: {
    position: 'absolute',
    top: '55%',
    left: '50%',
    width: 2200,
    height: 2200,
    marginLeft: -1100,
    marginTop: -1100,
    borderRadius: 1100,
  },
  content: {
    alignItems: 'center',
    gap: 13,
    width: '100%',
    maxWidth: 340,
  },
  emoji: {
    fontSize: 58,
  },
  headline: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 27,
    color: SpotlightColors.white,
    textAlign: 'center',
    lineHeight: 36,
  },
  identityCard: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    minWidth: 220,
  },
  year: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 36,
    lineHeight: 48,
    color: SpotlightColors.dark,
  },
  songTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 22,
    color: SpotlightColors.dark,
    marginTop: 6,
    textAlign: 'center',
  },
  songArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    textAlign: 'center',
  },
  subtext: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    width: '80%',
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginVertical: 2,
  },
  bonusPrompt: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  outcomeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    lineHeight: 24,
    color: SpotlightColors.dark,
    backgroundColor: SpotlightColors.white,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 2,
  },
  waitingText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
});
