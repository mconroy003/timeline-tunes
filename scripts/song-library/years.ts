export type YearConfig = { year: number; topN: number };

// 2020s hit its ~100 target in the last run; everything else is at or above
// 100 except 2000s (66) — this run is 2000s-only to close that last gap.
export const YEAR_CONFIGS: YearConfig[] = [
  { year: 2000, topN: 70 },
  { year: 2001, topN: 70 },
  { year: 2002, topN: 70 },
  { year: 2003, topN: 70 },
  { year: 2004, topN: 70 },
  { year: 2005, topN: 70 },
  { year: 2006, topN: 70 },
  { year: 2007, topN: 70 },
  { year: 2008, topN: 70 },
  { year: 2009, topN: 70 },
];
