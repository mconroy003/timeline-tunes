import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

const CODE_LENGTH = 4;
const KEYPAD_ROWS: (string | null)[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [null, '0', 'del'],
];

// Numeric keypad code entry (Host Setup design) — once 4 digits are in,
// this just navigates to the existing /join/[code] board screen and lets
// its own "room not found" handling do the validation, rather than
// duplicating a lookup here.
export default function JoinCodeScreen() {
  const [code, setCode] = useState('');

  // Navigation is a side effect, so it belongs in an effect reacting to
  // `code` — calling router.push from inside the setCode updater above
  // (its previous home) ran it during render, which React logs as "Cannot
  // update a component while rendering a different component".
  useEffect(() => {
    if (code.length === CODE_LENGTH) {
      router.push(`/join/${code}`);
    }
  }, [code]);

  const pressKey = (key: string) => {
    if (key === 'del') {
      setCode((prev) => prev.slice(0, -1));
      return;
    }
    setCode((prev) => (prev.length >= CODE_LENGTH ? prev : prev + key));
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.backButtonText}>‹ Back</Text>
        </Pressable>

        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.emoji}>🔑</Text>
            <Text style={styles.title}>Join a game</Text>
            <Text style={styles.subtitle}>Ask the host for the 4-digit room code</Text>
          </View>

          <View style={styles.digitsRow}>
            {Array.from({ length: CODE_LENGTH }, (_, i) => {
              const filled = i < code.length;
              const isCursor = i === code.length;
              return (
                <View key={i} style={[styles.digitBox, isCursor && styles.digitBoxCursor]}>
                  <Text style={styles.digitText}>{filled ? code[i] : ''}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.keypadRow}>
                {row.map((key, colIndex) => {
                  if (key === null) return <View key={colIndex} style={styles.keyButtonBlank} />;
                  return (
                    <Pressable key={colIndex} style={styles.keyButton} onPress={() => pressKey(key)}>
                      <Text style={styles.keyText}>{key === 'del' ? '⌫' : key}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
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
    paddingHorizontal: 26,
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
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  header: {
    alignItems: 'center',
  },
  emoji: {
    fontSize: 40,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 34,
    color: SpotlightColors.dark,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    marginTop: 4,
  },
  digitsRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  digitBox: {
    width: 58,
    height: 68,
    borderRadius: 16,
    backgroundColor: SpotlightColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  digitBoxCursor: {
    shadowColor: SpotlightColors.danger,
    shadowOpacity: 0.5,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    borderWidth: 2.5,
    borderColor: SpotlightColors.danger,
  },
  digitText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 40,
    color: SpotlightColors.dark,
  },
  keypad: {
    width: '100%',
    maxWidth: 280,
    gap: 10,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 10,
  },
  keyButton: {
    flex: 1,
    height: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.white,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  keyButtonBlank: {
    flex: 1,
    height: 58,
  },
  keyText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 24,
    lineHeight: 32,
    color: SpotlightColors.dark,
  },
});
