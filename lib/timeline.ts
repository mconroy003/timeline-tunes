import type { TeamRow, TimelineEntry } from '@/lib/types';

// Full insertion: the correct slot is wherever `releaseDate` falls among the
// already-sorted sequence, not just before/after a single reference card.
// Slot index N means "after sequence[N - 1] and before sequence[N]".
export function correctSlotIndex(sequence: TimelineEntry[], releaseDate: string): number {
  const index = sequence.findIndex((entry) => entry.releaseDate > releaseDate);
  return index === -1 ? sequence.length : index;
}

export function insertAtSlot<T>(sequence: T[], slot: number, entry: T): T[] {
  const next = [...sequence];
  next.splice(slot, 0, entry);
  return next;
}

export type DisplayEntry = TimelineEntry & { isSeed: boolean };

// The seed card anchors the timeline for display and for judging placement,
// but it's never part of the scored `timeline` array. This merges it into
// the already-sorted scored timeline at its correct chronological spot.
export function mergedTimeline(team: TeamRow): DisplayEntry[] {
  const scored: DisplayEntry[] = team.timeline.map((entry) => ({ ...entry, isSeed: false }));
  if (!team.seed_card) return scored;
  const seedSlot = correctSlotIndex(team.timeline, team.seed_card.releaseDate);
  return insertAtSlot(scored, seedSlot, { ...team.seed_card, isSeed: true });
}

// A slot index is chosen against the merged (seed + scored) sequence shown
// on screen — this maps it back to the insertion index within the real,
// scored `timeline` so the seed card is never actually stored there.
export function realInsertIndex(merged: DisplayEntry[], mergedSlot: number): number {
  return merged.slice(0, mergedSlot).filter((entry) => !entry.isSeed).length;
}

// Shared by useGmActions.continueToNextTeam (to actually advance the turn)
// and the "up next" preview shown on the turn indicator — both need the
// same "whoever comes after current in turn_order, wrapping around" logic.
export function nextTeamInOrder(teams: TeamRow[], currentTeamId: string | null): TeamRow | null {
  if (teams.length === 0) return null;
  const sorted = [...teams].sort((a, b) => a.turn_order - b.turn_order);
  const currentIndex = sorted.findIndex((team) => team.id === currentTeamId);
  if (currentIndex === -1) return sorted[0];
  return sorted[(currentIndex + 1) % sorted.length];
}

// "Answer back": hitting target_score doesn't end the game outright — every
// team gets to finish out the round first (see game.tsx's handleNextTeam,
// which only calls this at a round boundary). A sole team at/above
// target_score wins; a tie at/above it means nobody's broken away yet, so
// there's nothing to declare — the caller falls through to another round
// instead ("sudden death"), and this gets re-checked at its end too.
export function resolveRoundWinner(teams: TeamRow[], targetScore: number): TeamRow | null {
  if (teams.length === 0) return null;
  const maxScore = Math.max(...teams.map((team) => team.timeline.length));
  if (maxScore < targetScore) return null;
  const leaders = teams.filter((team) => team.timeline.length === maxScore);
  return leaders.length === 1 ? leaders[0] : null;
}

// True once two or more teams are tied at or above target_score — surfaced
// as a "sudden death" banner so it's clear why the game didn't already end.
export function isSuddenDeath(teams: TeamRow[], targetScore: number): boolean {
  if (teams.length === 0) return false;
  const maxScore = Math.max(...teams.map((team) => team.timeline.length));
  return maxScore >= targetScore && teams.filter((team) => team.timeline.length === maxScore).length > 1;
}
