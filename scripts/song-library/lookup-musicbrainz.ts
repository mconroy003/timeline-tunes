import type { Candidate } from './types';

const MUSICBRAINZ_SEARCH_URL = 'https://musicbrainz.org/ws/2/recording/';

// MusicBrainz's API etiquette requires a descriptive User-Agent identifying
// the application and a contact — generic/missing UAs get more aggressively
// rate-limited. Replace the contact before running this for real.
// https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting
const USER_AGENT = 'TimelineTunes/1.0 (personal project; contact: mjconroy03@gmail.com)';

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

type MusicBrainzRecording = {
  title: string;
  'first-release-date'?: string;
  'artist-credit'?: { name: string }[];
};

export type MusicBrainzOutcome =
  | { status: 'matched'; firstReleaseDate: string }
  | { status: 'no-match' }
  | { status: 'no-release-date' }
  // Mirrors lookup-itunes.ts's `empty-response` — MusicBrainz returns a
  // non-200 (usually 503) when rate-limited, which callers should back off
  // and retry on rather than treat as a genuine no-match.
  | { status: 'request-failed' };

// Looks up the *earliest* first-release-date across every recording that
// matches this title/artist, not just the top search hit. A remaster,
// anniversary edition, or "Taylor's Version"-style re-recording is a
// separate MusicBrainz recording entity with its own (much later)
// first-release-date — taking the minimum across all matches recovers the
// original release even when the search ranks a reissue first.
export async function lookupFirstReleaseDate(candidate: Candidate): Promise<MusicBrainzOutcome> {
  const query = `recording:"${candidate.title}" AND artist:"${candidate.artist}"`;
  const params = new URLSearchParams({ query, fmt: 'json', limit: '25' });

  let res: Response;
  try {
    res = await fetch(`${MUSICBRAINZ_SEARCH_URL}?${params}`, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { status: 'request-failed' };
  }
  if (!res.ok) return { status: 'request-failed' };

  let data: { recordings?: MusicBrainzRecording[] };
  try {
    data = (await res.json()) as { recordings?: MusicBrainzRecording[] };
  } catch {
    return { status: 'request-failed' };
  }

  const recordings = data.recordings ?? [];
  const matches = recordings.filter(
    (r) =>
      isCloseMatch(r.title, candidate.title) &&
      (r['artist-credit'] ?? []).some((credit) => isCloseMatch(credit.name, candidate.artist))
  );
  if (matches.length === 0) return { status: 'no-match' };

  const dates = matches.map((r) => r['first-release-date']).filter((d): d is string => Boolean(d));
  if (dates.length === 0) return { status: 'no-release-date' };

  // ISO-formatted dates (whether "YYYY", "YYYY-MM", or "YYYY-MM-DD") sort
  // correctly as plain strings, so the lexicographically smallest is also
  // chronologically earliest.
  const earliest = [...dates].sort()[0];
  return { status: 'matched', firstReleaseDate: earliest };
}
