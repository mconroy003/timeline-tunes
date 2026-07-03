import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { drawSong, SONG_POOL } from '@/lib/fixtures';
import { correctSlotIndex, insertAtSlot, mergedTimeline, realInsertIndex } from '@/lib/timeline';
import type { GameState, Team } from '@/lib/types';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

// There's no backend yet (that's §9 step 3+), so this Context is the only
// source of truth. Persisting it to localStorage and listening for the
// `storage` event is what makes the GM tab and a player's join tab (same
// browser, separate tabs — the realistic way to try this out pre-Supabase)
// actually show the same room. Web-only; native has no equivalent stand-in.
const STORAGE_KEY = 'timeline-tunes:game-state';

function loadPersistedState(): GameState | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

const INITIAL_STATE: GameState = {
  roomCode: '',
  targetScore: 10,
  currentTeamId: '',
  phase: 'idle',
  currentSong: null,
  lastPlacementCorrect: null,
  lastTokenGuessCorrect: null,
  teams: [],
};

type GameStateActions = {
  startGame: (teamNames: string[], targetScore: number) => void;
  playSong: () => void;
  readyForGuess: () => void;
  placeCard: (slotIndex: number) => void;
  judgeTokenGuess: (correct: boolean) => void;
  continueToNextTeam: () => void;
};

const GameStateContext = createContext<{ state: GameState; actions: GameStateActions } | null>(null);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(() => loadPersistedState() ?? INITIAL_STATE);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        setState(JSON.parse(event.newValue) as GameState);
      } catch {
        // Ignore malformed writes from another tab.
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const startGame = useCallback((teamNames: string[], targetScore: number) => {
    const usedSeedIds: string[] = [];
    const teams: Team[] = teamNames.map((name, index) => {
      const seedCard = drawSong(usedSeedIds) ?? SONG_POOL[0];
      usedSeedIds.push(seedCard.id);
      return { id: `team-${index}`, name, seedCard, timeline: [], tokens: 0 };
    });
    setState({
      roomCode: generateRoomCode(),
      targetScore,
      currentTeamId: teams[0].id,
      phase: 'idle',
      currentSong: null,
      lastPlacementCorrect: null,
      lastTokenGuessCorrect: null,
      teams,
    });
  }, []);

  const playSong = useCallback(() => {
    setState((prev) => {
      const playedIds = prev.teams.flatMap((team) => [
        team.seedCard.id,
        ...team.timeline.map((entry) => entry.id),
      ]);
      const song = drawSong(playedIds);
      if (!song) return prev;
      return { ...prev, phase: 'playing_audio', currentSong: song, lastPlacementCorrect: null };
    });
  }, []);

  const readyForGuess = useCallback(() => {
    setState((prev) => (prev.phase === 'playing_audio' ? { ...prev, phase: 'awaiting_placement' } : prev));
  }, []);

  const placeCard = useCallback((slotIndex: number) => {
    setState((prev) => {
      if (prev.phase !== 'awaiting_placement' || !prev.currentSong) return prev;
      const song = prev.currentSong;
      const currentTeam = prev.teams.find((team) => team.id === prev.currentTeamId)!;
      const merged = mergedTimeline(currentTeam);
      const correct = correctSlotIndex(merged, song.releaseDate) === slotIndex;

      const teams = correct
        ? prev.teams.map((team) =>
            team.id === prev.currentTeamId
              ? { ...team, timeline: insertAtSlot(team.timeline, realInsertIndex(merged, slotIndex), song) }
              : team
          )
        : prev.teams;

      return { ...prev, teams, phase: 'awaiting_token_guess', lastPlacementCorrect: correct };
    });
  }, []);

  const judgeTokenGuess = useCallback((correct: boolean) => {
    setState((prev) => {
      if (prev.phase !== 'awaiting_token_guess') return prev;
      const teams = prev.teams.map((team) =>
        team.id === prev.currentTeamId && correct ? { ...team, tokens: team.tokens + 1 } : team
      );
      return { ...prev, teams, phase: 'resolved', lastTokenGuessCorrect: correct };
    });
  }, []);

  const continueToNextTeam = useCallback(() => {
    setState((prev) => {
      if (prev.phase !== 'resolved') return prev;
      const currentIndex = prev.teams.findIndex((t) => t.id === prev.currentTeamId);
      const nextTeam = prev.teams[(currentIndex + 1) % prev.teams.length];
      return {
        ...prev,
        phase: 'idle',
        currentSong: null,
        lastPlacementCorrect: null,
        lastTokenGuessCorrect: null,
        currentTeamId: nextTeam.id,
      };
    });
  }, []);

  const actions = useMemo(
    () => ({ startGame, playSong, readyForGuess, placeCard, judgeTokenGuess, continueToNextTeam }),
    [startGame, playSong, readyForGuess, placeCard, judgeTokenGuess, continueToNextTeam]
  );

  const value = useMemo(() => ({ state, actions }), [state, actions]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState() {
  const ctx = useContext(GameStateContext);
  if (!ctx) throw new Error('useGameState must be used within a GameStateProvider');
  return ctx;
}
