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

// Mirrors the `sessions` table (§4). `current_round` is left untyped here —
// its `{ song_id, preview_url, phase }` shape (and the identity-hiding that
// requires) gets wired up properly in build step 6.
export type SessionRow = {
  id: string;
  code: string;
  gm_user_id: string;
  status: SessionStatus;
  target_score: number;
  current_team_id: string | null;
  winner_team_id: string | null;
  current_round: unknown | null;
  created_at: string;
};

// Mirrors the `teams` table (§4).
export type TeamRow = {
  id: string;
  session_id: string;
  name: string;
  timeline: TimelineEntry[];
  tokens: number;
  turn_order: number;
};
