import type { Candidate, ITunesResult, LibrarySong } from './types';

const ITUNES_SEARCH_URL = 'https://itunes.apple.com/search';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, '') // drop parenthetical remix/feat. notes
    .replace(/[^a-z0-9]/g, '');
}

function isCloseMatch(a: string, b: string): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  return na.includes(nb) || nb.includes(na);
}

// iTunes search often ranks remixed/altered reuploads (sped up, slowed, karaoke...)
// above the original single. Among otherwise-matching results, prefer one without
// these markers; fall back to whatever matched if every result has one.
// `acoustic`/`unplugged` were missing here — added after finding acoustic
// versions had slipped into the library (see replace-live-acoustic.ts).
// `mix` added after "Coming Home (feat. Skylar Grey) [Dirty South Vocal Mix]"
// got drawn during a game — it didn't contain "remix" so it slipped past
// this list entirely. NOT a blanket fix for every "mix"-tagged title
// already in the library: some (e.g. "Blue (Da Ba Dee) [Gabry Ponte Ice Pop
// Mix]") are themselves the actual charting version, so those need a human
// call, not an auto-replace — this only prevents *new* mismatches during
// future build-library/audit-dates runs.
const MODIFIER_KEYWORDS = ['remix', 'sped up', 'slowed', 'live', 'remaster', 'karaoke', 'cover', 'instrumental', 'acoustic', 'unplugged', 'mix'];

// Exported for replace-live-acoustic.ts, which needs the same check to
// confirm a re-lookup's result is actually a clean studio match and not
// just a different alternate version.
export function hasModifierKeyword(title: string): boolean {
  const lower = title.toLowerCase();
  return MODIFIER_KEYWORDS.some((keyword) => lower.includes(keyword));
}

function decadeTag(releaseDate: string): string {
  const year = Number(releaseDate.slice(0, 4));
  return `${Math.floor(year / 10) * 10}s`;
}

export type LookupOutcome =
  | { status: 'matched'; song: LibrarySong }
  | { status: 'no-match' }
  // A real chart hit almost never has zero raw iTunes results — when we see
  // this it's a much stronger signal of rate-limiting (Apple returns HTTP 200
  // with an empty result set when throttled, not an error status) than of a
  // genuinely absent song. Callers should back off and retry on this status.
  | { status: 'empty-response' };

export async function lookupSong(candidate: Candidate): Promise<LookupOutcome> {
  const params = new URLSearchParams({
    term: `${candidate.artist} ${candidate.title}`,
    media: 'music',
    entity: 'song',
    limit: '15',
  });

  let res: Response;
  try {
    res = await fetch(`${ITUNES_SEARCH_URL}?${params}`, { signal: AbortSignal.timeout(10_000) });
  } catch {
    return { status: 'empty-response' };
  }
  if (!res.ok) return { status: 'empty-response' };

  let data: { results: ITunesResult[] };
  try {
    data = (await res.json()) as { results: ITunesResult[] };
  } catch {
    return { status: 'empty-response' };
  }

  if (data.results.length === 0) return { status: 'empty-response' };

  const closeMatches = data.results.filter(
    (r) => r.previewUrl && isCloseMatch(r.trackName, candidate.title) && isCloseMatch(r.artistName, candidate.artist)
  );
  const match = closeMatches.find((r) => !hasModifierKeyword(r.trackName)) ?? closeMatches[0];
  if (!match || !match.previewUrl) return { status: 'no-match' };

  const releaseDate = match.releaseDate.slice(0, 10);
  return {
    status: 'matched',
    song: {
      title: match.trackName,
      artist: match.artistName,
      releaseDate,
      previewUrl: match.previewUrl,
      tags: [decadeTag(releaseDate), match.primaryGenreName].filter((t): t is string => Boolean(t)),
    },
  };
}
