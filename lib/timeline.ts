import type { TimelineEntry } from '@/lib/types';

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
