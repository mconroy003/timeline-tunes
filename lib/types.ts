export type RoundPhase = 'idle' | 'playing_audio' | 'awaiting_placement' | 'awaiting_token_guess' | 'resolved';

export type Song = {
  id: string;
  title: string;
  artist: string;
  releaseDate: string;
};

export type TimelineEntry = Song;

export type Team = {
  id: string;
  name: string;
  // Revealed at setup, anchors the timeline so the first real placement has
  // something to compare against — never counts toward `timeline.length`,
  // which is still the score (mirrors PLAN.md §4's array_length rule).
  seedCard: Song;
  timeline: TimelineEntry[];
  tokens: number;
};

export type GameState = {
  roomCode: string;
  targetScore: number;
  currentTeamId: string;
  phase: RoundPhase;
  // Set once a song is drawn (playing_audio onward), cleared back to null at idle.
  currentSong: Song | null;
  lastPlacementCorrect: boolean | null;
  lastTokenGuessCorrect: boolean | null;
  teams: Team[];
};
