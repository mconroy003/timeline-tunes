import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

// Handoff screen after a real session has been created (win-condition.tsx's
// "Start game" already called createSession) — shows the real room code so
// the host can share it, then "Let's play" is what actually enters the
// live game screen. The imported design's mockup didn't wire up that final
// button (its demo has nowhere further to go), but the app obviously needs
// one.
export default function GmRoomReadyScreen() {
  const { sessionId, code, teamCount, target } = useLocalSearchParams<{
    sessionId: string;
    code: string;
    teamCount: string;
    target: string;
  }>();

  const digits = (code ?? '').split('');

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Text style={styles.emoji}>🎉</Text>
          <Text style={styles.title}>Game ready!</Text>
          <Text style={styles.subtitle}>Share this code so teams can join</Text>

          <View style={styles.digitsRow}>
            {digits.map((digit, i) => (
              <View key={i} style={styles.digitBox}>
                <Text style={styles.digitText}>{digit}</Text>
              </View>
            ))}
          </View>

          <View style={styles.statsCard}>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Teams</Text>
              <Text style={styles.statValue}>{teamCount}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Songs to win</Text>
              <Text style={styles.statValue}>{target}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Pressable style={styles.playButton} onPress={() => router.replace({ pathname: '/gm/game', params: { sessionId } })}>
            <Text style={styles.playButtonText}>Let&apos;s play ▶</Text>
          </Pressable>
          <Pressable style={styles.resetLink} onPress={() => router.replace('/')}>
            <Text style={styles.resetLinkText}>↺ Start over</Text>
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
    paddingHorizontal: 30,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  emoji: {
    fontSize: 52,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 28,
    lineHeight: 36,
    color: SpotlightColors.dark,
  },
  subtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    marginTop: -12,
  },
  digitsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  digitBox: {
    width: 54,
    height: 64,
    borderRadius: 16,
    backgroundColor: SpotlightColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  digitText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 40,
    color: SpotlightColors.dark,
    marginTop: 10  
  },
  statsCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 18,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statLabel: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
  },
  statValue: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  footer: {
    paddingBottom: 26,
    gap: 14,
    alignItems: 'center',
  },
  playButton: {
    width: '100%',
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  playButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    color: SpotlightColors.white,
  },
  resetLink: {
    paddingVertical: 4,
  },
  resetLinkText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.muted,
    textDecorationLine: 'underline',
  },
});
