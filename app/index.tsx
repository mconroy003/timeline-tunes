import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useGameState } from '@/lib/game-state';

export default function HomeScreen() {
  const { state } = useGameState();
  const hasActiveRoom = state.roomCode !== '';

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

        <Link href={hasActiveRoom ? `/join/${state.roomCode}` : '/'} asChild>
          <Pressable style={styles.buttonSecondary} disabled={!hasActiveRoom}>
            <ThemedText type="smallBold" themeColor={hasActiveRoom ? 'text' : 'textSecondary'}>
              {hasActiveRoom ? `Join Room (${state.roomCode})` : 'No active room yet'}
            </ThemedText>
          </Pressable>
        </Link>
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
    maxWidth: 320,
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    borderWidth: 1,
  },
});
