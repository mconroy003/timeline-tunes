import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { formatMonthDay } from '@/lib/dateFormat';
import type { Song } from '@/lib/types';

type Props = {
  // The discarded song, or null when there's nothing to show — controls
  // visibility directly rather than a separate boolean, so the modal always
  // has something to render while it's up.
  song: Song | null;
  onDismiss: () => void;
};

// Shown right after a token reroll (useGmActions.tradeSong) so the GM
// doesn't lose track of what got skipped — game.tsx holds off restarting
// audio / enabling the new song's placement UI until this is dismissed.
export function SkippedSongModal({ song, onDismiss }: Props) {
  return (
    <Modal visible={song !== null} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.emoji}>🔄</Text>
          <Text style={styles.title}>Skipped</Text>
          {song ? (
            <View style={styles.songBlock}>
              <Text style={styles.year}>{song.releaseDate.slice(0, 4)}</Text>
              <Text style={styles.monthDay}>{formatMonthDay(song.releaseDate)}</Text>
              <Text style={styles.songTitle}>{song.title}</Text>
              <Text style={styles.songArtist}>{song.artist}</Text>
            </View>
          ) : null}
          <Text style={styles.body}>Traded away for a new song — worth remembering for later.</Text>
          <Pressable style={styles.button} onPress={onDismiss}>
            <Text style={styles.buttonText}>Got it — play next song</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(42,32,24,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: SpotlightColors.cardBackground,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emoji: {
    fontSize: 36,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    lineHeight: 27,
    color: SpotlightColors.dark,
  },
  songBlock: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 4,
  },
  year: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 34,
    color: SpotlightColors.dark,
  },
  monthDay: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    marginTop: -2,
  },
  songTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    lineHeight: 20,
    color: SpotlightColors.dark,
    marginTop: 4,
    textAlign: 'center',
  },
  songArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    color: SpotlightColors.muted,
    textAlign: 'center',
  },
  body: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    lineHeight: 19,
    color: SpotlightColors.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
  button: {
    width: '100%',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: SpotlightColors.dark,
  },
  buttonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
});
