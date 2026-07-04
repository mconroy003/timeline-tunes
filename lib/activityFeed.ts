import type { RoundHistoryRow } from '@/hooks/useRoundHistory';

// `edit` events are GM housekeeping (manual score corrections) — not
// interesting to players and would look like unexplained score jumps, so
// the feed skips them entirely rather than describing them.
export function describeRoundEvent(row: RoundHistoryRow, teamName: string): string | null {
  switch (row.event_type) {
    case 'placement':
      return row.correct ? `✓ ${teamName} placed a card correctly` : `✕ ${teamName} placed a card incorrectly`;
    case 'token_guess':
      return row.correct ? `🎤 ${teamName} earned a bonus token` : `🎤 ${teamName} missed the bonus guess`;
    case 'trade':
      return `🔁 ${teamName} traded for a new song`;
    case 'edit':
      return null;
  }
}
