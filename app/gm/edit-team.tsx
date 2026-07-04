import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useGmActions } from '@/hooks/useGmActions';
import { useTeams } from '@/hooks/useTeams';
import { useTheme } from '@/hooks/use-theme';
import { fetchMissedCardsForTeam } from '@/lib/song-drawing';
import type { Song } from '@/lib/types';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export default function EditTeamScreen() {
  const theme = useTheme();
  const { sessionId, teamId } = useLocalSearchParams<{ sessionId: string; teamId: string }>();
  const { teams, loading } = useTeams(sessionId ?? null);
  const { deleteCard, correctCardDate, correctSeedCardDate, addCard, adjustTokens } = useGmActions();

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [dateValue, setDateValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [missedCards, setMissedCards] = useState<Song[]>([]);
  const [editingMissedId, setEditingMissedId] = useState<string | null>(null);
  const [missedDateValue, setMissedDateValue] = useState('');
  const [editingSeed, setEditingSeed] = useState(false);
  const [seedDateValue, setSeedDateValue] = useState('');

  const team = teams.find((t) => t.id === teamId);
  const timelineKey = team?.timeline.map((entry) => entry.id).join(',') ?? '';

  useEffect(() => {
    if (!team) return;
    let cancelled = false;
    const currentIds = new Set(team.timeline.map((entry) => entry.id));
    fetchMissedCardsForTeam(team.id, currentIds).then((cards) => {
      if (!cancelled) setMissedCards(cards);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team?.id, timelineKey]);

  if (!sessionId || !teamId) return <Redirect href="/gm/setup" />;
  if (loading) return null;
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

  const handleRestoreCard = async (song: Song) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await addCard({ sessionId, team, song });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that card — try again.');
    } finally {
      setPending(false);
    }
  };

  const startEditingMissed = (song: Song) => {
    setEditingMissedId(song.id);
    setMissedDateValue(song.releaseDate.slice(0, 10));
    setError(null);
  };

  const cancelEditingMissed = () => {
    setEditingMissedId(null);
  };

  const handleSaveMissedDateAndAdd = async (song: Song) => {
    if (pending) return;
    if (!DATE_PATTERN.test(missedDateValue)) {
      setError('Enter a date as YYYY-MM-DD.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await addCard({ sessionId, team, song: { ...song, releaseDate: missedDateValue } });
      setEditingMissedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that card — try again.');
    } finally {
      setPending(false);
    }
  };

  const handleAdjustTokens = async (delta: number) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await adjustTokens({ sessionId, team, delta });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update tokens — try again.');
    } finally {
      setPending(false);
    }
  };

  const startEditingSeed = () => {
    if (!team.seed_card) return;
    setEditingSeed(true);
    setSeedDateValue(team.seed_card.releaseDate.slice(0, 10));
    setError(null);
  };

  const cancelEditingSeed = () => {
    setEditingSeed(false);
  };

  const handleSaveSeedDate = async () => {
    if (pending) return;
    if (!DATE_PATTERN.test(seedDateValue)) {
      setError('Enter a date as YYYY-MM-DD.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await correctSeedCardDate({ sessionId, team, newReleaseDate: seedDateValue });
      setEditingSeed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save — try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* The whole screen used to be scrollable only from the timeline
            list down — the tokens/seed/missed-cards panels above it were
            fixed and could overflow off-screen with no way to reach them.
            KeyboardAvoidingView also lifts the focused input above the
            keyboard instead of letting it get covered. */}
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
        >
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <ThemedText type="title">Edit {team.name}</ThemedText>
              {/* router.back() pops back to the game screen that pushed this
                  one — router.push here would instead stack a second,
                  still-mounted game screen underneath, and its live audio
                  player + Realtime subscription would keep firing alongside
                  the visible one. */}
              <Pressable onPress={() => router.back()}>
                <ThemedText type="linkPrimary">Back to Game</ThemedText>
              </Pressable>
            </View>

            {error ? (
              <ThemedText type="small" style={styles.error}>
                {error}
              </ThemedText>
            ) : null}

            <ThemedView type="backgroundElement" style={styles.tokensPanel}>
              <ThemedText type="smallBold">Tokens: {team.tokens}</ThemedText>
              <View style={styles.tokenButtons}>
                <Pressable style={styles.tokenButton} onPress={() => handleAdjustTokens(-1)} disabled={pending || team.tokens === 0}>
                  <ThemedText type="smallBold" themeColor="background">
                    −1
                  </ThemedText>
                </Pressable>
                <Pressable style={styles.tokenButton} onPress={() => handleAdjustTokens(1)} disabled={pending}>
                  <ThemedText type="smallBold" themeColor="background">
                    +1
                  </ThemedText>
                </Pressable>
              </View>
            </ThemedView>

            {team.seed_card ? (
              <ThemedView type="backgroundElement" style={styles.row}>
                <View style={styles.rowInfo}>
                  <ThemedText type="code" themeColor="textSecondary">
                    START
                  </ThemedText>
                  <ThemedText type="smallBold">{team.seed_card.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {team.seed_card.artist}
                  </ThemedText>
                  <ThemedText type="code">{team.seed_card.releaseDate.slice(0, 10)}</ThemedText>
                </View>

                {editingSeed ? (
                  <View style={styles.editForm}>
                    <TextInput
                      value={seedDateValue}
                      onChangeText={setSeedDateValue}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={theme.textSecondary}
                      style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
                    />
                    <Pressable style={styles.saveButton} onPress={handleSaveSeedDate} disabled={pending}>
                      <ThemedText type="smallBold" themeColor="background">
                        Save
                      </ThemedText>
                    </Pressable>
                    <Pressable style={styles.cancelButton} onPress={cancelEditingSeed} disabled={pending}>
                      <ThemedText type="smallBold">Cancel</ThemedText>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.rowActions}>
                    <Pressable style={styles.correctButton} onPress={startEditingSeed} disabled={pending}>
                      <ThemedText type="smallBold" themeColor="background">
                        Correct Date
                      </ThemedText>
                    </Pressable>
                  </View>
                )}
              </ThemedView>
            ) : null}

            {missedCards.length > 0 ? (
              <ThemedView type="backgroundElement" style={styles.addCardPanel}>
                <ThemedText type="smallBold">Missed Cards — drawn this game but not on the board</ThemedText>
                {missedCards.map((song) =>
                  editingMissedId === song.id ? (
                    <View key={song.id} style={styles.editForm}>
                      <TextInput
                        value={missedDateValue}
                        onChangeText={setMissedDateValue}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={theme.textSecondary}
                        style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
                      />
                      <Pressable style={styles.saveButton} onPress={() => handleSaveMissedDateAndAdd(song)} disabled={pending}>
                        <ThemedText type="smallBold" themeColor="background">
                          Save &amp; Add
                        </ThemedText>
                      </Pressable>
                      <Pressable style={styles.cancelButton} onPress={cancelEditingMissed} disabled={pending}>
                        <ThemedText type="smallBold">Cancel</ThemedText>
                      </Pressable>
                    </View>
                  ) : (
                    <View key={song.id} style={styles.missedCardRow}>
                      <View style={styles.rowInfo}>
                        <ThemedText type="smallBold">{song.title}</ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {song.artist} · {song.releaseDate.slice(0, 4)}
                        </ThemedText>
                      </View>
                      <View style={styles.rowActions}>
                        <Pressable style={styles.correctButton} onPress={() => startEditingMissed(song)} disabled={pending}>
                          <ThemedText type="smallBold" themeColor="background">
                            Correct Date
                          </ThemedText>
                        </Pressable>
                        <Pressable style={styles.saveButton} onPress={() => handleRestoreCard(song)} disabled={pending}>
                          <ThemedText type="smallBold" themeColor="background">
                            + Add to Board
                          </ThemedText>
                        </Pressable>
                      </View>
                    </View>
                  )
                )}
              </ThemedView>
            ) : null}

            <View style={styles.list}>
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
                        placeholderTextColor={theme.textSecondary}
                        style={[styles.input, { color: theme.text, borderColor: theme.backgroundSelected }]}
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
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    gap: Spacing.three,
    paddingBottom: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  list: {
    gap: Spacing.two,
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
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  editForm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    borderWidth: 1,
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
  addCardPanel: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  missedCardRow: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  tokensPanel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  tokenButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tokenButton: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    backgroundColor: '#3c87f7',
  },
});
