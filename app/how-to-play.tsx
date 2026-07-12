import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

type Step = {
  emoji: string;
  accent: string;
  title: string;
  body: string;
};

const STEPS: Step[] = [
  {
    emoji: '🎧',
    accent: SpotlightColors.amber,
    title: 'Listen',
    body: 'The Game Master plays a short clip of a mystery song. Nobody — not even the GM — lets on what it is yet.',
  },
  {
    emoji: '📍',
    accent: SpotlightColors.danger,
    title: 'Place it',
    body: "Decide where the song fits in your team's timeline, oldest to newest — anywhere in it, not just tacked onto the end.",
  },
  {
    emoji: '✅',
    accent: SpotlightColors.success,
    title: 'Lock it in',
    body: 'The GM checks your placement. Guess right and the card joins your timeline for good.',
  },
  {
    emoji: '🎤',
    accent: SpotlightColors.amber,
    title: 'Bonus token',
    body: 'Call out the actual title & artist out loud before the reveal — get it right and earn a bonus token.',
  },
  {
    emoji: '🏆',
    accent: SpotlightColors.danger,
    title: 'Win',
    body: "First team to build a timeline as long as the target the host picked at setup wins the game.",
  },
];

// Shown once between the landing screen and either wizard (create or join),
// so brand-new players get the rules before they're dropped into a room —
// `next` tells us which flow to resume once they're done reading.
export default function HowToPlayScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();

  const continueToGame = () => {
    if (next === 'join') {
      router.replace('/join' as never);
    } else {
      router.replace('/gm/setup');
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.backButtonText}>‹ Back</Text>
        </Pressable>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.emoji}>🎵</Text>
            <Text style={styles.title}>How to Play</Text>
            <Text style={styles.subtitle}>One device runs the show — everyone else just listens and calls it out.</Text>
          </View>

          <View style={styles.stepList}>
            {STEPS.map((step, i) => (
              <View key={step.title} style={styles.stepCard}>
                <View style={[styles.stepBadge, { backgroundColor: step.accent }]}>
                  <Text style={styles.stepEmoji}>{step.emoji}</Text>
                </View>
                <View style={styles.stepTextBlock}>
                  <Text style={styles.stepTitle}>
                    {i + 1}. {step.title}
                  </Text>
                  <Text style={styles.stepBody}>{step.body}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.tokenCard}>
            <Text style={styles.tokenTitle}>🎟️ Tokens</Text>
            <Text style={styles.tokenBody}>
              Earn them from bonus guesses. Spend 3 to swap a song you don&apos;t like for a new one before you commit
              to a placement.
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable style={styles.continueButton} onPress={continueToGame}>
            <Text style={styles.continueButtonText}>Got it, let&apos;s play ▶</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  content: {
    paddingTop: 8,
    paddingBottom: 24,
    gap: 22,
  },
  header: {
    alignItems: 'center',
    gap: 4,
  },
  emoji: {
    fontSize: 40,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 28,
    lineHeight: 36,
    color: SpotlightColors.dark,
    marginTop: 6,
  },
  subtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  stepList: {
    gap: 10,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: SpotlightColors.white,
    borderRadius: 18,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  stepBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepEmoji: {
    fontSize: 22,
  },
  stepTextBlock: {
    flex: 1,
    gap: 3,
  },
  stepTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 21,
    color: SpotlightColors.dark,
  },
  stepBody: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: SpotlightColors.muted,
  },
  tokenCard: {
    backgroundColor: 'rgba(245,179,1,0.14)',
    borderRadius: 18,
    padding: 16,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(245,179,1,0.3)',
  },
  tokenTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  tokenBody: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: SpotlightColors.muted,
  },
  footer: {
    paddingTop: 8,
    paddingBottom: 18,
  },
  continueButton: {
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  continueButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    color: SpotlightColors.white,
  },
});
