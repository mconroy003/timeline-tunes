import AsyncStorage from '@react-native-async-storage/async-storage';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

const SEEN_HOW_TO_PLAY_KEY = 'timeline-tunes:seenHowToPlay';

// Landing step of the Host Setup design — Create/Join are now two full
// steps of their own (app/gm/setup.tsx.../app/join/index.tsx), not an
// inline code field on this screen.
export default function HomeScreen() {
  // Gates the initial render so a first-time device redirects straight to
  // How to Play before this screen's buttons ever show, instead of
  // flashing them first. Returning devices resolve this near-instantly.
  const [readyToShow, setReadyToShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SEEN_HOW_TO_PLAY_KEY).then((seen) => {
      if (cancelled) return;
      if (seen) {
        setReadyToShow(true);
      } else {
        // Mark it seen now (not after they finish reading) — a mid-read
        // back-out shouldn't re-trigger the forced screen on next launch,
        // it's still reachable any time via the button below.
        AsyncStorage.setItem(SEEN_HOW_TO_PLAY_KEY, '1');
        router.replace('/how-to-play');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!readyToShow) return <View style={styles.screen} />;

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
          <Link href="/gm/setup" asChild>
            <Pressable style={styles.createButton}>
              <Text style={styles.createButtonText}>🎉 Create a game</Text>
            </Pressable>
          </Link>
          {/* Typed-routes generation doesn't expose the bare "/join" index
              path as a literal here (it only lists "/join/index", which at
              runtime actually matches the sibling [code].tsx dynamic route
              with code="index" instead of this folder's index screen —
              confirmed by hand). "/join" is the correct runtime path. */}
          <Link href={'/join' as never} asChild>
            <Pressable style={styles.joinButton}>
              <Text style={styles.joinButtonText}>🔑 Join a game</Text>
            </Pressable>
          </Link>
          <Text style={styles.caption}>Create if you're hosting · Join with a room code</Text>

          <Link href="/how-to-play" asChild>
            <Pressable style={styles.howToPlayButton} hitSlop={8}>
              <Text style={styles.howToPlayButtonText}>❓ How to play</Text>
            </Pressable>
          </Link>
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
  howToPlayButton: {
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 6,
  },
  howToPlayButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.muted,
  },
});
