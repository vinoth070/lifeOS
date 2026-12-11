import type { Language } from '../../types/lifeos';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns YYYY-MM-DD in the given IANA timezone (defaults to Asia/Kolkata).
 */
export function getTodayInTimezone(timezone: string = DEFAULT_TIMEZONE, baseDate: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(baseDate);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return baseDate.toISOString().slice(0, 10);
  }
}

export function getHourInTimezone(timezone: string = DEFAULT_TIMEZONE, baseDate: Date = new Date()): number {
  try {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).format(baseDate);
    return Number.parseInt(h, 10) % 24;
  } catch {
    return baseDate.getHours();
  }
}

/**
 * Calendar-safe date addition on YYYY-MM-DD strings without local DST drift.
 */
export function addDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns 0 (Sun) through 6 (Sat) for a YYYY-MM-DD string.
 */
export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getYearKey(dateStr: string): string {
  return dateStr.slice(0, 4);
}

export function getLastNDates(endDateStr: string, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(addDays(endDateStr, -i));
  }
  return out;
}

export function getMonthCalendarGrid(year: number, monthIndex0: number): { dateStr: string; inMonth: boolean }[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const startDow = firstDay.getUTCDay(); // 0=Sun
  const startDateStr = addDays(
    `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-01`,
    -startDow,
  );
  const cells: { dateStr: string; inMonth: boolean }[] = [];
  const targetMonth = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
  for (let i = 0; i < 42; i++) {
    const ds = addDays(startDateStr, i);
    cells.push({ dateStr: ds, inMonth: ds.startsWith(targetMonth) });
  }
  return cells;
}

const TAMIL_DAYS = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];
const TAMIL_DAYS_SHORT = ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச'];
const TAMIL_MONTHS = [
  'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
  'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
];

const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EN_DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function getWeekdayNames(lang: Language, short = false): string[] {
  if (lang === 'ta') return short ? TAMIL_DAYS_SHORT : TAMIL_DAYS;
  return short ? EN_DAYS_SHORT : EN_DAYS;
}

export function getMonthName(monthIndex0: number, lang: Language): string {
  return lang === 'ta' ? TAMIL_MONTHS[monthIndex0] ?? '' : EN_MONTHS[monthIndex0] ?? '';
}

export function formatReadableDate(dateStr: string, lang: Language): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dow = getDayOfWeek(dateStr);
  const dayName = lang === 'ta' ? TAMIL_DAYS[dow] : EN_DAYS[dow];
  const monthName = getMonthName(m - 1, lang);
  if (lang === 'ta') {
    return `${dayName}, ${d} ${monthName} ${y}`;
  }
  return `${dayName}, ${d} ${monthName} ${y}`;
}

export function formatShortDate(dateStr: string, lang: Language): string {
  const [, m, d] = dateStr.split('-').map(Number);
  if (!m || !d) return dateStr;
  const monthName = getMonthName(m - 1, lang);
  return lang === 'ta' ? `${d} ${monthName.slice(0, 4)}` : `${d} ${monthName.slice(0, 3)}`;
}
