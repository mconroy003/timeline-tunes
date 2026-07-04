// Song identity fields (title/artist/releaseDate) are never fetched by
// player devices — RLS restricts `song_library` SELECT to GMs only (§4).
export type Song = {
  id: string;
  title: string;
  artist: string;
  releaseDate: string;
};

export type TimelineEntry = Song;

export type SessionStatus = 'lobby' | 'playing' | 'ended';

// `null` current_round means idle (no round in progress) — the other four
// phases from §5's state machine only exist while a round is live.
export type RoundPhase = 'playing_audio' | 'awaiting_placement' | 'awaiting_token_guess' | 'resolved';

// Deliberately only `song_id` + `preview_url` — never title/artist/date.
// This row is broadcast to every device via Realtime, so identity hiding is
// enforced by what we choose to put here, not by RLS (§4). The two
// `*_correct` booleans are safe to include, though: they carry no song
// identity, just a yes/no outcome, and are what lets player devices show a
// result banner for a round they can't otherwise see the details of.
export type CurrentRound = {
  song_id: string;
  preview_url: string;
  phase: RoundPhase;
  placement_correct?: boolean;
  token_guess_correct?: boolean;
};

// Mirrors the `sessions` table (§4).
export type SessionRow = {
  id: string;
  code: string;
  gm_user_id: string;
  status: SessionStatus;
  target_score: number;
  current_team_id: string | null;
  winner_team_id: string | null;
  current_round: CurrentRound | null;
  created_at: string;
};

// Mirrors the `teams` table (§4). `seed_card` anchors the timeline and is
// revealed to everyone (a denormalized copy, like placed timeline cards)
// but never counts toward score — `timeline.length` stays the pure score.
export type TeamRow = {
  id: string;
  session_id: string;
  name: string;
  timeline: TimelineEntry[];
  seed_card: Song | null;
  tokens: number;
  turn_order: number;
  // True for the one team (if any) the GM has designated as their own —
  // the game screen hides song identity from itself during this team's
  // turn so the GM doesn't see the answer before their own team guesses.
  is_gm_team: boolean;
};
