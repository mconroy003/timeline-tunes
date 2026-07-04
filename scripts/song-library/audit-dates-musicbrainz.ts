// Cross-checks every song already in data/song-library.json against
// MusicBrainz's first-release-date, since the iTunes-sourced release_date
// sometimes turns out to be a remaster/anniversary-edition/re-recording's
// date rather than the original release (see docs/feedback/feedback_001.md
// item 9). This only reports mismatches — it never edits song-library.json
// or the live `song_library` table itself; review data/musicbrainz-
// corrections.json and apply whichever corrections look right by hand
// (audit-dates.ts's report-then-apply pattern, same idea, different source).
//
// Usage: npx tsx scripts/song-library/audit-dates-musicbrainz.ts

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { lookupFirstReleaseDate } from './lookup-musicbrainz';
import type { LibrarySong } from './types';

const LIBRARY_PATH = path.join(process.cwd(), 'data', 'song-library.json');
const REPORT_PATH = path.join(process.cwd(), 'data', 'musicbrainz-corrections.json');

// MusicBrainz's documented anonymous rate limit is 1 request/second —
// slightly over that to leave margin rather than ride the exact edge.
const REQUEST_DELAY_MS = 1100;
const THROTTLE_STREAK_THRESHOLD = 3;
const THROTTLE_COOLDOWN_BASE_MS = 30_000;
const THROTTLE_COOLDOWN_MAX_MS = 5 * 60_000;
const RECOVERY_STREAK_TO_RESET_BACKOFF = 20;
const CHECKPOINT_EVERY = 20;

type Correction = {
  title: string;
  artist: string;
  storedReleaseDate: string;
  musicBrainzFirstReleaseDate: string;
  // The likely "remix/reissue/re-recording" cases — a differing year is a
  // much stronger signal than a same-year day/month discrepancy, so this
  // separates the two rather than dumping everything in one flat list.
  yearMismatch: boolean;
};

type Unverified = {
  title: string;
  artist: string;
  storedReleaseDate: string;
  reason: 'no-match' | 'no-release-date' | 'request-failed-after-retry';
};

type Report = {
  generatedAt: string;
  totalSongs: number;
  checked: number;
  corrections: Correction[];
  unverified: Unverified[];
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sortReport(report: Report): void {
  report.corrections.sort((a, b) => Number(b.yearMismatch) - Number(a.yearMismatch));
}

async function main() {
  const library = JSON.parse(await readFile(LIBRARY_PATH, 'utf-8')) as LibrarySong[];
  console.log(`Cross-checking ${library.length} songs against MusicBrainz...`);

  const report: Report = { generatedAt: new Date().toISOString(), totalSongs: library.length, checked: 0, corrections: [], unverified: [] };
  let retryQueue: LibrarySong[] = [];
  const throttleState = { consecutiveEmpty: 0, consecutiveOk: 0, cooldownMs: THROTTLE_COOLDOWN_BASE_MS };

  async function auditPass(songs: LibrarySong[], isRetryPass: boolean): Promise<LibrarySong[]> {
    const nextRetryQueue: LibrarySong[] = [];
    for (let i = 0; i < songs.length; i++) {
      const song = songs[i];
      const outcome = await lookupFirstReleaseDate({ title: song.title, artist: song.artist, chartYear: 0 });

      if (outcome.status === 'matched') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        if (throttleState.consecutiveOk >= RECOVERY_STREAK_TO_RESET_BACKOFF) throttleState.cooldownMs = THROTTLE_COOLDOWN_BASE_MS;

        if (outcome.firstReleaseDate !== song.releaseDate) {
          const storedYear = song.releaseDate.slice(0, 4);
          const mbYear = outcome.firstReleaseDate.slice(0, 4);
          report.corrections.push({
            title: song.title,
            artist: song.artist,
            storedReleaseDate: song.releaseDate,
            musicBrainzFirstReleaseDate: outcome.firstReleaseDate,
            yearMismatch: storedYear !== mbYear,
          });
        }
        report.checked++;
      } else if (outcome.status === 'no-match' || outcome.status === 'no-release-date') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        report.unverified.push({ title: song.title, artist: song.artist, storedReleaseDate: song.releaseDate, reason: outcome.status });
        report.checked++;
      } else if (isRetryPass) {
        // Already retried once — stop treating this as "probably throttled"
        // and just report it, or a persistently-failing lookup would loop
        // between the two passes forever.
        report.unverified.push({
          title: song.title,
          artist: song.artist,
          storedReleaseDate: song.releaseDate,
          reason: 'request-failed-after-retry',
        });
        report.checked++;
      } else {
        nextRetryQueue.push(song);
        throttleState.consecutiveOk = 0;
        throttleState.consecutiveEmpty++;
        if (throttleState.consecutiveEmpty >= THROTTLE_STREAK_THRESHOLD) {
          console.log(`  possible MusicBrainz rate limiting — cooling down ${throttleState.cooldownMs / 1000}s...`);
          await sleep(throttleState.cooldownMs);
          throttleState.consecutiveEmpty = 0;
          throttleState.cooldownMs = Math.min(throttleState.cooldownMs * 2, THROTTLE_COOLDOWN_MAX_MS);
        }
      }

      if ((i + 1) % CHECKPOINT_EVERY === 0 || i + 1 === songs.length) {
        sortReport(report);
        await writeFile(REPORT_PATH, JSON.stringify(report, null, 2));
        console.log(
          `  ...${report.checked}/${library.length} checked (${report.corrections.length} corrections, ` +
            `${report.unverified.length} unverified, ${nextRetryQueue.length} queued for retry) [checkpoint saved]`
        );
      }
      await sleep(REQUEST_DELAY_MS);
    }
    return nextRetryQueue;
  }

  console.log('\nPass 1:');
  retryQueue = await auditPass(library, false);

  if (retryQueue.length > 0) {
    console.log(`\nPass 2 — retrying ${retryQueue.length} likely-throttled songs:`);
    throttleState.consecutiveEmpty = 0;
    throttleState.consecutiveOk = 0;
    await auditPass(retryQueue, true);
  }

  sortReport(report);
  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(
    `\nDone. ${report.corrections.length} possible corrections and ${report.unverified.length} unverified entries ` +
      `written to ${path.relative(process.cwd(), REPORT_PATH)} (${report.checked}/${library.length} checked).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
