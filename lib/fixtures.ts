import type { Song } from '@/lib/types';

// Hand-picked, hand-verified dates — placeholder pool for the static-UI build
// step. Real sourcing (data/song-library.json) gets wired up once Supabase
// is in the picture (§9 step 3+).
export const SONG_POOL: Song[] = [
  { id: 'song-1', title: 'Heartbreak Hotel', artist: 'Elvis Presley', releaseDate: '1956-01-27' },
  { id: 'song-2', title: 'I Want to Hold Your Hand', artist: 'The Beatles', releaseDate: '1963-11-29' },
  { id: 'song-3', title: 'Respect', artist: 'Aretha Franklin', releaseDate: '1967-04-29' },
  { id: 'song-4', title: 'Bridge Over Troubled Water', artist: 'Simon & Garfunkel', releaseDate: '1970-01-26' },
  { id: 'song-5', title: 'Stayin’ Alive', artist: 'Bee Gees', releaseDate: '1977-12-13' },
  { id: 'song-6', title: 'Billie Jean', artist: 'Michael Jackson', releaseDate: '1983-01-02' },
  { id: 'song-7', title: 'Like a Prayer', artist: 'Madonna', releaseDate: '1989-03-03' },
  { id: 'song-8', title: 'Smells Like Teen Spirit', artist: 'Nirvana', releaseDate: '1991-09-10' },
  { id: 'song-9', title: '…Baby One More Time', artist: 'Britney Spears', releaseDate: '1998-10-23' },
  { id: 'song-10', title: 'Crazy in Love', artist: 'Beyoncé', releaseDate: '2003-05-18' },
  { id: 'song-11', title: 'Rolling in the Deep', artist: 'Adele', releaseDate: '2010-11-29' },
  { id: 'song-12', title: 'Uptown Funk', artist: 'Mark Ronson', releaseDate: '2014-11-10' },
  { id: 'song-13', title: 'Blinding Lights', artist: 'The Weeknd', releaseDate: '2019-11-29' },
  { id: 'song-14', title: 'As It Was', artist: 'Harry Styles', releaseDate: '2022-03-31' },
];

export function drawSong(excludeIds: string[]): Song | null {
  const pool = SONG_POOL.filter((song) => !excludeIds.includes(song.id));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}
