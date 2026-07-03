import * as cheerio from 'cheerio';

import type { Candidate } from './types';

// Wikipedia blocks requests without a descriptive User-Agent per its robot policy.
const USER_AGENT = 'timeline-tunes-song-library-script/1.0 (personal project, one-off scrape)';

function cleanText(raw: string): string {
  return raw
    .replace(/\[.*?\]/g, '') // footnote markers like [1]
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function scrapeYear(year: number, topN: number): Promise<Candidate[]> {
  const url = `https://en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_${year}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  const table = $('table.wikitable').first();
  if (table.length === 0) {
    throw new Error(`No wikitable found on ${url}`);
  }

  const headerCells = table.find('tr').first().find('th');
  const headers = headerCells.map((_, el) => $(el).text().trim().toLowerCase()).get();
  const titleIdx = headers.findIndex((h) => h.includes('title'));
  const artistIdx = headers.findIndex((h) => h.includes('artist'));
  if (titleIdx === -1 || artistIdx === -1) {
    throw new Error(`Could not find Title/Artist columns on ${url} (headers: ${headers.join(', ')})`);
  }

  const candidates: Candidate[] = [];
  const rows = table.find('tr').slice(1).toArray();
  for (const row of rows) {
    if (candidates.length >= topN) break;
    const cells = $(row).find('td');
    if (cells.length <= Math.max(titleIdx, artistIdx)) continue;
    const title = cleanText($(cells[titleIdx]).text());
    const artist = cleanText($(cells[artistIdx]).text());
    if (title && artist) {
      candidates.push({ title, artist, chartYear: year });
    }
  }
  return candidates;
}
