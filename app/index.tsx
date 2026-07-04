import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const [codeInput, setCodeInput] = useState('');

  const joinRoom = () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) return;
    router.push(`/join/${code}`);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title">Timeline Tunes</ThemedText>

        <Link href="/gm/setup" asChild>
          <Pressable style={styles.buttonPrimary}>
            <ThemedText type="smallBold" themeColor="background">
              Create Room
            </ThemedText>
          </Pressable>
        </Link>

        <ThemedView type="backgroundElement" style={styles.joinSection}>
          <ThemedText type="small" themeColor="textSecondary">
            Have a room code?
          </ThemedText>
          <TextInput
            value={codeInput}
            onChangeText={setCodeInput}
            placeholder="Enter room code"
            autoCapitalize="characters"
            autoCorrect={false}
            spellCheck={false}
            style={styles.input}
          />
          <Pressable style={styles.buttonSecondary} onPress={joinRoom} disabled={!codeInput.trim()}>
            <ThemedText type="smallBold" themeColor={codeInput.trim() ? 'text' : 'textSecondary'}>
              Join Room
            </ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  buttonPrimary: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    backgroundColor: '#3c87f7',
  },
  buttonSecondary: {
    width: '100%',
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    borderWidth: 1,
  },
  joinSection: {
    width: '100%',
    maxWidth: 320,
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.light.backgroundSelected,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    letterSpacing: 2,
  },
});
