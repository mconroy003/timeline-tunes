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

// `null` current_round means idle (no round in progress). `playing_audio` is
// gone — `playSong` now goes straight to `awaiting_placement` since the
// Spotlight Stage redesign lets a team place their card while the song is
// still playing rather than requiring a separate "ready for guess" step.
// There's no separate `reveal` phase either (removed after playtesting) —
// `placeCard` goes straight to `awaiting_token_guess`, and the result +
// identity + bonus judging all show in one merged overlay (ResultOverlay /
// PlayerResultOverlay) instead of two sequential screens with an extra tap
// between them.
export type RoundPhase = 'awaiting_placement' | 'awaiting_token_guess' | 'awaiting_steal' | 'resolved';

// `title`/`artist`/`release_date` stay absent through `awaiting_placement` —
// that's the actual hiding boundary (enforced by what we choose to put
// here, not by RLS, since this row broadcasts to every device via
// Realtime). `placeCard` (useGmActions.ts) adds them the moment a
// placement is judged (correct or not), since the outcome is already
// decided by then — the imported Team View design shows the answer to
// every player at that same moment, not just the GM. The two `*_correct`
// booleans were always safe to include even before this, since they carry
// no identity. When the active team misses the bonus guess and steal is
// offered, identity stays withheld one beat longer still — `judgeTokenGuess`
// routes to `awaiting_steal` instead of `resolved` in that case, and only
// `judgeSteal`/`skipSteal` attach identity once the round is actually done.
export type CurrentRound = {
  song_id: string;
  preview_url: string;
  phase: RoundPhase;
  placement_correct?: boolean;
  token_guess_correct?: boolean;
  // Set only when a steal succeeds — its absence at `resolved` means nobody
  // stole it, whether every attempt missed or the GM skipped straight past.
  steal_team_id?: string;
  title?: string;
  artist?: string;
  release_date?: string;
};

// Mirrors the `sessions` table (§4).
export type SessionRow = {
  id: string;
  code: string;
  gm_user_id: string;
  status: SessionStatus;
  target_score: number;
  round: number;
  current_team_id: string | null;
  winner_team_id: string | null;
  current_round: CurrentRound | null;
  // When on, the game screen hides song identity behind a Reveal tap for
  // every team's turn, not just the GM's own marked team — for GMs who
  // mirror their device to a shared display, so the currently-guessing team
  // can't just read the answer off the screen everyone's watching.
  screencast_mode: boolean;
  // Off by default — when on, a missed bonus guess offers the token to
  // other teams instead of just being lost (see CurrentRound.steal_team_id).
  steal_enabled: boolean;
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
  // Explicit, host-assigned at setup (Host Setup design's color-cycling
  // dot) — index into lib/teamColors.ts's PALETTE. No longer derived from
  // turn_order, so two teams can share a color if the host picks that.
  color_index: number;
};
