import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JudgeControls } from '@/components/JudgeControls';
import { PlacementResultBanner } from '@/components/PlacementResultBanner';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { Song } from '@/lib/types';

type Props = {
  visible: boolean;
  teamName: string;
  placementCorrect: boolean;
  revealed: boolean;
  resolvedSong: Song | null;
  onReveal: () => void;
  onJudge: (correct: boolean) => void;
  disabled?: boolean;
};

// The bonus-guess phase has the most content of any phase (result banner +
// reveal gate + identity + judge buttons) — stacking all of that inline in
// the control panel was pushing the boards down to almost nothing on real
// screens. Presenting it as a bottom sheet instead means the boards' own
// layout height never depends on how much this phase needs to show; the
// boards stay visible (dimmed) behind it the whole time.
export function JudgeSheet({ visible, teamName, placementCorrect, revealed, resolvedSong, onReveal, onJudge, disabled }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent>
      <View style={styles.backdrop}>
        <ThemedView type="backgroundElement" style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.three }]}>
          <PlacementResultBanner correct={placementCorrect} />
          <View style={styles.divider} />

          {!revealed ? (
            <>
              <ThemedText type="smallBold">
                Have {teamName} say the song title + artist out loud, then reveal to judge.
              </ThemedText>
              <PrimaryButton label="🔒 Reveal Answer" onPress={onReveal} disabled={disabled} />
            </>
          ) : (
            <>
              {resolvedSong ? (
                <ThemedView type="backgroundSelected" style={styles.identityReveal}>
                  <ThemedText type="subtitle">{resolvedSong.title}</ThemedText>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {resolvedSong.artist} · {resolvedSong.releaseDate.slice(0, 4)}
                  </ThemedText>
                </ThemedView>
              ) : null}
              <ThemedText type="small" themeColor="textSecondary">
                🎤 SEPARATE BONUS — not the placement above
              </ThemedText>
              <JudgeControls
                label={`Did ${teamName} name the song title + artist out loud correctly?`}
                onCorrect={() => onJudge(true)}
                onIncorrect={() => onJudge(false)}
              />
            </>
          )}
        </ThemedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(128,128,128,0.3)',
  },
  identityReveal: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.half,
    alignItems: 'center',
  },
});
