import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { StandingsList } from '@/components/StandingsList';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import type { TeamRow } from '@/lib/types';

type Props = {
  visible: boolean;
  onClose: () => void;
  teams: TeamRow[];
  currentTeamId: string | null;
  round: number;
  code: string;
  onRestart: () => void;
  onEditTeam: (team: TeamRow) => void;
  onEndGameEarly: () => void;
  restarting?: boolean;
};

// Replaces the old always-visible boards list + separate RoomCodeBanner —
// only the active team's rail stays on screen during play now, so "see
// everyone" moves here, opened on demand from the top bar's team pill.
// The room code (previously its own banner) is folded into this header
// since the imported design's top bar has no room-code display at all, and
// dropping that feature entirely wasn't the intent of adopting the design.
// Same for "End game early" — an existing safety valve with no obvious home
// in the imported top bar, so it lives here as a small link instead.
export function StandingsSheet({ visible, onClose, teams, currentTeamId, round, code, onRestart, onEditTeam, onEndGameEarly, restarting }: Props) {
  const [codeHidden, setCodeHidden] = useState(false);

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.title}>Standings · Round {round}</Text>
            <View style={styles.headerButtons}>
              <Pressable style={styles.resetButton} onPress={onRestart} disabled={restarting}>
                <Text style={styles.resetButtonText}>{restarting ? 'Restarting…' : '↺ Restart game'}</Text>
              </Pressable>
              <Pressable style={styles.closeButton} onPress={onClose}>
                <Text style={styles.closeButtonText}>✕</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.headerBottomRow}>
            <Pressable onPress={() => setCodeHidden((prev) => !prev)}>
              <Text style={styles.roomCode}>{codeHidden ? '🙈 Room code hidden — tap to show' : `Room ${code} · tap to hide`}</Text>
            </Pressable>
            <Pressable onPress={onEndGameEarly}>
              <Text style={styles.endGameLink}>End game early</Text>
            </Pressable>
          </View>
        </View>

        <StandingsList teams={teams} playingTeamId={currentTeamId} onEditTeam={onEditTeam} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(42,32,24,0.4)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '78%',
    backgroundColor: SpotlightColors.cardBackground,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
    gap: 4,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    lineHeight: 27,
    color: SpotlightColors.dark,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetButton: {
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 13,
  },
  resetButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SpotlightColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: SpotlightColors.muted,
  },
  headerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  endGameLink: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.danger,
  },
  roomCode: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.mutedLight,
  },
});
