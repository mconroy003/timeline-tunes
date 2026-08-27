import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ConfettiBurst } from '@/components/ConfettiBurst';
import { DateField } from '@/components/DateField';
import { NowPlayingCard } from '@/components/NowPlayingCard';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { formatMonthDay } from '@/lib/dateFormat';
import { getErrorMessage } from '@/lib/errors';
import type { DisplayEntry } from '@/lib/timeline';
import type { Song } from '@/lib/types';

// The two board cards (already public — placed cards are visible to every
// player at all times) the team's chosen slot fell between, captured at
// lock-in so the GM/team can be reminded what range was actually guessed.
export type GuessNeighbors = { before: DisplayEntry | null; after: DisplayEntry | null };

function formatGuessRange(neighbors: GuessNeighbors): string {
  const label = (entry: DisplayEntry) => `${entry.title} (${entry.releaseDate.slice(0, 4)})`;
  if (neighbors.before && neighbors.after) return `between ${label(neighbors.before)} and ${label(neighbors.after)}`;
  if (neighbors.after) return `before ${label(neighbors.after)}`;
  if (neighbors.before) return `after ${label(neighbors.before)}`;
  return '';
}

type Props = {
  visible: boolean;
  correct: boolean;
  // True for the GM's own marked team, or every team when screencast mode
  // is on — hidden until the GM taps Reveal. Otherwise identity shows
  // immediately, no gate.
  identityHidden: boolean;
  revealed: boolean;
  onReveal: () => void;
  teamName: string;
  teamColor: string;
  song: Song | null;
  outcome: boolean | null;
  onJudge: (correct: boolean) => void;
  onNext: () => void;
  // Steal offer — shown after `outcome` is false (the active team missed
  // the bonus guess) when the GM has steal enabled and there's someone left
  // to offer it to. `stealPhase` is true for the whole offer, regardless of
  // whether a team is currently selected; `activeStealTeam` is set only
  // once the GM taps a candidate to judge their attempt.
  stealPhase?: boolean;
  stealCandidates?: { id: string; name: string; color: string }[];
  activeStealTeam?: { id: string; name: string; color: string } | null;
  onSelectStealTeam?: (teamId: string) => void;
  onJudgeSteal?: (correct: boolean) => void;
  onSkipSteal?: () => void;
  disabled?: boolean;
  // Lets the team replay the sample while calling out the bonus title/artist
  // guess — placeCard() already paused it on lock-in, so without this it's
  // gone for good the moment this overlay appears.
  audioIsPlaying: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  onAudioTogglePlay: () => void;
  onAudioRestart: () => void;
  // Snapshot of what the team guessed, taken at lock-in — null once there's
  // nothing to show (e.g. this device loaded mid-round with no local
  // lock-in to capture it from).
  guessNeighbors?: GuessNeighbors | null;
  // Corrects a bad song_library entry right from this screen and re-judges
  // the already-locked-in slot against the fix — both optional so callers
  // that don't wire the flow up just don't get the edit affordance.
  onSaveEdit?: (draft: { title: string; artist: string; releaseDate: string }) => Promise<void>;
  onFlagForReview?: () => Promise<void>;
};

// Merges what used to be two sequential screens (a placement-result Reveal,
// then a separate "guess the bonus?" choice leading to a third judging
// screen) into one continuous overlay — placement result, identity, and the
// bonus judging question all in the same view. Removes a whole extra tap
// per round: there's no "Guess bonus" button to press before the judging
// question shows up, and no separate "Skip" — declining the bonus is just
// tapping "Missed it" directly, which was already functionally identical.
export function ResultOverlay({
  visible,
  correct,
  identityHidden,
  revealed,
  onReveal,
  teamName,
  teamColor,
  song,
  outcome,
  onJudge,
  onNext,
  stealPhase,
  stealCandidates,
  activeStealTeam,
  onSelectStealTeam,
  onJudgeSteal,
  onSkipSteal,
  disabled,
  audioIsPlaying,
  audioCurrentTime,
  audioDuration,
  onAudioTogglePlay,
  onAudioRestart,
  guessNeighbors,
  onSaveEdit,
  onFlagForReview,
}: Props) {
  const floodColor = correct ? SpotlightColors.success : SpotlightColors.danger;
  const floodScale = useSharedValue(0);
  const showIdentity = !identityHidden || revealed;

  const [editingSong, setEditingSong] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [artistDraft, setArtistDraft] = useState('');
  const [dateDraft, setDateDraft] = useState('');
  const [editPending, setEditPending] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  // Separate from `editPending` — sharing one flag meant tapping "Flag for
  // review" made the Save button show its spinner instead of the button
  // actually tapped, and success gave no visible confirmation at all
  // (the form just silently closed).
  const [flagState, setFlagState] = useState<'idle' | 'pending' | 'done'>('idle');
  const [lastSeenSongId, setLastSeenSongId] = useState(song?.id);

  // A new round means a new song — drop any stale edit state left over from
  // the previous one rather than carrying it forward. Adjusting state
  // during render (React's recommended pattern) instead of a setState-in-
  // effect, which would cost an extra render pass for the same result.
  if (song?.id !== lastSeenSongId) {
    setLastSeenSongId(song?.id);
    setEditingSong(false);
    setEditError(null);
    setFlagState('idle');
  }

  const openEdit = () => {
    if (!song) return;
    setTitleDraft(song.title);
    setArtistDraft(song.artist);
    setDateDraft(song.releaseDate.slice(0, 10));
    setEditError(null);
    setEditingSong(true);
  };

  const handleSaveEdit = async () => {
    if (!onSaveEdit || editPending) return;
    if (!titleDraft.trim() || !artistDraft.trim()) {
      setEditError("Title and artist can't be empty.");
      return;
    }
    setEditPending(true);
    setEditError(null);
    try {
      await onSaveEdit({ title: titleDraft.trim(), artist: artistDraft.trim(), releaseDate: dateDraft });
      setEditingSong(false);
    } catch (err) {
      console.error('[result-overlay:save-edit]', err);
      setEditError(getErrorMessage(err, 'Could not save — try again.'));
    } finally {
      setEditPending(false);
    }
  };

  const handleFlag = async () => {
    if (!onFlagForReview || flagState === 'pending') return;
    setFlagState('pending');
    setEditError(null);
    try {
      await onFlagForReview();
      setFlagState('done');
    } catch (err) {
      console.error('[result-overlay:flag]', err);
      setEditError(getErrorMessage(err, 'Could not flag that song — try again.'));
      setFlagState('idle');
    }
  };
  // `disabled` is shared across both judging buttons (it's just the outer
  // screen's pending flag), so without tracking which one was actually
  // tapped, hitting "No" made "Yes" show a spinner too. No reset needed for
  // a later round: the spinner only ever renders while `disabled` is also
  // true, and a fresh `handleJudge` call always sets this immediately
  // before `disabled` flips true again.
  const [judgingChoice, setJudgingChoice] = useState<boolean | null>(null);
  const handleJudge = (value: boolean) => {
    setJudgingChoice(value);
    onJudge(value);
  };
  // Same per-button spinner pattern as judgingChoice above, kept separate
  // since it tracks a different judging step (a steal attempt, not the
  // active team's own bonus guess).
  const [stealJudgingChoice, setStealJudgingChoice] = useState<boolean | null>(null);
  const handleJudgeSteal = (value: boolean) => {
    setStealJudgingChoice(value);
    onJudgeSteal?.(value);
  };
  // The "before" moment this refers to differs by flow: when identity is
  // gated behind Reveal, it's unambiguous (before that tap). When identity
  // shows immediately alongside this same screen, the only real boundary is
  // locking in the placement itself — the team has to call it out in that
  // same breath, before the GM's screen shows the answer.
  const judgeHintText = identityHidden
    ? `Before you tapped Reveal, did ${teamName} call out the song title and artist out loud? Tap what actually happened — a correct guess earns them a token.`
    : `The instant ${teamName} locked in their placement — before this screen showed the answer — did they call out the song title and artist out loud? Tap what actually happened.`;

  useEffect(() => {
    if (visible) {
      floodScale.value = 0;
      floodScale.value = withTiming(1, { duration: 550 });
    }
  }, [visible, floodScale]);

  const floodStyle = useAnimatedStyle(() => ({
    transform: [{ scale: floodScale.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.container}>
        <Animated.View style={[styles.flood, { backgroundColor: floodColor }, floodStyle]} />
        {visible ? <ConfettiBurst /> : null}

        <View style={styles.content}>
          <Text style={styles.emoji}>{correct ? '🎉' : '🙈'}</Text>
          <Text style={styles.resultTitle}>{correct ? 'Nailed it!' : 'Not quite'}</Text>

          {song ? (
            <View style={styles.playerWrap}>
              <NowPlayingCard
                isPlaying={audioIsPlaying}
                currentTime={audioCurrentTime}
                duration={audioDuration}
                onTogglePlay={onAudioTogglePlay}
                onRestart={onAudioRestart}
              />
            </View>
          ) : null}

          {!showIdentity ? (
            <>
              <View style={styles.identityCard}>
                <Text style={styles.hiddenText}>🔒 Hidden until reveal</Text>
              </View>
              <Text style={styles.hiddenHint}>
                🎤 Give {teamName} a chance to call out the song title and artist out loud before you tap below — it
                earns them a bonus token if they&apos;re right.
              </Text>
              <Pressable style={[styles.revealButton, { backgroundColor: teamColor }]} onPress={onReveal} disabled={disabled}>
                <Text style={styles.revealButtonText}>Reveal the answer</Text>
              </Pressable>
            </>
          ) : (
            <>
              {song && editingSong ? (
                <View style={styles.identityCard}>
                  <TextInput
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    placeholder="Title"
                    placeholderTextColor={SpotlightColors.mutedLight}
                    style={styles.editInput}
                  />
                  <TextInput
                    value={artistDraft}
                    onChangeText={setArtistDraft}
                    placeholder="Artist"
                    placeholderTextColor={SpotlightColors.mutedLight}
                    style={styles.editInput}
                  />
                  <DateField value={dateDraft} onChange={setDateDraft} />
                  {editError ? <Text style={styles.editErrorText}>{editError}</Text> : null}
                  <View style={styles.editActionsRow}>
                    <Pressable style={styles.editSaveButton} onPress={handleSaveEdit} disabled={editPending || flagState === 'pending'}>
                      {editPending ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.editSaveButtonText}>Save &amp; recheck</Text>}
                    </Pressable>
                    <Pressable style={styles.editCancelButton} onPress={() => setEditingSong(false)} disabled={editPending || flagState === 'pending'}>
                      <Text style={styles.editCancelButtonText}>Cancel</Text>
                    </Pressable>
                  </View>
                  {onFlagForReview ? (
                    flagState === 'done' ? (
                      <Text style={styles.flagDoneText}>✅ Flagged — won&apos;t be drawn again until reviewed</Text>
                    ) : (
                      <Pressable style={styles.flagButton} onPress={handleFlag} disabled={editPending || flagState === 'pending'}>
                        {flagState === 'pending' ? (
                          <ActivityIndicator color={SpotlightColors.danger} size="small" />
                        ) : (
                          <Text style={styles.flagButtonText}>🚩 Flag for review</Text>
                        )}
                      </Pressable>
                    )
                  ) : null}
                </View>
              ) : song ? (
                <View style={styles.identityCard}>
                  {onSaveEdit ? (
                    <Pressable style={styles.editIconButton} onPress={openEdit} hitSlop={8}>
                      <Text style={styles.editIconText}>✎</Text>
                    </Pressable>
                  ) : null}
                  <Text style={styles.year}>{song.releaseDate.slice(0, 4)}</Text>
                  <Text style={styles.monthDay}>{formatMonthDay(song.releaseDate)}</Text>
                  <Text style={styles.songTitle}>{song.title}</Text>
                  <Text style={styles.songArtist}>{song.artist}</Text>
                </View>
              ) : null}

              <Text style={styles.subtext}>
                {correct ? `Added to ${teamName}'s timeline ✓` : `No card this round for ${teamName}`}
              </Text>

              {guessNeighbors ? (
                <Text style={styles.guessRangeText}>🎯 {teamName} guessed {formatGuessRange(guessNeighbors)}</Text>
              ) : null}

              <View style={styles.divider} />

              {outcome === null ? (
                <>
                  {/* Deliberately doesn't say "Nailed it" here — that phrase
                      is already the placement-result headline above, and
                      reusing it on this button read as re-confirming the
                      placement rather than answering the separate bonus
                      question, leading GMs to tap it reflexively. */}
                  <Text style={styles.judgeQuestion}>🎤 Bonus: Did they get the title &amp; artist right?</Text>
                  <Text style={styles.judgeHint}>{judgeHintText}</Text>
                  <View style={styles.judgeRow}>
                    <Pressable style={styles.gotButton} onPress={() => handleJudge(true)} disabled={disabled}>
                      {disabled && judgingChoice === true ? (
                        <ActivityIndicator color={SpotlightColors.white} />
                      ) : (
                        <Text style={styles.gotButtonText}>Yes +🎟️</Text>
                      )}
                    </Pressable>
                    <Pressable style={styles.missedButton} onPress={() => handleJudge(false)} disabled={disabled}>
                      {disabled && judgingChoice === false ? (
                        <ActivityIndicator color={SpotlightColors.white} />
                      ) : (
                        <Text style={styles.missedButtonText}>No</Text>
                      )}
                    </Pressable>
                  </View>
                </>
              ) : stealPhase ? (
                activeStealTeam ? (
                  <>
                    <Text style={styles.judgeQuestion}>🥷 Did {activeStealTeam.name} steal it?</Text>
                    <Text style={styles.judgeHint}>Tap what actually happened — a correct guess earns them the token instead.</Text>
                    <View style={styles.judgeRow}>
                      <Pressable style={styles.gotButton} onPress={() => handleJudgeSteal(true)} disabled={disabled}>
                        {disabled && stealJudgingChoice === true ? (
                          <ActivityIndicator color={SpotlightColors.white} />
                        ) : (
                          <Text style={styles.gotButtonText}>Yes +🎟️</Text>
                        )}
                      </Pressable>
                      <Pressable style={styles.missedButton} onPress={() => handleJudgeSteal(false)} disabled={disabled}>
                        {disabled && stealJudgingChoice === false ? (
                          <ActivityIndicator color={SpotlightColors.white} />
                        ) : (
                          <Text style={styles.missedButtonText}>No</Text>
                        )}
                      </Pressable>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.judgeQuestion}>🥷 Anyone stealing it?</Text>
                    <Text style={styles.judgeHint}>{teamName} missed it — tap a team to let them try, or move on.</Text>
                    <View style={styles.stealChipRow}>
                      {(stealCandidates ?? []).map((team) => (
                        <Pressable
                          key={team.id}
                          style={[styles.stealChip, { borderColor: team.color }]}
                          onPress={() => onSelectStealTeam?.(team.id)}
                          disabled={disabled}
                        >
                          <View style={[styles.stealChipDot, { backgroundColor: team.color }]} />
                          <Text style={styles.stealChipText}>{team.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Pressable style={styles.missedButton} onPress={onSkipSteal} disabled={disabled}>
                      <Text style={styles.missedButtonText}>No one got it</Text>
                    </Pressable>
                  </>
                )
              ) : (
                <View style={styles.doneBlock}>
                  {/* activeStealTeam survives past stealPhase going false once a
                      steal actually succeeds (game.tsx only clears it on a miss),
                      so its presence here is exactly "someone stole it." */}
                  <Text style={[styles.outcomeText, { color: activeStealTeam?.color ?? teamColor }]}>
                    {activeStealTeam ? `🥷 ${activeStealTeam.name} stole the token!` : outcome ? '🎟️ Token earned!' : 'No token this time'}
                  </Text>
                  <Pressable style={styles.nextButton} onPress={onNext} disabled={disabled}>
                    {disabled ? <ActivityIndicator color={SpotlightColors.white} /> : <Text style={styles.nextButtonText}>Next team ▶</Text>}
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 30,
    backgroundColor: SpotlightColors.cardBackground,
    overflow: 'hidden',
  },
  flood: {
    position: 'absolute',
    top: '55%',
    left: '50%',
    width: 2200,
    height: 2200,
    marginLeft: -1100,
    marginTop: -1100,
    borderRadius: 1100,
  },
  content: {
    alignItems: 'center',
    gap: 14,
    width: '100%',
    maxWidth: 340,
  },
  emoji: {
    fontSize: 62,
  },
  resultTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 30,
    lineHeight: 40,
    color: SpotlightColors.white,
  },
  playerWrap: {
    width: '100%',
  },
  identityCard: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    minWidth: 220,
    position: 'relative',
  },
  editIconButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(42,32,24,0.06)',
  },
  editIconText: {
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  year: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 36,
    lineHeight: 48,
    color: SpotlightColors.dark,
  },
  monthDay: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    marginTop: -6,
  },
  guessRangeText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  editInput: {
    width: '100%',
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 14,
    color: SpotlightColors.dark,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  editErrorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.danger,
    marginTop: 4,
  },
  editActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  editSaveButton: {
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
    backgroundColor: SpotlightColors.success,
  },
  editSaveButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.white,
  },
  editCancelButton: {
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(42,32,24,0.06)',
  },
  editCancelButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  flagButton: {
    marginTop: 8,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(240,86,58,0.1)',
  },
  flagDoneText: {
    marginTop: 8,
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.success,
    textAlign: 'center',
  },
  flagButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.danger,
  },
  songTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 22,
    color: SpotlightColors.dark,
    marginTop: 6,
    textAlign: 'center',
  },
  songArtist: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    textAlign: 'center',
  },
  hiddenText: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  hiddenHint: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  subtext: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'center',
  },
  revealButton: {
    borderRadius: 15,
    paddingVertical: 15,
    paddingHorizontal: 26,
  },
  revealButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.white,
  },
  divider: {
    height: 1,
    width: '80%',
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginVertical: 2,
  },
  judgeQuestion: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    lineHeight: 21,
    color: SpotlightColors.white,
    textAlign: 'center',
  },
  judgeHint: {
    fontFamily: SpotlightFonts.bodySemiBold,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginTop: -6,
  },
  judgeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gotButton: {
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: SpotlightColors.dark,
  },
  gotButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
  missedButton: {
    borderRadius: 15,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderColor: SpotlightColors.white,
  },
  missedButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.white,
  },
  stealChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  stealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 15,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: SpotlightColors.white,
    borderWidth: 2,
  },
  stealChipDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  stealChipText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.dark,
  },
  doneBlock: {
    alignItems: 'center',
    gap: 14,
  },
  outcomeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 20,
    // This pill clips overflow, so a too-tight lineHeight for this font
    // would cut the top of the text off entirely rather than just look
    // cramped — generous on purpose.
    lineHeight: 27,
    backgroundColor: SpotlightColors.white,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
  },
  nextButton: {
    borderRadius: 15,
    paddingVertical: 15,
    paddingHorizontal: 30,
    backgroundColor: SpotlightColors.dark,
  },
  nextButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.white,
  },
});
