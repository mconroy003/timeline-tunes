import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { lookupSong } from './lookup-itunes';
import { scrapeYear } from './scrape-billboard';
import type { Candidate, LibrarySong } from './types';
import { YEAR_CONFIGS } from './years';

// Being polite to Wikipedia/iTunes — sequential requests with a small delay
// beats parallel bursts that risk getting rate-limited mid-run.
const REQUEST_DELAY_MS = 500;
const OUTPUT_PATH = path.join(process.cwd(), 'data', 'song-library.json');

// iTunes throttles by returning HTTP 200 with zero results rather than an
// error — a streak of these mid-run means we're rate-limited, not that a
// run of real chart hits all happen to be missing. A flat 30s cooldown
// turned out not to be enough for a sustained ban (seen for 100+ candidates
// straight in one run) — back off exponentially instead, and only reset
// back to the base cooldown after a solid run of real successes.
const THROTTLE_STREAK_THRESHOLD = 3;
const THROTTLE_COOLDOWN_BASE_MS = 30_000;
const THROTTLE_COOLDOWN_MAX_MS = 5 * 60_000;
const RECOVERY_STREAK_TO_RESET_BACKOFF = 20;

// Checkpoint to disk periodically so a Ctrl+C or crash loses at most a
// small batch of progress instead of the whole run.
const CHECKPOINT_EVERY = 20;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dedupeKey(c: { title: string; artist: string }): string {
  return `${c.title.toLowerCase()}::${c.artist.toLowerCase()}`;
}

async function loadExistingLibrary(): Promise<LibrarySong[]> {
  try {
    const raw = await readFile(OUTPUT_PATH, 'utf-8');
    return JSON.parse(raw) as LibrarySong[];
  } catch {
    return [];
  }
}

async function saveLibrary(libraryByKey: Map<string, LibrarySong>): Promise<void> {
  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify([...libraryByKey.values()], null, 2));
}

type PassResult = { matched: number; skipped: number; retryQueue: Candidate[] };

// One sweep through `candidates`. Anything that comes back as a likely-throttled
// empty response is collected into a retry queue instead of being treated as a
// genuine miss — the caller re-sweeps that queue as a second pass.
type ThrottleState = { consecutiveEmpty: number; consecutiveOk: number; cooldownMs: number };

async function processCandidates(
  candidates: Candidate[],
  libraryByKey: Map<string, LibrarySong>,
  throttleState: ThrottleState
): Promise<PassResult> {
  const retryQueue: Candidate[] = [];
  let matched = 0;
  let skipped = 0;

  for (let i = 0; i < candidates.length; i++) {
    const outcome = await lookupSong(candidates[i]);
    if (outcome.status === 'matched' || outcome.status === 'no-match') {
      if (outcome.status === 'matched') {
        libraryByKey.set(dedupeKey(outcome.song), outcome.song);
        matched++;
      } else {
        skipped++;
      }
      throttleState.consecutiveEmpty = 0;
      throttleState.consecutiveOk++;
      if (throttleState.consecutiveOk >= RECOVERY_STREAK_TO_RESET_BACKOFF) {
        throttleState.cooldownMs = THROTTLE_COOLDOWN_BASE_MS;
      }
    } else {
      retryQueue.push(candidates[i]);
      throttleState.consecutiveOk = 0;
      throttleState.consecutiveEmpty++;
      if (throttleState.consecutiveEmpty >= THROTTLE_STREAK_THRESHOLD) {
        console.log(`  possible iTunes rate limiting detected — cooling down ${throttleState.cooldownMs / 1000}s...`);
        await sleep(throttleState.cooldownMs);
        throttleState.consecutiveEmpty = 0;
        throttleState.cooldownMs = Math.min(throttleState.cooldownMs * 2, THROTTLE_COOLDOWN_MAX_MS);
      }
    }

    if ((i + 1) % CHECKPOINT_EVERY === 0 || i + 1 === candidates.length) {
      await saveLibrary(libraryByKey);
      console.log(
        `  ...${i + 1}/${candidates.length} processed (${matched} matched, ${skipped} skipped, ` +
          `${retryQueue.length} queued for retry) [checkpoint saved]`
      );
    }
    await sleep(REQUEST_DELAY_MS);
  }

  return { matched, skipped, retryQueue };
}

async function main() {
  console.log(
    `Scraping Billboard Year-End Hot 100 charts for ${YEAR_CONFIGS.length} years: ` +
      YEAR_CONFIGS.map((c) => `${c.year} (top ${c.topN})`).join(', ')
  );

  const candidatesByKey = new Map<string, Candidate>();
  for (const { year, topN } of YEAR_CONFIGS) {
    const candidates = await scrapeYear(year, topN);
    console.log(`  ${year}: ${candidates.length} entries`);
    for (const candidate of candidates) {
      candidatesByKey.set(dedupeKey(candidate), candidate);
    }
    await sleep(REQUEST_DELAY_MS);
  }

  const existing = await loadExistingLibrary();
  const libraryByKey = new Map(existing.map((song) => [dedupeKey(song), song]));

  const candidates = [...candidatesByKey.values()].filter((c) => !libraryByKey.has(dedupeKey(c)));
  console.log(
    `\n${candidatesByKey.size} unique candidates after dedup, ${candidates.length} new ` +
      `(${existing.length} already in ${path.relative(process.cwd(), OUTPUT_PATH)}). Looking up on iTunes...`
  );

  const throttleState: ThrottleState = { consecutiveEmpty: 0, consecutiveOk: 0, cooldownMs: THROTTLE_COOLDOWN_BASE_MS };

  console.log('\nPass 1:');
  const pass1 = await processCandidates(candidates, libraryByKey, throttleState);

  let pass2: PassResult = { matched: 0, skipped: 0, retryQueue: [] };
  if (pass1.retryQueue.length > 0) {
    console.log(`\nPass 2 — retrying ${pass1.retryQueue.length} likely-throttled candidates:`);
    throttleState.consecutiveEmpty = 0;
    throttleState.consecutiveOk = 0;
    pass2 = await processCandidates(pass1.retryQueue, libraryByKey, throttleState);
  }

  const totalMatched = pass1.matched + pass2.matched;
  const totalSkipped = pass1.skipped + pass2.skipped + pass2.retryQueue.length;
  const library = [...libraryByKey.values()];

  console.log(
    `\nDone. ${library.length} total songs in ${path.relative(process.cwd(), OUTPUT_PATH)} ` +
      `(+${totalMatched} new this run, ${totalSkipped} candidates had no usable iTunes match).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
