import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type Props = {
  label: string;
  onCorrect: () => void;
  onIncorrect: () => void;
};

export function JudgeControls({ label, onCorrect, onIncorrect }: Props) {
  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View style={styles.buttons}>
        <Pressable style={[styles.button, styles.correct]} onPress={onCorrect}>
          <ThemedText type="smallBold" themeColor="background">
            ✓ Correct
          </ThemedText>
        </Pressable>
        <Pressable style={[styles.button, styles.incorrect]} onPress={onIncorrect}>
          <ThemedText type="smallBold" themeColor="background">
            ✕ Incorrect
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
  },
  correct: {
    backgroundColor: '#2e9e5b',
  },
  incorrect: {
    backgroundColor: '#c0392b',
  },
});
