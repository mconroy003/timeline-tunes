// Host Setup makes team color an explicit, host-assigned property
// (teams.color_index, cycled by tapping a dot during setup) rather than
// derived from turn_order — this is now just a lookup, not a computation.
// 8 colors to match that design's team cap.
const PALETTE = [
  '#F0563A', // tomato
  '#2FB8A6', // teal
  '#E8930C', // amber
  '#7B5EA7', // grape
  '#E8618C', // pink
  '#3F7DD8', // blue
  '#4CAF50', // green
  '#00A6A6', // dark teal
] as const;

export const TEAM_COLOR_PALETTE: readonly string[] = PALETTE;

export function getTeamColor(colorIndex: number): string {
  return PALETTE[colorIndex % PALETTE.length];
}

// The timeline rail's year-tags cycle through the same palette by card
// position, independent of the team's own color — matches the imported
// design's `cardColor(i)`.
export function getCardAccent(indexInTimeline: number): string {
  return PALETTE[indexInTimeline % PALETTE.length];
}

// Adds an alpha channel to one of the palette hex colors (or any #rrggbb),
// used for soft background tints (e.g. a team-colored pill background).
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
