// Finds Live/Acoustic/Unplugged versions that ended up in
// data/song-library.json (their titles are tagged as such) and replaces
// them with the studio version, looked up fresh via iTunes. Report-then-
// apply, same as audit-dates.ts/audit-dates-musicbrainz.ts: this only
// touches data/song-library.json — applying the result to the live
// `song_library` table stays a manual step (the app itself never writes
// there, see docs/PLAN.md §4).
//
// Usage: npx tsx scripts/song-library/replace-live-acoustic.ts
// Output: data/live-acoustic-report.json — every entry that got replaced,
// plus anything flagged as Live/Acoustic that couldn't be confidently
// replaced and needs a manual look.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { hasModifierKeyword, lookupSong } from './lookup-itunes';
import type { LibrarySong } from './types';

const LIBRARY_PATH = path.join(process.cwd(), 'data', 'song-library.json');
const REPORT_PATH = path.join(process.cwd(), 'data', 'live-acoustic-report.json');

const REQUEST_DELAY_MS = 500;
const THROTTLE_STREAK_THRESHOLD = 3;
const THROTTLE_COOLDOWN_BASE_MS = 30_000;
const THROTTLE_COOLDOWN_MAX_MS = 5 * 60_000;
const RECOVERY_STREAK_TO_RESET_BACKOFF = 20;

// Deliberately narrow — only matches a Live/Acoustic/Unplugged qualifier
// shaped like a trailing parenthetical or " - X" suffix, anchored to the
// end of the title. A bare `\blive\b` would false-positive on real titles
// like "Live and Let Die" or "Long Live the Queen"; this shape doesn't.
const QUALIFIER_PATTERN = /\s*(?:\(\s*(?:live|acoustic|unplugged)\b[^)]*\)|[-–]\s*(?:live|acoustic|unplugged)(?:\s+version)?)\s*$/i;

type Replacement = {
  title: string;
  artist: string;
  cleanTitle: string;
  newTitle: string;
  newArtist: string;
  oldReleaseDate: string;
  newReleaseDate: string;
};

type NeedsReview = {
  title: string;
  artist: string;
  cleanTitle: string;
  reason: 'no-match' | 'still-tagged' | 'request-failed-after-retry';
};

type Report = {
  generatedAt: string;
  flagged: number;
  replaced: Replacement[];
  needsReview: NeedsReview[];
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripQualifier(title: string): string | null {
  const match = title.match(QUALIFIER_PATTERN);
  if (!match || match.index === undefined) return null;
  const clean = title.slice(0, match.index).trim();
  return clean.length > 0 ? clean : null;
}

async function main() {
  const library = JSON.parse(await readFile(LIBRARY_PATH, 'utf-8')) as LibrarySong[];
  const libraryByKey = new Map(library.map((song) => [`${song.title.toLowerCase()}::${song.artist.toLowerCase()}`, song]));

  const flagged = library
    .map((song) => ({ song, cleanTitle: stripQualifier(song.title) }))
    .filter((entry): entry is { song: LibrarySong; cleanTitle: string } => entry.cleanTitle !== null);

  console.log(`Found ${flagged.length} Live/Acoustic/Unplugged-tagged songs out of ${library.length} total. Looking up studio versions...`);

  const report: Report = { generatedAt: new Date().toISOString(), flagged: flagged.length, replaced: [], needsReview: [] };
  const throttleState = { consecutiveEmpty: 0, consecutiveOk: 0, cooldownMs: THROTTLE_COOLDOWN_BASE_MS };

  async function pass(entries: { song: LibrarySong; cleanTitle: string }[], isRetryPass: boolean): Promise<{ song: LibrarySong; cleanTitle: string }[]> {
    const retryQueue: { song: LibrarySong; cleanTitle: string }[] = [];

    for (let i = 0; i < entries.length; i++) {
      const { song, cleanTitle } = entries[i];
      const outcome = await lookupSong({ title: cleanTitle, artist: song.artist, chartYear: 0 });

      if (outcome.status === 'matched') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        if (throttleState.consecutiveOk >= RECOVERY_STREAK_TO_RESET_BACKOFF) throttleState.cooldownMs = THROTTLE_COOLDOWN_BASE_MS;

        if (hasModifierKeyword(outcome.song.title)) {
          // Every candidate iTunes returned still carried a modifier
          // keyword (lookupSong's own preference for a clean match had
          // nothing clean to fall back to) — don't silently swap one
          // alternate version for another.
          report.needsReview.push({ title: song.title, artist: song.artist, cleanTitle, reason: 'still-tagged' });
        } else {
          const key = `${song.title.toLowerCase()}::${song.artist.toLowerCase()}`;
          libraryByKey.set(key, outcome.song);
          report.replaced.push({
            title: song.title,
            artist: song.artist,
            cleanTitle,
            newTitle: outcome.song.title,
            newArtist: outcome.song.artist,
            oldReleaseDate: song.releaseDate,
            newReleaseDate: outcome.song.releaseDate,
          });
        }
      } else if (outcome.status === 'no-match') {
        throttleState.consecutiveEmpty = 0;
        throttleState.consecutiveOk++;
        report.needsReview.push({ title: song.title, artist: song.artist, cleanTitle, reason: 'no-match' });
      } else if (isRetryPass) {
        report.needsReview.push({ title: song.title, artist: song.artist, cleanTitle, reason: 'request-failed-after-retry' });
      } else {
        retryQueue.push({ song, cleanTitle });
        throttleState.consecutiveOk = 0;
        throttleState.consecutiveEmpty++;
        if (throttleState.consecutiveEmpty >= THROTTLE_STREAK_THRESHOLD) {
          console.log(`  possible iTunes rate limiting — cooling down ${throttleState.cooldownMs / 1000}s...`);
          await sleep(throttleState.cooldownMs);
          throttleState.consecutiveEmpty = 0;
          throttleState.cooldownMs = Math.min(throttleState.cooldownMs * 2, THROTTLE_COOLDOWN_MAX_MS);
        }
      }

      await sleep(REQUEST_DELAY_MS);
    }

    return retryQueue;
  }

  console.log('\nPass 1:');
  const retryQueue = await pass(flagged, false);

  if (retryQueue.length > 0) {
    console.log(`\nPass 2 — retrying ${retryQueue.length} likely-throttled songs:`);
    throttleState.consecutiveEmpty = 0;
    throttleState.consecutiveOk = 0;
    await pass(retryQueue, true);
  }

  await writeFile(REPORT_PATH, JSON.stringify(report, null, 2));
  if (report.replaced.length > 0) {
    await writeFile(LIBRARY_PATH, JSON.stringify([...libraryByKey.values()], null, 2));
  }

  console.log(
    `\nDone. ${report.replaced.length} replaced with studio versions, ${report.needsReview.length} need a manual look — ` +
      `see ${path.relative(process.cwd(), REPORT_PATH)}.` +
      (report.replaced.length > 0 ? ` ${path.relative(process.cwd(), LIBRARY_PATH)} was updated — remember to apply this to the live song_library table.` : '')
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
