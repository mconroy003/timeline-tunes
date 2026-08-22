import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateField } from '@/components/DateField';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { useGmActions } from '@/hooks/useGmActions';
import { useTeams } from '@/hooks/useTeams';
import { getErrorMessage } from '@/lib/errors';
import { fetchMissedCardsForTeam } from '@/lib/song-drawing';
import { getCardAccent, getTeamColor } from '@/lib/teamColors';
import { mergedTimeline } from '@/lib/timeline';
import type { Song } from '@/lib/types';

type EditTarget = { kind: 'seed' } | { kind: 'card'; entryId: string } | { kind: 'missed'; songId: string };

type CardRowProps = {
  badgeText: string;
  badgeColor: string;
  title: string;
  artist: string;
  releaseDate: string;
  editing: boolean;
  titleDraft: string;
  artistDraft: string;
  dateDraft: string;
  onChangeTitleDraft: (value: string) => void;
  onChangeArtistDraft: (value: string) => void;
  onChangeDateDraft: (value: string) => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onBumpYear?: (delta: number) => void;
  onRemove?: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  pending: boolean;
  // Same onLayout-position + onFocus-scrollTo fix as setup.tsx's team-name
  // list — a card's fields can otherwise end up hidden behind the keyboard
  // with nothing to bring them back into view.
  onRowLayout?: (y: number) => void;
  onFieldFocus?: () => void;
  // Quarantines the song library-wide until manually reviewed (via the
  // Supabase dashboard). Resolves to whether it actually succeeded, so
  // CardRow can show its own success/pending state — previously this was
  // fire-and-forget with no visible confirmation at all.
  onFlagForReview?: () => Promise<boolean>;
};

// Shared row layout for the seed card, scored timeline cards, and missed
// (restorable) cards — same visual shape as TimelineRail's card, just laid
// out vertically with inline edit fields instead of a fixed-width tile.
function CardRow({
  badgeText,
  badgeColor,
  title,
  artist,
  releaseDate,
  editing,
  titleDraft,
  artistDraft,
  dateDraft,
  onChangeTitleDraft,
  onChangeArtistDraft,
  onChangeDateDraft,
  onEdit,
  onSave,
  onCancel,
  onBumpYear,
  onRemove,
  primaryActionLabel,
  onPrimaryAction,
  pending,
  onRowLayout,
  onFieldFocus,
  onFlagForReview,
}: CardRowProps) {
  const [flagState, setFlagState] = useState<'idle' | 'pending' | 'done'>('idle');
  const handleFlagPress = async () => {
    if (!onFlagForReview || flagState === 'pending') return;
    setFlagState('pending');
    const success = await onFlagForReview();
    setFlagState(success ? 'done' : 'idle');
  };

  return (
    <View
      style={styles.cardRow}
      onLayout={onRowLayout ? (e) => onRowLayout(e.nativeEvent.layout.y) : undefined}
    >
      <View style={styles.cardRowTop}>
        <View style={[styles.yearBadge, { backgroundColor: badgeColor }]}>
          <Text style={styles.yearBadgeText}>{badgeText}</Text>
        </View>

        {editing ? (
          <View style={styles.cardFields}>
            <TextInput
              value={titleDraft}
              onChangeText={onChangeTitleDraft}
              onFocus={onFieldFocus}
              placeholder="Title"
              placeholderTextColor={SpotlightColors.mutedLight}
              style={styles.fieldInput}
            />
            <TextInput
              value={artistDraft}
              onChangeText={onChangeArtistDraft}
              onFocus={onFieldFocus}
              placeholder="Artist"
              placeholderTextColor={SpotlightColors.mutedLight}
              style={styles.fieldInput}
            />
          </View>
        ) : (
          <View style={styles.cardFields}>
            <Text style={styles.cardRowTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.cardRowArtist} numberOfLines={1}>
              {artist}
            </Text>
          </View>
        )}

        {onRemove ? (
          <Pressable style={styles.removeButton} onPress={onRemove} disabled={pending} hitSlop={8}>
            <Text style={styles.removeButtonText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {editing ? (
        <View style={styles.dateEditRow}>
          <Text style={styles.dateIcon}>📅</Text>
          <DateField value={dateDraft} onChange={onChangeDateDraft} />
        </View>
      ) : (
        <Text style={styles.dateLabel}>📅 {releaseDate}</Text>
      )}

      <View style={styles.cardRowActions}>
        {editing ? (
          <>
            <Pressable style={styles.saveButton} onPress={onSave} disabled={pending}>
              <Text style={styles.saveButtonText}>Save</Text>
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={onCancel} disabled={pending}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
            {onFlagForReview ? (
              flagState === 'done' ? (
                <Text style={styles.flagDoneText}>✅ Flagged for review</Text>
              ) : (
                <Pressable style={styles.flagButton} onPress={handleFlagPress} disabled={pending || flagState === 'pending'}>
                  {flagState === 'pending' ? (
                    <ActivityIndicator color={SpotlightColors.danger} size="small" />
                  ) : (
                    <Text style={styles.flagButtonText}>🚩 Flag for review</Text>
                  )}
                </Pressable>
              )
            ) : null}
          </>
        ) : (
          <>
            <Pressable style={styles.editButton} onPress={onEdit} disabled={pending}>
              <Text style={styles.editButtonText}>✎ Edit</Text>
            </Pressable>
            {primaryActionLabel && onPrimaryAction ? (
              <Pressable style={styles.primaryActionButton} onPress={onPrimaryAction} disabled={pending}>
                <Text style={styles.primaryActionButtonText}>{primaryActionLabel}</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

// Manual board correction tool (Board Editor design). Cards here are always
// backed by a real `song_library` row — `round_history.song_id` has a FK to
// that table, and the drawing pool / missed-cards list both key off real
// library ids — so unlike the imported mockup's blank "+ Add a card" row,
// adding a card back to a board means restoring one of this team's missed
// draws, not typing a song up from nothing.
export default function EditTeamScreen() {
  const { sessionId, teamId } = useLocalSearchParams<{ sessionId: string; teamId: string }>();
  const { teams, loading } = useTeams(sessionId ?? null);
  const { deleteCard, updateCard, updateSeedCard, addCard, adjustTokens, setSongReview } = useGmActions();

  const [activeTeamId, setActiveTeamId] = useState<string | null>(teamId ?? null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [artistDraft, setArtistDraft] = useState('');
  const [dateDraft, setDateDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [missedCards, setMissedCards] = useState<Song[]>([]);
  const scrollRef = useRef<ScrollView>(null);
  const rowY = useRef<Record<string, number>>({});
  const focusRow = (key: string) => {
    const y = rowY.current[key];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  };
  const [missedPanelOpen, setMissedPanelOpen] = useState(false);
  const [showDoneToast, setShowDoneToast] = useState(false);

  const team = teams.find((t) => t.id === activeTeamId) ?? teams.find((t) => t.id === teamId) ?? teams[0];
  const timelineKey = team?.timeline.map((entry) => entry.id).join(',') ?? '';

  useEffect(() => {
    if (!team) return;
    let cancelled = false;
    const currentIds = new Set(team.timeline.map((entry) => entry.id));
    // The seed card logs its own `round_history` row (event_type 'edit')
    // whenever its date/title/artist gets corrected — without excluding its
    // id here too, an edited seed would show up as its own "missed card",
    // and restoring it would insert a second copy of the same song, which
    // then collides with the seed's id as a React key in the merged list.
    if (team.seed_card) currentIds.add(team.seed_card.id);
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

  const closeEdit = () => {
    setEditTarget(null);
    setError(null);
  };

  const switchTeam = (id: string) => {
    setActiveTeamId(id);
    closeEdit();
    setMissedPanelOpen(false);
  };

  const openSeedEdit = () => {
    if (!team.seed_card) return;
    setEditTarget({ kind: 'seed' });
    setTitleDraft(team.seed_card.title);
    setArtistDraft(team.seed_card.artist);
    setDateDraft(team.seed_card.releaseDate.slice(0, 10));
    setError(null);
  };

  const openCardEdit = (entryId: string) => {
    const entry = team.timeline.find((e) => e.id === entryId);
    if (!entry) return;
    setEditTarget({ kind: 'card', entryId });
    setTitleDraft(entry.title);
    setArtistDraft(entry.artist);
    setDateDraft(entry.releaseDate.slice(0, 10));
    setError(null);
  };

  const openMissedEdit = (song: Song) => {
    setEditTarget({ kind: 'missed', songId: song.id });
    setTitleDraft(song.title);
    setArtistDraft(song.artist);
    setDateDraft(song.releaseDate.slice(0, 10));
    setError(null);
  };

  const handleSave = async () => {
    if (!editTarget || pending) return;
    if (!titleDraft.trim() || !artistDraft.trim()) {
      setError("Title and artist can't be empty.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (editTarget.kind === 'seed') {
        await updateSeedCard({ sessionId, team, title: titleDraft.trim(), artist: artistDraft.trim(), releaseDate: dateDraft });
      } else if (editTarget.kind === 'card') {
        const index = team.timeline.findIndex((e) => e.id === editTarget.entryId);
        if (index === -1) throw new Error('That card is gone — try again.');
        await updateCard({ sessionId, team, index, title: titleDraft.trim(), artist: artistDraft.trim(), releaseDate: dateDraft });
      } else {
        const song = missedCards.find((s) => s.id === editTarget.songId);
        if (!song) throw new Error('That card is gone — try again.');
        await addCard({ sessionId, team, song: { ...song, title: titleDraft.trim(), artist: artistDraft.trim(), releaseDate: dateDraft } });
      }
      setEditTarget(null);
    } catch (err) {
      console.error('[edit-team:save]', err);
      setError(getErrorMessage(err, 'Could not save — try again.'));
    } finally {
      setPending(false);
    }
  };

  const handleBumpYear = async (entryId: string, delta: number) => {
    if (pending) return;
    const entry = team.timeline.find((e) => e.id === entryId);
    if (!entry) return;
    const [y, m, d] = entry.releaseDate.slice(0, 10).split('-').map(Number);
    const newYear = Math.max(1, y + delta);
    // Clamp instead of just substituting the year — a Feb 29 date bumped
    // into a non-leap year would otherwise become a calendar date that
    // doesn't exist (e.g. 2001-02-29).
    const daysInNewMonth = new Date(newYear, m, 0).getDate();
    const newDay = Math.min(d, daysInNewMonth);
    const newReleaseDate = `${String(newYear).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(newDay).padStart(2, '0')}`;
    const index = team.timeline.findIndex((e) => e.id === entryId);
    if (index === -1) return;
    setPending(true);
    setError(null);
    try {
      await updateCard({ sessionId, team, index, releaseDate: newReleaseDate });
    } catch (err) {
      console.error('[edit-team:bump-year]', err);
      setError(getErrorMessage(err, 'Could not update — try again.'));
    } finally {
      setPending(false);
    }
  };

  const handleDelete = async (entryId: string) => {
    if (pending) return;
    const index = team.timeline.findIndex((e) => e.id === entryId);
    if (index === -1) return;
    setPending(true);
    setError(null);
    try {
      await deleteCard({ sessionId, team, index });
      if (editTarget?.kind === 'card' && editTarget.entryId === entryId) setEditTarget(null);
    } catch (err) {
      console.error('[edit-team:delete]', err);
      setError(getErrorMessage(err, 'Could not delete — try again.'));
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
      if (editTarget?.kind === 'missed' && editTarget.songId === song.id) setEditTarget(null);
    } catch (err) {
      console.error('[edit-team:restore-card]', err);
      setError(getErrorMessage(err, 'Could not add that card — try again.'));
    } finally {
      setPending(false);
    }
  };

  // Returns whether it actually succeeded so CardRow can show its own
  // pending/success state — this used to be fire-and-forget with no
  // visible confirmation at all once it resolved.
  const handleFlagForReview = async (songId: string): Promise<boolean> => {
    if (pending) return false;
    setError(null);
    try {
      await setSongReview({ songId, forReview: true });
      return true;
    } catch (err) {
      console.error('[edit-team:flag-for-review]', err);
      setError(getErrorMessage(err, 'Could not flag that song — try again.'));
      return false;
    }
  };

  const handleAdjustTokens = async (delta: number) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await adjustTokens({ sessionId, team, delta });
    } catch (err) {
      console.error('[edit-team:adjust-tokens]', err);
      setError(getErrorMessage(err, 'Could not update tokens — try again.'));
    } finally {
      setPending(false);
    }
  };

  const merged = mergedTimeline(team);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>‹ Back</Text>
          </Pressable>
          <View style={styles.titleRow}>
            <Text style={styles.title}>🛠️ Edit board</Text>
            <View style={styles.gmBadge}>
              <Text style={styles.gmBadgeText}>GM ONLY</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>Changes save instantly. Editing here won&apos;t affect whose turn it is.</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsRow} contentContainerStyle={styles.tabsContent}>
          {teams.map((t) => {
            const active = t.id === team.id;
            return (
              <Pressable key={t.id} onPress={() => switchTeam(t.id)} style={[styles.tab, active && styles.tabActive]}>
                <View style={[styles.tabDot, { backgroundColor: getTeamColor(t.color_index) }]} />
                <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                  {t.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}>
          <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.tokenCard}>
              <Text style={styles.tokenIcon}>🎟️</Text>
              <View style={styles.tokenInfo}>
                <Text style={styles.tokenLabel}>Tokens</Text>
                <Text style={styles.tokenSub}>{team.name}&apos;s balance</Text>
              </View>
              <View style={styles.tokenStepper}>
                <Pressable style={styles.stepperButton} onPress={() => handleAdjustTokens(-1)} disabled={pending || team.tokens === 0}>
                  <Text style={styles.stepperButtonText}>−</Text>
                </Pressable>
                <Text style={styles.tokenNumber}>{team.tokens}</Text>
                <Pressable style={styles.stepperButton} onPress={() => handleAdjustTokens(1)} disabled={pending}>
                  <Text style={styles.stepperButtonText}>+</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.sectionLabel}>
              TIMELINE · {team.timeline.length} card{team.timeline.length === 1 ? '' : 's'}
            </Text>

            {merged.map((entry, i) => {
              if (entry.isSeed) {
                const editing = editTarget?.kind === 'seed';
                return (
                  <CardRow
                    key={entry.id}
                    badgeText="START"
                    badgeColor={SpotlightColors.dark}
                    title={entry.title}
                    artist={entry.artist}
                    releaseDate={entry.releaseDate.slice(0, 10)}
                    editing={editing}
                    titleDraft={titleDraft}
                    artistDraft={artistDraft}
                    dateDraft={dateDraft}
                    onChangeTitleDraft={setTitleDraft}
                    onChangeArtistDraft={setArtistDraft}
                    onChangeDateDraft={setDateDraft}
                    onEdit={openSeedEdit}
                    onSave={handleSave}
                    onCancel={closeEdit}
                    pending={pending}
                    onRowLayout={(y) => { rowY.current[entry.id] = y; }}
                    onFieldFocus={() => focusRow(entry.id)}
                    onFlagForReview={() => handleFlagForReview(entry.id)}
                  />
                );
              }

              const editing = editTarget?.kind === 'card' && editTarget.entryId === entry.id;
              return (
                <CardRow
                  key={entry.id}
                  badgeText={entry.releaseDate.slice(0, 4)}
                  badgeColor={getCardAccent(i)}
                  title={entry.title}
                  artist={entry.artist}
                  releaseDate={entry.releaseDate.slice(0, 10)}
                  editing={editing}
                  titleDraft={titleDraft}
                  artistDraft={artistDraft}
                  dateDraft={dateDraft}
                  onChangeTitleDraft={setTitleDraft}
                  onChangeArtistDraft={setArtistDraft}
                  onChangeDateDraft={setDateDraft}
                  onEdit={() => openCardEdit(entry.id)}
                  onSave={handleSave}
                  onCancel={closeEdit}
                  onBumpYear={(delta) => handleBumpYear(entry.id, delta)}
                  onRemove={() => handleDelete(entry.id)}
                  pending={pending}
                  onRowLayout={(y) => { rowY.current[entry.id] = y; }}
                  onFieldFocus={() => focusRow(entry.id)}
                  onFlagForReview={() => handleFlagForReview(entry.id)}
                />
              );
            })}

            {team.timeline.length === 0 ? <Text style={styles.emptyText}>No placed cards yet for this team.</Text> : null}

            {!missedPanelOpen ? (
              <Pressable style={styles.addCardButton} onPress={() => setMissedPanelOpen(true)}>
                <Text style={styles.addCardButtonText}>+ See Missed Cards</Text>
              </Pressable>
            ) : (
              <View style={styles.missedPanel}>
                <View style={styles.missedPanelHeader}>
                  <Text style={styles.missedPanelTitle}>Missed cards — drawn this game but not on the board</Text>
                  <Pressable onPress={() => setMissedPanelOpen(false)} hitSlop={8}>
                    <Text style={styles.missedPanelClose}>✕</Text>
                  </Pressable>
                </View>
                {missedCards.length === 0 ? (
                  <Text style={styles.emptyText}>No missed cards yet — songs must be drawn during play before they can be restored.</Text>
                ) : (
                  missedCards.map((song) => (
                    <CardRow
                      key={song.id}
                      badgeText={song.releaseDate.slice(0, 4)}
                      badgeColor={SpotlightColors.muted}
                      title={song.title}
                      artist={song.artist}
                      releaseDate={song.releaseDate.slice(0, 10)}
                      editing={editTarget?.kind === 'missed' && editTarget.songId === song.id}
                      titleDraft={titleDraft}
                      artistDraft={artistDraft}
                      dateDraft={dateDraft}
                      onChangeTitleDraft={setTitleDraft}
                      onChangeArtistDraft={setArtistDraft}
                      onChangeDateDraft={setDateDraft}
                      onEdit={() => openMissedEdit(song)}
                      onSave={handleSave}
                      onCancel={closeEdit}
                      primaryActionLabel="+ Add to board"
                      onPrimaryAction={() => handleRestoreCard(song)}
                      pending={pending}
                      onRowLayout={(y) => { rowY.current[song.id] = y; }}
                      onFieldFocus={() => focusRow(song.id)}
                      onFlagForReview={() => handleFlagForReview(song.id)}
                    />
                  ))
                )}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        <View style={styles.footer}>
          <View style={styles.savedRow}>
            <View style={styles.savedDot} />
            <Text style={styles.savedText}>All changes saved</Text>
          </View>
          <Pressable style={styles.doneButton} onPress={() => setShowDoneToast(true)}>
            <Text style={styles.doneButtonText}>Done</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <Modal visible={showDoneToast} transparent animationType="fade">
        <View style={styles.toastBackdrop}>
          <View style={styles.toastCard}>
            <Text style={styles.toastEmoji}>✅</Text>
            <Text style={styles.toastTitle}>Board updated</Text>
            <Text style={styles.toastBody}>Your corrections are saved — every device will pick them up automatically.</Text>
            <Pressable
              style={styles.toastButton}
              onPress={() => {
                setShowDoneToast(false);
                router.back();
              }}
            >
              <Text style={styles.toastButtonText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 8,
    gap: 4,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 24,
    lineHeight: 32,
    color: SpotlightColors.dark,
  },
  gmBadge: {
    backgroundColor: SpotlightColors.dark,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  gmBadgeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: SpotlightColors.white,
  },
  subtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    lineHeight: 17,
    color: SpotlightColors.muted,
  },
  tabsRow: {
    flexGrow: 0,
    marginTop: 12,
  },
  tabsContent: {
    paddingHorizontal: 22,
    gap: 8,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  tabActive: {
    backgroundColor: SpotlightColors.white,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  tabDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tabText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    maxWidth: 110,
  },
  tabTextActive: {
    fontFamily: SpotlightFonts.displayExtraBold,
    color: SpotlightColors.dark,
  },
  scrollContent: {
    padding: 22,
    paddingTop: 14,
    // See setup.tsx's identical comment — headroom for the onFocus scrollTo
    // fix above to actually clear a focused field from behind the keyboard.
    paddingBottom: 260,
    gap: 10,
  },
  errorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.danger,
  },
  tokenCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: SpotlightColors.white,
    borderRadius: 18,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  tokenIcon: {
    fontSize: 26,
  },
  tokenInfo: {
    flex: 1,
    gap: 1,
  },
  tokenLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  tokenSub: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 11.5,
    color: SpotlightColors.muted,
  },
  tokenStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(42,32,24,0.07)',
  },
  stepperButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    lineHeight: 22,
    color: SpotlightColors.dark,
  },
  tokenNumber: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    lineHeight: 26,
    color: SpotlightColors.dark,
    minWidth: 24,
    textAlign: 'center',
  },
  sectionLabel: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
    marginTop: 6,
  },
  emptyText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: SpotlightColors.mutedLight,
  },
  cardRow: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    padding: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  cardRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  yearBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  yearBadgeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 13,
    lineHeight: 18,
    color: SpotlightColors.white,
    minWidth: 34,
    textAlign: 'center',
  },
  yearBumpText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    lineHeight: 19,
    color: SpotlightColors.white,
  },
  cardFields: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  cardRowTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14.5,
    lineHeight: 19,
    color: SpotlightColors.dark,
  },
  cardRowArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 17,
    color: SpotlightColors.muted,
  },
  fieldInput: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13.5,
    color: SpotlightColors.dark,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  removeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(240,86,58,0.1)',
  },
  removeButtonText: {
    fontSize: 13,
    color: SpotlightColors.danger,
  },
  dateLabel: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
  },
  dateEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateIcon: {
    fontSize: 13,
  },
  dateInput: {
    flex: 1,
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.dark,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  cardRowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  editButton: {
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(42,32,24,0.06)',
  },
  editButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  primaryActionButton: {
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: SpotlightColors.success,
  },
  primaryActionButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.white,
  },
  saveButton: {
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 14,
    backgroundColor: SpotlightColors.success,
  },
  saveButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.white,
  },
  cancelButton: {
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  cancelButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.muted,
  },
  flagButton: {
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(240,86,58,0.1)',
  },
  flagButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.danger,
  },
  flagDoneText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.success,
    alignSelf: 'center',
  },
  addCardButton: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(42,32,24,0.18)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addCardButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.muted,
  },
  missedPanel: {
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  missedPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  missedPanelTitle: {
    flex: 1,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    lineHeight: 16,
    color: SpotlightColors.dark,
    paddingRight: 8,
  },
  missedPanelClose: {
    fontSize: 14,
    color: SpotlightColors.muted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  savedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: SpotlightColors.success,
  },
  savedText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
  },
  doneButton: {
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 26,
    backgroundColor: SpotlightColors.dark,
  },
  doneButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
  toastBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(42,32,24,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  toastCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: SpotlightColors.cardBackground,
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  toastEmoji: {
    fontSize: 36,
  },
  toastTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    lineHeight: 27,
    color: SpotlightColors.dark,
  },
  toastBody: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    lineHeight: 19,
    color: SpotlightColors.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
  toastButton: {
    width: '100%',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: SpotlightColors.dark,
  },
  toastButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
});
