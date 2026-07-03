import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useGmActions } from '@/hooks/useGmActions';
import { useTeams } from '@/hooks/useTeams';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export default function EditTeamScreen() {
  const { sessionId, teamId } = useLocalSearchParams<{ sessionId: string; teamId: string }>();
  const { teams, loading } = useTeams(sessionId ?? null);
  const { deleteCard, correctCardDate } = useGmActions();

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [dateValue, setDateValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!sessionId || !teamId) return <Redirect href="/gm/setup" />;
  if (loading) return null;

  const team = teams.find((t) => t.id === teamId);
  if (!team) return <Redirect href={{ pathname: '/gm/game', params: { sessionId } }} />;

  const startEditing = (index: number) => {
    setEditingIndex(index);
    setDateValue(team.timeline[index].releaseDate.slice(0, 10));
    setError(null);
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setError(null);
  };

  const handleSaveDate = async () => {
    if (editingIndex === null || pending) return;
    if (!DATE_PATTERN.test(dateValue)) {
      setError('Enter a date as YYYY-MM-DD.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await correctCardDate({ sessionId, team, index: editingIndex, newReleaseDate: dateValue });
      setEditingIndex(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save — try again.');
    } finally {
      setPending(false);
    }
  };

  const handleDelete = async (index: number) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await deleteCard({ sessionId, team, index });
      if (editingIndex === index) setEditingIndex(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete — try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <ThemedText type="title">Edit {team.name}</ThemedText>
          <Pressable onPress={() => router.push({ pathname: '/gm/game', params: { sessionId } })}>
            <ThemedText type="linkPrimary">Back to Game</ThemedText>
          </Pressable>
        </View>

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <ScrollView contentContainerStyle={styles.list}>
          {team.timeline.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No placed cards yet for this team.
            </ThemedText>
          ) : null}

          {team.timeline.map((entry, index) => (
            <ThemedView key={`${entry.id}-${index}`} type="backgroundElement" style={styles.row}>
              <View style={styles.rowInfo}>
                <ThemedText type="smallBold">{entry.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {entry.artist}
                </ThemedText>
                <ThemedText type="code">{entry.releaseDate.slice(0, 10)}</ThemedText>
              </View>

              {editingIndex === index ? (
                <View style={styles.editForm}>
                  <TextInput
                    value={dateValue}
                    onChangeText={setDateValue}
                    placeholder="YYYY-MM-DD"
                    style={styles.input}
                  />
                  <Pressable style={styles.saveButton} onPress={handleSaveDate} disabled={pending}>
                    <ThemedText type="smallBold" themeColor="background">
                      Save
                    </ThemedText>
                  </Pressable>
                  <Pressable style={styles.cancelButton} onPress={cancelEditing} disabled={pending}>
                    <ThemedText type="smallBold">Cancel</ThemedText>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.rowActions}>
                  <Pressable style={styles.correctButton} onPress={() => startEditing(index)} disabled={pending}>
                    <ThemedText type="smallBold" themeColor="background">
                      Correct Date
                    </ThemedText>
                  </Pressable>
                  <Pressable style={styles.deleteButton} onPress={() => handleDelete(index)} disabled={pending}>
                    <ThemedText type="smallBold" themeColor="background">
                      Delete
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </ThemedView>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
  row: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  rowInfo: {
    gap: Spacing.half,
  },
  rowActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  editForm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.4)',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  correctButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: '#3c87f7',
  },
  deleteButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: '#c0392b',
  },
  saveButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    backgroundColor: '#2e9e5b',
  },
  cancelButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  error: {
    color: '#c0392b',
  },
});
