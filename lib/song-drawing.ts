import { supabase } from '@/lib/supabase';
import type { Song } from '@/lib/types';

const RECENCY_WINDOW_DAYS = 30;

// Fisher-Yates — PLAN.md §6 explicitly calls out `array.sort(() => Math.random() - 0.5)`
// as a known-biased shuffle to avoid.
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

type LibraryRow = { id: string; title: string; artist: string; release_date: string; preview_url: string };

function toSong(row: LibraryRow): Song & { previewUrl: string } {
  return { id: row.id, title: row.title, artist: row.artist, releaseDate: row.release_date, previewUrl: row.preview_url };
}

async function getUsedThisSessionSongIds(sessionId: string): Promise<Set<string>> {
  const [{ data: placements }, { data: teams }] = await Promise.all([
    supabase.from('round_history').select('song_id').eq('session_id', sessionId).eq('event_type', 'placement'),
    supabase.from('teams').select('seed_card').eq('session_id', sessionId),
  ]);

  const ids = new Set<string>();
  for (const row of placements ?? []) {
    if (row.song_id) ids.add(row.song_id);
  }
  for (const team of teams ?? []) {
    const seedCard = team.seed_card as Song | null;
    if (seedCard) ids.add(seedCard.id);
  }
  return ids;
}

async function getRecentlyPlayedSongIds(gmUserId: string): Promise<Set<string>> {
  const cutoff = new Date(Date.now() - RECENCY_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from('gm_song_plays')
    .select('song_id')
    .eq('gm_user_id', gmUserId)
    .gte('last_played_at', cutoff);
  return new Set((data ?? []).map((row) => row.song_id));
}

// §6's two-layer draw: hard-exclude anything already used this session, then
// soft-exclude anything this GM played in the last 30 days — but drop that
// soft exclusion (self-clearing) rather than block play if it would leave
// nothing to draw from.
export async function drawSong(sessionId: string, gmUserId: string): Promise<(Song & { previewUrl: string }) | null> {
  const { data: library } = await supabase
    .from('song_library')
    .select('id, title, artist, release_date, preview_url');
  if (!library || library.length === 0) return null;

  const usedThisSession = await getUsedThisSessionSongIds(sessionId);
  const eligibleIgnoringRecency = library.filter((song) => !usedThisSession.has(song.id));
  if (eligibleIgnoringRecency.length === 0) return null;

  const recentlyPlayed = await getRecentlyPlayedSongIds(gmUserId);
  const eligibleRespectingRecency = eligibleIgnoringRecency.filter((song) => !recentlyPlayed.has(song.id));

  const pool = eligibleRespectingRecency.length > 0 ? eligibleRespectingRecency : eligibleIgnoringRecency;
  return toSong(shuffle(pool)[0]);
}

export async function recordSongPlay(gmUserId: string, songId: string): Promise<void> {
  const { data: existing } = await supabase
    .from('gm_song_plays')
    .select('id, times_played')
    .eq('gm_user_id', gmUserId)
    .eq('song_id', songId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from('gm_song_plays')
      .update({ times_played: existing.times_played + 1, last_played_at: new Date().toISOString() })
      .eq('id', existing.id);
  } else {
    await supabase
      .from('gm_song_plays')
      .insert({ gm_user_id: gmUserId, song_id: songId, times_played: 1, last_played_at: new Date().toISOString() });
  }
}

// Resolves an opaque `current_round.song_id` back to its full record — only
// the GM's device ever calls this (RLS blocks non-GMs from `song_library`).
export async function fetchSongById(songId: string): Promise<Song | null> {
  const { data } = await supabase
    .from('song_library')
    .select('id, title, artist, release_date')
    .eq('id', songId)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id, title: data.title, artist: data.artist, releaseDate: data.release_date };
}
