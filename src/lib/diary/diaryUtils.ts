import { getDayOfWeek, getMonthName, getWeekdayNames } from '../dates/dateUtils';
import type { DiaryEntry, DiaryPage, Language } from '../../types/lifeos';

const DIARY_DRAFTS_STORAGE_KEY = 'lifeos_diary_drafts_v1';
export const MAX_DIARY_PAGES = 50;
export const MAX_PAGE_CONTENT_LENGTH = 20000;

/**
 * Deterministic Firestore document ID for a dated diary entry.
 * Prevents duplicate entries for the same user and local date while matching isValidId().
 */
export function diaryDocIdForDate(entryDate: string): string {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(entryDate) ? entryDate : '2026-01-01';
  return `diary_${safe}`;
}

export function createEmptyDiaryPage(pageNumber: number): DiaryPage {
  return {
    pageId: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    pageNumber,
    content: '',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Normalizes and validates diary pages so page numbers remain strictly sequential (1..N)
 * and content/count match Firestore security rule boundaries.
 */
export function normalizeDiaryPages(pages: DiaryPage[]): DiaryPage[] {
  const capped = (Array.isArray(pages) ? pages : []).slice(0, MAX_DIARY_PAGES);
  if (capped.length === 0) {
    return [createEmptyDiaryPage(1)];
  }
  const nowIso = new Date().toISOString();
  return capped.map((p, idx) => ({
    pageId: (p.pageId && /^[a-zA-Z0-9_\-]+$/.test(p.pageId) ? p.pageId : `pg_${idx + 1}`).slice(0, 64),
    pageNumber: idx + 1,
    content: String(p.content ?? '').slice(0, MAX_PAGE_CONTENT_LENGTH),
    updatedAt: typeof p.updatedAt === 'string' && p.updatedAt.length > 0 ? p.updatedAt.slice(0, 64) : nowIso,
  }));
}

/**
 * Returns true only if the diary entry contains actual user writing (title or page text).
 * Ensures simply opening Diary on a new day never creates unnecessary blank records.
 */
export function hasDiaryMeaningfulContent(title: string | undefined, pages: DiaryPage[]): boolean {
  if (title && title.trim().length > 0) return true;
  return pages.some((p) => p.content.trim().length > 0);
}

/**
 * Formats the realistic top-of-page notebook date heading in English or Tamil.
 * Example (en): { weekday: 'FRIDAY', dateLine: '11 DECEMBER 2026' }
 * Example (ta): { weekday: 'வெள்ளி', dateLine: '11 டிசம்பர் 2026' }
 */
export function formatDiaryHeaderParts(
  entryDate: string,
  lang: Language,
): { weekday: string; dateLine: string } {
  const [y, m, d] = entryDate.split('-').map(Number);
  if (!y || !m || !d) {
    return { weekday: '', dateLine: entryDate };
  }
  const dow = getDayOfWeek(entryDate);
  const weekdays = getWeekdayNames(lang, false);
  const weekdayRaw = weekdays[dow] ?? '';
  const monthName = getMonthName(m - 1, lang);

  if (lang === 'ta') {
    return {
      weekday: weekdayRaw,
      dateLine: `${d} ${monthName} ${y}`,
    };
  }
  return {
    weekday: weekdayRaw.toUpperCase(),
    dateLine: `${d} ${monthName.toUpperCase()} ${y}`,
  };
}

export interface LocalDiaryDraft {
  entryDate: string;
  title: string;
  pages: DiaryPage[];
  language: Language;
  savedAtMs: number;
}

function draftKey(uid: string, entryDate: string): string {
  return `${uid || 'local'}::${entryDate}`;
}

function readAllDrafts(): Record<string, LocalDiaryDraft> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DIARY_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, LocalDiaryDraft>) : {};
  } catch {
    return {};
  }
}

export function loadLocalDiaryDraft(uid: string, entryDate: string): LocalDiaryDraft | null {
  const all = readAllDrafts();
  return all[draftKey(uid, entryDate)] ?? null;
}

export function saveLocalDiaryDraft(uid: string, draft: LocalDiaryDraft): void {
  if (typeof window === 'undefined') return;
  try {
    const all = readAllDrafts();
    all[draftKey(uid, draft.entryDate)] = draft;
    window.localStorage.setItem(DIARY_DRAFTS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearLocalDiaryDraft(uid: string, entryDate: string): void {
  if (typeof window === 'undefined') return;
  try {
    const all = readAllDrafts();
    delete all[draftKey(uid, entryDate)];
    window.localStorage.setItem(DIARY_DRAFTS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore
  }
}

/**
 * Searches saved diary entries by title, date, or any page text.
 */
export function filterDiaryEntries(entries: DiaryEntry[], query: string): DiaryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return entries.slice().sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  }
  return entries
    .filter((entry) => {
      if (entry.entryDate.includes(q)) return true;
      if (entry.title && entry.title.toLowerCase().includes(q)) return true;
      return entry.pages.some((p) => p.content.toLowerCase().includes(q));
    })
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
}
