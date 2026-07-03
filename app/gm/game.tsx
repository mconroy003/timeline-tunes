import { Redirect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JudgeControls } from '@/components/JudgeControls';
import { RoomCodeBanner } from '@/components/RoomCodeBanner';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnIndicator } from '@/components/TurnIndicator';
import { Spacing } from '@/constants/theme';
import { useGameState } from '@/lib/game-state';

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.primaryButton} onPress={onPress}>
      <ThemedText type="smallBold" themeColor="background">
        {label}
      </ThemedText>
    </Pressable>
  );
}

export default function GmGameScreen() {
  const { state, actions } = useGameState();

  if (!state.roomCode) return <Redirect href="/gm/setup" />;

  const currentTeam = state.teams.find((team) => team.id === state.currentTeamId)!;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <RoomCodeBanner code={state.roomCode} />
          <TurnIndicator teams={state.teams} currentTeamId={state.currentTeamId} />
        </View>

        <ThemedView type="backgroundElement" style={styles.controlPanel}>
          {state.phase === 'idle' ? <PrimaryButton label="▶ Play Song" onPress={actions.playSong} /> : null}

          {state.phase === 'playing_audio' && state.currentSong ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                🎵 Now playing (GM only)
              </ThemedText>
              <ThemedText type="smallBold">
                {state.currentSong.title} — {state.currentSong.artist} ({state.currentSong.releaseDate.slice(0, 4)})
              </ThemedText>
              <PrimaryButton label="Ready for Guess" onPress={actions.readyForGuess} />
            </>
          ) : null}

          {state.phase === 'awaiting_placement' && state.currentSong ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                🎵 {state.currentSong.title} — {state.currentSong.artist} ({state.currentSong.releaseDate.slice(0, 4)})
              </ThemedText>
              <ThemedText type="smallBold">Tap the correct slot in {currentTeam.name}&apos;s timeline below</ThemedText>
            </>
          ) : null}

          {state.phase === 'awaiting_token_guess' && state.currentSong ? (
            <JudgeControls
              label={`Did ${currentTeam.name} name the song + artist correctly?`}
              onCorrect={() => actions.judgeTokenGuess(true)}
              onIncorrect={() => actions.judgeTokenGuess(false)}
            />
          ) : null}

          {state.phase === 'resolved' ? (
            <>
              <ThemedText type="smallBold">
                Placement: {state.lastPlacementCorrect ? '✓ Correct' : '✕ Incorrect'} · Token guess:{' '}
                {state.lastTokenGuessCorrect ? '✓ Correct' : '✕ Incorrect'}
              </ThemedText>
              <PrimaryButton label="Next Team" onPress={actions.continueToNextTeam} />
            </>
          ) : null}
        </ThemedView>

        <ScrollView style={styles.boards} contentContainerStyle={styles.boardsContent}>
          {state.teams.map((team) => (
            <TeamTimeline
              key={team.id}
              team={team}
              selectable={state.phase === 'awaiting_placement' && team.id === state.currentTeamId}
              onSelectSlot={actions.placeCard}
            />
          ))}
        </ScrollView>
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
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  header: {
    gap: Spacing.two,
  },
  controlPanel: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  primaryButton: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    backgroundColor: '#3c87f7',
  },
  boards: {
    flex: 1,
  },
  boardsContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
});
