// Re-verifies every song already in data/song-library.json against iTunes,
// since some release dates turned out to be wrong (bad iTunes matches during
// the original sourcing run — see build-library.ts's fuzzy matching). This
// only re-checks existing entries; it doesn't add new candidates.
//
// Usage: npx tsx scripts/song-library/audit-dates.ts
// Output: data/date-corrections.json — a report of every title/artist whose
// stored release_date didn't match what iTunes returns now. Review it, then
// apply the corrections to the live `song_library` table separately (the app
// itself never writes there — see docs/PLAN.md §4).

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { lookupSong } from './lookup-itunes';
import type { LibrarySong } from './types';

const LIBRARY_PATH = path.join(process.cwd(), 'data', 'song-library.json');
const REPORT_PATH = path.join(process.cwd(), 'data', 'date-corrections.json');

const REQUEST_DELAY_MS = 500;
const THROTTLE_STREAK_THRESHOLD = 3;
const THROTTLE_COOLDOWN_BASE_MS = 30_000;
const THROTTLE_COOLDOWN_MAX_MS = 5 * 60_000;
const RECOVERY_STREAK_TO_RESET_BACKOFF = 20;
const CHECKPOINT_EVERY = 20;

type Correction = {
  title: string;
  artist: string;
  oldReleaseDate: string;
  newReleaseDate: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const library = JSON.parse(await readFile(LIBRARY_PATH, 'utf-8')) as LibrarySong[];
  console.log(`Auditing ${library.length} songs against iTunes...`);

  const corrections: Correction[] = [];
  let checked = 0;
  let noMatch = 0;
  let retryQueue: LibrarySong[] = [];
  const throttleState = { consecutiveEmpty: 0, consecutiveOk: 0, cooldownMs: THROTTLE_COOLDOWN_BASE_MS };

  async function auditPass(songs: LibrarySong[]): Promise<LibrarySong[]> {
    const nextRetryQueue: LibrarySong[] = [];
    for (let i = 0; i < songs.length; i++) {
      const song = songs[i];
      const outcome = await lookupSong({ title: song.title, artist: song.artist, chartYear: 0 });

      if (outcome.status === 'matched') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        if (throttleState.consecutiveOk >= RECOVERY_STREAK_TO_RESET_BACKOFF) {
          throttleState.cooldownMs = THROTTLE_COOLDOWN_BASE_MS;
        }
        if (outcome.song.releaseDate !== song.releaseDate) {
          corrections.push({
            title: song.title,
            artist: song.artist,
            oldReleaseDate: song.releaseDate,
            newReleaseDate: outcome.song.releaseDate,
          });
        }
        checked++;
      } else if (outcome.status === 'no-match') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        noMatch++;
        checked++;
      } else {
        nextRetryQueue.push(song);
        throttleState.consecutiveOk = 0;
        throttleState.consecutiveEmpty++;
        if (throttleState.consecutiveEmpty >= THROTTLE_STREAK_THRESHOLD) {
          console.log(`  possible iTunes rate limiting — cooling down ${throttleState.cooldownMs / 1000}s...`);
          await sleep(throttleState.cooldownMs);
          throttleState.consecutiveEmpty = 0;
          throttleState.cooldownMs = Math.min(throttleState.cooldownMs * 2, THROTTLE_COOLDOWN_MAX_MS);
        }
      }

      if ((i + 1) % CHECKPOINT_EVERY === 0 || i + 1 === songs.length) {
        await writeFile(REPORT_PATH, JSON.stringify(corrections, null, 2));
        console.log(
          `  ...${checked}/${library.length} checked (${corrections.length} corrections found, ${noMatch} no-match, ` +
            `${nextRetryQueue.length} queued for retry) [checkpoint saved]`
        );
      }
      await sleep(REQUEST_DELAY_MS);
    }
    return nextRetryQueue;
  }

  console.log('\nPass 1:');
  retryQueue = await auditPass(library);

  if (retryQueue.length > 0) {
    console.log(`\nPass 2 — retrying ${retryQueue.length} likely-throttled songs:`);
    throttleState.consecutiveEmpty = 0;
    throttleState.consecutiveOk = 0;
    retryQueue = await auditPass(retryQueue);
  }

  await writeFile(REPORT_PATH, JSON.stringify(corrections, null, 2));
  console.log(
    `\nDone. ${corrections.length} corrections written to ${path.relative(process.cwd(), REPORT_PATH)} ` +
      `(${checked}/${library.length} checked, ${noMatch} had no iTunes match this time, ` +
      `${retryQueue.length} still unresolved after retry).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
