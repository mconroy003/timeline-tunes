import { useEffect } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ConfettiBurst } from '@/components/ConfettiBurst';
import { NowPlayingCard } from '@/components/NowPlayingCard';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import type { Song } from '@/lib/types';

type Props = {
  visible: boolean;
  correct: boolean;
  // True for the GM's own marked team, or every team when screencast mode
  // is on — hidden until the GM taps Reveal. Otherwise identity shows
  // immediately, no gate.
  identityHidden: boolean;
  revealed: boolean;
  onReveal: () => void;
  teamName: string;
  teamColor: string;
  song: Song | null;
  outcome: boolean | null;
  onJudge: (correct: boolean) => void;
  onNext: () => void;
  disabled?: boolean;
  // Lets the team replay the sample while calling out the bonus title/artist
  // guess — placeCard() already paused it on lock-in, so without this it's
  // gone for good the moment this overlay appears.
  audioIsPlaying: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  onAudioTogglePlay: () => void;
  onAudioRestart: () => void;
};

// Merges what used to be two sequential screens (a placement-result Reveal,
// then a separate "guess the bonus?" choice leading to a third judging
// screen) into one continuous overlay — placement result, identity, and the
// bonus judging question all in the same view. Removes a whole extra tap
// per round: there's no "Guess bonus" button to press before the judging
// question shows up, and no separate "Skip" — declining the bonus is just
// tapping "Missed it" directly, which was already functionally identical.
export function ResultOverlay({
  visible,
  correct,
  identityHidden,
  revealed,
  onReveal,
  teamName,
  teamColor,
  song,
  outcome,
  onJudge,
  onNext,
  disabled,
  audioIsPlaying,
  audioCurrentTime,
  audioDuration,
  onAudioTogglePlay,
  onAudioRestart,
}: Props) {
  const floodColor = correct ? SpotlightColors.success : SpotlightColors.danger;
  const floodScale = useSharedValue(0);
  const showIdentity = !identityHidden || revealed;
  // The "before" moment this refers to differs by flow: when identity is
  // gated behind Reveal, it's unambiguous (before that tap). When identity
  // shows immediately alongside this same screen, the only real boundary is
  // locking in the placement itself — the team has to call it out in that
  // same breath, before the GM's screen shows the answer.
  const judgeHintText = identityHidden
    ? `Before you tapped Reveal, did ${teamName} call out the song title and artist out loud? Tap what actually happened — a correct guess earns them a token.`
    : `The instant ${teamName} locked in their placement — before this screen showed the answer — did they call out the song title and artist out loud? Tap what actually happened.`;

  useEffect(() => {
    if (visible) {
      floodScale.value = 0;
      floodScale.value = withTiming(1, { duration: 550 });
    }
  }, [visible, floodScale]);

  const floodStyle = useAnimatedStyle(() => ({
    transform: [{ scale: floodScale.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.container}>
        <Animated.View style={[styles.flood, { backgroundColor: floodColor }, floodStyle]} />
        {visible ? <ConfettiBurst /> : null}

        <View style={styles.content}>
          <Text style={styles.emoji}>{correct ? '🎉' : '🙈'}</Text>
          <Text style={styles.resultTitle}>{correct ? 'Nailed it!' : 'Not quite'}</Text>

          {song ? (
            <View style={styles.playerWrap}>
              <NowPlayingCard
                isPlaying={audioIsPlaying}
                currentTime={audioCurrentTime}
                duration={audioDuration}
                onTogglePlay={onAudioTogglePlay}
                onRestart={onAudioRestart}
              />
            </View>
          ) : null}

          {!showIdentity ? (
            <>
              <View style={styles.identityCard}>
                <Text style={styles.hiddenText}>🔒 Hidden until reveal</Text>
              </View>
              <Text style={styles.hiddenHint}>
                🎤 Give {teamName} a chance to call out the song title and artist out loud before you tap below — it
                earns them a bonus token if they're right.
              </Text>
              <Pressable style={[styles.revealButton, { backgroundColor: teamColor }]} onPress={onReveal} disabled={disabled}>
                <Text style={styles.revealButtonText}>Reveal the answer</Text>
              </Pressable>
            </>
          ) : (
            <>
              {song ? (
                <View style={styles.identityCard}>
                  <Text style={styles.year}>{song.releaseDate.slice(0, 4)}</Text>
                  <Text style={styles.songTitle}>{song.title}</Text>
                  <Text style={styles.songArtist}>{song.artist}</Text>
                </View>
              ) : null}

              <Text style={styles.subtext}>
                {correct ? `Added to ${teamName}'s timeline ✓` : `No card this round for ${teamName}`}
              </Text>

              <View style={styles.divider} />

              {outcome === null ? (
                <>
                  {/* Deliberately doesn't say "Nailed it" here — that phrase
                      is already the placement-result headline above, and
                      reusing it on this button read as re-confirming the
                      placement rather than answering the separate bonus
                      question, leading GMs to tap it reflexively. */}
                  <Text style={styles.judgeQuestion}>🎤 Bonus: Did they get the title &amp; artist right?</Text>
                  <Text style={styles.judgeHint}>{judgeHintText}</Text>
                  <View style={styles.judgeRow}>
                    <Pressable style={styles.gotButton} onPress={() => onJudge(true)} disabled={disabled}>
                      {disabled ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.gotButtonText}>Yes +🎟️</Text>}
                    </Pressable>
                    <Pressable style={styles.missedButton} onPress={() => onJudge(false)} disabled={disabled}>
                      <Text style={styles.missedButtonText}>No</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={styles.doneBlock}>
                  <Text style={[styles.outcomeText, { color: teamColor }]}>{outcome ? '🎟️ Token earned!' : 'No token this time'}</Text>
                  <Pressable style={styles.nextButton} onPress={onNext} disabled={disabled}>
                    {disabled ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.nextButtonText}>Next team ▶</Text>}
                  </Pressable>
                </View>
              )}
            </>
          )}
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
    gap: 14,
    width: '100%',
    maxWidth: 340,
  },
  emoji: {
    fontSize: 62,
  },
  resultTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 40,
    color: SpotlightColors.white,
  },
  playerWrap: {
    width: '100%',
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
  hiddenText: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  hiddenHint: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  subtext: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'center',
  },
  revealButton: {
    borderRadius: 15,
    paddingVertical: 15,
    paddingHorizontal: 26,
  },
  revealButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.white,
  },
  divider: {
    height: 1,
    width: '80%',
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginVertical: 2,
  },
  judgeQuestion: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 21,
    color: SpotlightColors.white,
    textAlign: 'center',
  },
  judgeHint: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginTop: -6,
  },
  judgeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gotButton: {
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: SpotlightColors.dark,
  },
  gotButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
  missedButton: {
    borderRadius: 15,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderColor: SpotlightColors.white,
  },
  missedButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
  doneBlock: {
    alignItems: 'center',
    gap: 14,
  },
  outcomeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    // This pill clips overflow, so a too-tight lineHeight for this font
    // would cut the top of the text off entirely rather than just look
    // cramped — generous on purpose.
    lineHeight: 27,
    backgroundColor: SpotlightColors.white,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
  },
  nextButton: {
    borderRadius: 15,
    paddingVertical: 15,
    paddingHorizontal: 30,
    backgroundColor: SpotlightColors.dark,
  },
  nextButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.white,
  },
});
