import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

// Landing step of the Host Setup design — Create/Join are now two full
// steps of their own (app/gm/setup.tsx.../app/join/index.tsx), not an
// inline code field on this screen.
export default function HomeScreen() {
  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.logoBlock}>
          <View style={styles.logoIcon}>
            <Text style={styles.logoIconText}>🎵</Text>
          </View>
          <Text style={styles.logoTitle}>TIMELINE</Text>
          <Text style={styles.logoSubtitle}>the music guessing party</Text>
        </View>

        <View style={styles.buttons}>
          {/* Both routes go through How to Play first (passing which wizard
              to resume after) rather than straight to /gm/setup or /join —
              new players get the rules before they're dropped into a room.
              "as never" because /how-to-play is new and typed-routes'
              generated .expo/types/router.d.ts (gitignored, per-machine)
              hasn't picked it up yet — regenerates next `expo start`,
              matching the same workaround already used for "/join" below. */}
          <Link href={{ pathname: '/how-to-play', params: { next: 'create' } } as never} asChild>
            <Pressable style={styles.createButton}>
              <Text style={styles.createButtonText}>🎉 Create a game</Text>
            </Pressable>
          </Link>
          <Link href={{ pathname: '/how-to-play', params: { next: 'join' } } as never} asChild>
            <Pressable style={styles.joinButton}>
              <Text style={styles.joinButtonText}>🔑 Join a game</Text>
            </Pressable>
          </Link>
          <Text style={styles.caption}>Create if you're hosting · Join with a room code</Text>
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
    justifyContent: 'center',
    gap: 40,
    paddingHorizontal: 26,
  },
  logoBlock: {
    alignItems: 'center',
    gap: 14,
  },
  logoIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: SpotlightColors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: SpotlightColors.danger,
    shadowOpacity: 0.35,
    shadowRadius: 34,
    shadowOffset: { width: 0, height: 16 },
    elevation: 8,
  },
  logoIconText: {
    fontSize: 40,
  },
  logoTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 38,
    letterSpacing: 0.5,
    color: SpotlightColors.dark,
    lineHeight: 50,
  },
  logoSubtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: SpotlightColors.mutedLight,
    marginTop: -8,
  },
  buttons: {
    gap: 12,
  },
  createButton: {
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  createButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 19,
    color: SpotlightColors.white,
  },
  joinButton: {
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.white,
    borderWidth: 2,
    borderColor: 'rgba(42,32,24,0.15)',
  },
  joinButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 19,
    color: SpotlightColors.dark,
  },
  caption: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.mutedLight,
    textAlign: 'center',
    marginTop: 6,
  },
});
