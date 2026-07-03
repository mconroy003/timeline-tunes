import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { useGmActions } from '@/hooks/useGmActions';
import { useAuth } from '@/lib/auth';

export default function GmSetupScreen() {
  const { loading: authLoading, session: authSession } = useAuth();
  const { createSession } = useGmActions();
  const [teamNames, setTeamNames] = useState(['Team 1', 'Team 2']);
  const [targetScore, setTargetScore] = useState('10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateTeamName = (index: number, name: string) => {
    setTeamNames((prev) => prev.map((existing, i) => (i === index ? name : existing)));
  };

  const addTeam = () => setTeamNames((prev) => [...prev, `Team ${prev.length + 1}`]);

  const removeTeam = (index: number) => setTeamNames((prev) => prev.filter((_, i) => i !== index));

  const startGame = async () => {
    const validNames = teamNames.map((name) => name.trim()).filter(Boolean);
    if (validNames.length < 2 || submitting || authLoading || !authSession) return;
    setSubmitting(true);
    setError(null);
    try {
      const { sessionId } = await createSession(validNames, Number(targetScore) || 10);
      router.replace({ pathname: '/gm/game', params: { sessionId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the room — try again.');
      setSubmitting(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="title">New Game</ThemedText>

        <View style={styles.section}>
          <ThemedText type="smallBold">Teams</ThemedText>
          {teamNames.map((name, index) => (
            <View key={index} style={styles.teamRow}>
              <TextInput
                value={name}
                onChangeText={(text) => updateTeamName(index, text)}
                style={styles.input}
                placeholder={`Team ${index + 1}`}
              />
              {teamNames.length > 2 ? (
                <Pressable onPress={() => removeTeam(index)} style={styles.removeButton}>
                  <ThemedText type="smallBold">✕</ThemedText>
                </Pressable>
              ) : null}
            </View>
          ))}
          <Pressable onPress={addTeam} style={styles.addButton}>
            <ThemedText type="linkPrimary">
              + Add team
            </ThemedText>
          </Pressable>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">Target score</ThemedText>
          <TextInput
            value={targetScore}
            onChangeText={setTargetScore}
            keyboardType="number-pad"
            style={[styles.input, styles.scoreInput]}
          />
        </View>

        {error ? (
          <ThemedText type="small" themeColor="text" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <Pressable style={styles.startButton} onPress={startGame} disabled={submitting || authLoading}>
          <ThemedText type="smallBold" themeColor="background">
            {submitting ? 'Creating room…' : authLoading ? 'Setting up your device…' : 'Start Game'}
          </ThemedText>
        </Pressable>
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
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.light.backgroundSelected,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    color: 'white'
  },
  scoreInput: {
    maxWidth: 100,
  },
  removeButton: {
    padding: Spacing.two,
  },
  addButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.one,
  },
  startButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    backgroundColor: '#3c87f7',
  },
  error: {
    color: '#c0392b',
  },
});
