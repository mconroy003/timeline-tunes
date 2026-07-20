// Hand-rolled instead of Intl.DateTimeFormat — sidesteps any Hermes ICU
// config uncertainty across the iOS/Android/web targets this app ships to.
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// `releaseDate` is a `date` column serialized as `YYYY-MM-DD` (or with a
// time component tacked on by some callers) — always slice to the first 10
// chars before splitting.
export function formatMonthDay(releaseDate: string): string {
  const [, month, day] = releaseDate.slice(0, 10).split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${day}`;
}
