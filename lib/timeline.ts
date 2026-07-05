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
