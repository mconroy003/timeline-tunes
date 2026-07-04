import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

// `disabled` alone gives no visual feedback that a tap registered, which is
// exactly what invites a user to keep tapping through a slow network
// round-trip. `loading` swaps in a spinner so a single tap visibly "took"
// while it's in flight.
export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable style={[styles.button, loading && styles.loading]} onPress={onPress} disabled={disabled}>
      {loading ? (
        <ActivityIndicator color="#ffffff" size="small" />
      ) : (
        <ThemedText type="smallBold" themeColor="background">
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    minWidth: 44,
    alignItems: 'center',
    backgroundColor: '#3c87f7',
  },
  loading: {
    opacity: 0.8,
  },
});
