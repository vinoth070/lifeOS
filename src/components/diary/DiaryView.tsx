import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heading2,
  List,
  Lock,
  Plus,
  Save,
  Trash2,
  Loader2,
  AlertTriangle,
  WifiOff,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { DiaryCalendarView } from './DiaryCalendarView';
import {
  clearLocalDiaryDraft,
  createEmptyDiaryPage,
  formatDiaryHeaderParts,
  hasDiaryMeaningfulContent,
  loadLocalDiaryDraft,
  MAX_DIARY_PAGES,
  normalizeDiaryPages,
  saveLocalDiaryDraft,
} from '../../lib/diary/diaryUtils';
import type { DiaryPage } from '../../types/lifeos';

interface DiaryViewProps {
  activeDate?: string;
  activeView?: 'notebook' | 'calendar';
  onOpenCalendar: (currentDate: string) => void;
  onSelectDiaryDate: (entryDate: string) => void;
  onCloseCalendar: () => void;
}

type DiarySaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'offline_draft' | 'error';

export const DiaryView: React.FC<DiaryViewProps> = ({
  activeDate,
  activeView = 'notebook',
  onOpenCalendar,
  onSelectDiaryDate,
  onCloseCalendar,
}) => {
  const { language, t } = useLanguage();
  const {
    user,
    profile,
    todayStr,
    diaryEntries,
    saveDiaryEntry,
  } = useLifeOS();

  const effectiveDate = useMemo(
    () => (activeDate && /^\d{4}-\d{2}-\d{2}$/.test(activeDate) ? activeDate : todayStr),
    [activeDate, todayStr],
  );

  const uidKey = user?.uid || 'local_preview';

  const savedEntryForDate = useMemo(
    () => diaryEntries.find((e) => e.entryDate === effectiveDate) ?? null,
    [diaryEntries, effectiveDate],
  );

  const [title, setTitle] = useState('');
  const [pages, setPages] = useState<DiaryPage[]>(() => [createEmptyDiaryPage(1)]);
  const [pageIndex, setPageIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<'none' | 'next' | 'prev'>('none');
  const [saveStatus, setSaveStatus] = useState<DiarySaveStatus>('idle');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const dirtyRef = useRef(false);
  const titleRef = useRef(title);
  const pagesRef = useRef(pages);
  const dateRef = useRef(effectiveDate);
  const autoSaveTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastLoadedDateRef = useRef<string | null>(null);
  const lastLoadedEntrySignatureRef = useRef<string>('');

  titleRef.current = title;
  pagesRef.current = pages;

  // Hydrate notebook state when effectiveDate changes or a fresher saved record arrives while not dirty
  useEffect(() => {
    const entrySig = savedEntryForDate
      ? `${savedEntryForDate.id}:${savedEntryForDate.pageCount}:${savedEntryForDate.title || ''}:${savedEntryForDate.pages.map((p) => p.updatedAt).join('|')}`
      : 'none';

    const dateChanged = lastLoadedDateRef.current !== effectiveDate;
    if (!dateChanged && (dirtyRef.current || entrySig === lastLoadedEntrySignatureRef.current)) {
      return;
    }

    lastLoadedDateRef.current = effectiveDate;
    lastLoadedEntrySignatureRef.current = entrySig;
    dateRef.current = effectiveDate;

    const draft = loadLocalDiaryDraft(uidKey, effectiveDate);
    if (draft && hasDiaryMeaningfulContent(draft.title, draft.pages)) {
      setTitle(draft.title || '');
      setPages(normalizeDiaryPages(draft.pages));
      setPageIndex(0);
      setTurnDirection('none');
      dirtyRef.current = true;
      setSaveStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline_draft' : 'unsaved');
      return;
    }

    if (savedEntryForDate) {
      setTitle(savedEntryForDate.title || '');
      setPages(normalizeDiaryPages(savedEntryForDate.pages));
      setPageIndex(0);
      setTurnDirection('none');
      dirtyRef.current = false;
      setSaveStatus('saved');
    } else {
      // Opening an empty day never creates a Firestore document until user writes something
      setTitle('');
      setPages([createEmptyDiaryPage(1)]);
      setPageIndex(0);
      setTurnDirection('none');
      dirtyRef.current = false;
      setSaveStatus('idle');
    }
  }, [effectiveDate, savedEntryForDate, uidKey]);

  const persistCurrentEntry = useCallback(
    async (explicit = false) => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }

      const targetDate = dateRef.current;
      const currentTitle = titleRef.current;
      const currentPages = normalizeDiaryPages(pagesRef.current);

      // Never write empty blank diary records automatically
      if (!hasDiaryMeaningfulContent(currentTitle, currentPages)) {
        clearLocalDiaryDraft(uidKey, targetDate);
        dirtyRef.current = false;
        if (explicit) {
          setSaveStatus('idle');
        }
        return;
      }

      // Always protect draft locally first
      saveLocalDiaryDraft(uidKey, {
        entryDate: targetDate,
        title: currentTitle,
        pages: currentPages,
        language,
        savedAtMs: Date.now(),
      });

      // If genuinely offline in cloud mode, keep safe local draft and show honest offline state
      if (typeof navigator !== 'undefined' && !navigator.onLine && user) {
        setSaveStatus('offline_draft');
        return;
      }

      setSaveStatus('saving');
      try {
        await saveDiaryEntry({
          entryDate: targetDate,
          title: currentTitle.trim() || undefined,
          pages: currentPages,
          language,
          isDraft: false,
        });
        clearLocalDiaryDraft(uidKey, targetDate);
        dirtyRef.current = false;
        setSaveStatus('saved');
      } catch {
        // Keep local draft intact so user never loses writing
        setSaveStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline_draft' : 'error');
      }
    },
    [language, saveDiaryEntry, uidKey, user],
  );

  // Schedule debounced auto-save after user edits
  const scheduleAutoSave = useCallback(
    (nextTitle: string, nextPages: DiaryPage[]) => {
      dirtyRef.current = true;
      const isOffline = typeof navigator !== 'undefined' && !navigator.onLine && Boolean(user);

      if (hasDiaryMeaningfulContent(nextTitle, nextPages)) {
        saveLocalDiaryDraft(uidKey, {
          entryDate: dateRef.current,
          title: nextTitle,
          pages: nextPages,
          language,
          savedAtMs: Date.now(),
        });
        setSaveStatus(isOffline ? 'offline_draft' : 'unsaved');
      } else {
        clearLocalDiaryDraft(uidKey, dateRef.current);
        setSaveStatus('idle');
      }

      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        if (dirtyRef.current) {
          persistCurrentEntry(false).catch(() => {});
        }
      }, 1500);
    },
    [language, persistCurrentEntry, uidKey, user],
  );

  // Auto-flush on tab hide / app backgrounding and auto-sync when connection returns
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && dirtyRef.current) {
        persistCurrentEntry(false).catch(() => {});
      }
    };
    const handleOnline = () => {
      if (dirtyRef.current) {
        persistCurrentEntry(false).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [persistCurrentEntry]);

  const safePageIndex = Math.min(pageIndex, Math.max(0, pages.length - 1));
  const currentPage = pages[safePageIndex] ?? pages[0];

  const handleTitleChange = (val: string) => {
    setTitle(val);
    titleRef.current = val;
    scheduleAutoSave(val, pagesRef.current);
  };

  const handlePageContentChange = (val: string) => {
    const nowIso = new Date().toISOString();
    const nextPages = pagesRef.current.map((p, idx) =>
      idx === safePageIndex ? { ...p, content: val, updatedAt: nowIso } : p,
    );
    setPages(nextPages);
    pagesRef.current = nextPages;
    scheduleAutoSave(titleRef.current, nextPages);
  };

  const insertFormatSnippet = (kind: 'heading' | 'bullet' | 'time') => {
    const el = textareaRef.current;
    const existing = currentPage?.content ?? '';
    let snippet = '';
    if (kind === 'heading') {
      snippet = existing && !existing.endsWith('\n') ? '\n\n# ' : '# ';
    } else if (kind === 'bullet') {
      snippet = existing && !existing.endsWith('\n') ? '\n• ' : '• ';
    } else {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      snippet = existing && !existing.endsWith('\n') ? `\n[${nowTime}] ` : `[${nowTime}] `;
    }

    if (el) {
      const start = el.selectionStart ?? existing.length;
      const end = el.selectionEnd ?? existing.length;
      const next = existing.slice(0, start) + snippet + existing.slice(end);
      handlePageContentChange(next);
      window.requestAnimationFrame(() => {
        el.focus();
        const cursor = start + snippet.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      handlePageContentChange(existing + snippet);
    }
  };

  const goToPage = (nextIdx: number, direction: 'next' | 'prev') => {
    if (nextIdx < 0 || nextIdx >= pages.length || nextIdx === safePageIndex) return;
    if (dirtyRef.current) {
      persistCurrentEntry(false).catch(() => {});
    }
    setTurnDirection(direction);
    setPageIndex(nextIdx);
  };

  const handleAddPage = () => {
    if (pages.length >= MAX_DIARY_PAGES) return;
    if (dirtyRef.current) {
      persistCurrentEntry(false).catch(() => {});
    }
    const newPage = createEmptyDiaryPage(pages.length + 1);
    const nextPages = normalizeDiaryPages([...pages, newPage]);
    setPages(nextPages);
    pagesRef.current = nextPages;
    setTurnDirection('next');
    setPageIndex(nextPages.length - 1);
    if (hasDiaryMeaningfulContent(titleRef.current, nextPages)) {
      scheduleAutoSave(titleRef.current, nextPages);
    }
  };

  const handleConfirmDeletePage = () => {
    setConfirmDeleteOpen(false);
    if (pages.length <= 1) return;
    const remaining = pages.filter((_, idx) => idx !== safePageIndex);
    const normalized = normalizeDiaryPages(remaining);
    setPages(normalized);
    pagesRef.current = normalized;
    setTurnDirection('prev');
    setPageIndex(Math.max(0, safePageIndex - 1));
    scheduleAutoSave(titleRef.current, normalized);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // Only turn pages on deliberate horizontal swipe
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && safePageIndex < pages.length - 1) {
        goToPage(safePageIndex + 1, 'next');
      } else if (dx > 0 && safePageIndex > 0) {
        goToPage(safePageIndex - 1, 'prev');
      }
    }
  };

  const handleOpenCalendarSafe = async () => {
    if (dirtyRef.current) {
      await persistCurrentEntry(false);
    }
    onOpenCalendar(effectiveDate);
  };

  const handleJumpTodaySafe = async () => {
    if (effectiveDate === todayStr) return;
    if (dirtyRef.current) {
      await persistCurrentEntry(false);
    }
    onSelectDiaryDate(todayStr);
  };

  // Calendar sub-view
  if (activeView === 'calendar') {
    return (
      <DiaryCalendarView
        initialDate={effectiveDate}
        onSelectDate={(chosenDate) => onSelectDiaryDate(chosenDate)}
        onBackToNotebook={onCloseCalendar}
      />
    );
  }

  const headerParts = formatDiaryHeaderParts(effectiveDate, language);
  const pageAnimClass =
    profile.reducedMotion || turnDirection === 'none'
      ? ''
      : turnDirection === 'next'
        ? 'animate-page-turn-next'
        : 'animate-page-turn-prev';

  return (
    <div className="space-y-4 max-w-3xl mx-auto" data-testid="diary-notebook-page">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-primary-natural">
            {t.diary.title}
          </h1>
          <p className="text-xs sm:text-sm text-secondary-natural mt-1">
            {t.diary.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {effectiveDate !== todayStr && (
            <button
              type="button"
              onClick={handleJumpTodaySafe}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-natural bg-surface hover:bg-subtle text-xs sm:text-sm font-semibold text-primary-natural"
            >
              {t.diary.todayBtn}
            </button>
          )}
          <button
            type="button"
            data-testid="diary-open-calendar-btn"
            onClick={handleOpenCalendarSafe}
            className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-natural bg-surface hover:bg-subtle text-xs sm:text-sm font-semibold text-primary-natural inline-flex items-center gap-1.5"
          >
            <CalendarIcon className="w-4 h-4 text-accent shrink-0" />
            <span>{t.diary.calendarBtn}</span>
          </button>
          <button
            type="button"
            data-testid="diary-save-btn"
            onClick={() => persistCurrentEntry(true)}
            disabled={saveStatus === 'saving'}
            className="min-h-[42px] px-4 py-1.5 rounded-xl btn-accent text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Save className="w-4 h-4 shrink-0" />
            )}
            <span>{t.diary.saveBtn}</span>
          </button>
        </div>
      </div>

      {/* Realistic Physical Notebook Sheet */}
      <article
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="diary-notebook-shell rounded-2xl border border-[#dfd2b8] dark:border-[#3b3428] overflow-hidden"
      >
        <div
          key={`${effectiveDate}-${currentPage?.pageId ?? safePageIndex}`}
          className={`p-4 sm:p-8 space-y-4 ${pageAnimClass}`}
        >
          {/* Literary Top-of-Page Date Header & Unobtrusive Save State */}
          <header className="pb-3.5 border-b border-[#d9cab0] dark:border-[#3c3529] flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-diary-serif text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#7a684d] dark:text-[#b7a589]">
                {headerParts.weekday}
              </p>
              <h2
                data-testid="diary-date-heading"
                className="font-diary-serif text-xl sm:text-2xl font-bold text-[#2b2419] dark:text-[#f2eadb] mt-0.5 leading-snug"
              >
                {headerParts.dateLine}
              </h2>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span
                data-testid="diary-page-indicator"
                className="font-diary-serif text-xs sm:text-sm font-semibold text-[#6e5e46] dark:text-[#baa98f]"
              >
                {t.diary.pageOf} {safePageIndex + 1} {t.diary.ofWord} {pages.length}
              </span>

              <span
                role="status"
                aria-live="polite"
                data-testid="diary-save-status"
                className={`text-xs font-medium inline-flex items-center gap-1 ${
                  saveStatus === 'error'
                    ? 'text-rose-700 dark:text-rose-300'
                    : saveStatus === 'offline_draft'
                      ? 'text-amber-800 dark:text-amber-300'
                      : saveStatus === 'saved'
                        ? 'text-[#1f4e3d] dark:text-[#86c7ab]'
                        : 'text-[#7b6b53] dark:text-[#a89b84]'
                }`}
              >
                {saveStatus === 'saving' && (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{t.diary.statusSaving}</span>
                  </>
                )}
                {saveStatus === 'saved' && (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.diary.statusSaved}</span>
                  </>
                )}
                {saveStatus === 'unsaved' && <span>{t.diary.statusUnsaved}</span>}
                {saveStatus === 'offline_draft' && (
                  <>
                    <WifiOff className="w-3 h-3" />
                    <span>{t.diary.statusOfflineDraft}</span>
                  </>
                )}
                {saveStatus === 'error' && (
                  <>
                    <AlertTriangle className="w-3 h-3" />
                    <span>{t.diary.statusError}</span>
                  </>
                )}
              </span>
            </div>
          </header>

          {/* Optional Entry Title */}
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder={t.diary.titlePlaceholder}
            aria-label={t.diary.titlePlaceholder}
            maxLength={140}
            className="w-full bg-transparent border-b border-dashed border-[#d8c9ae] dark:border-[#3c3529] pb-2 font-diary-serif text-base sm:text-xl font-semibold text-[#2b2419] dark:text-[#f2eadb] placeholder:text-[#9c8c72] dark:placeholder:text-[#7c705d] focus:outline-none focus:border-[#1f4e3d]"
          />

          {/* Lightweight Formatting Helpers */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertFormatSnippet('heading')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#dfd2b8] dark:border-[#3d362b] bg-[#f4ead5]/70 dark:bg-[#2a251d] hover:opacity-90 text-xs font-semibold text-[#4f4230] dark:text-[#d7ccb8] inline-flex items-center gap-1"
              >
                <Heading2 className="w-3.5 h-3.5" />
                <span>{t.diary.formatHeading}</span>
              </button>
              <button
                type="button"
                onClick={() => insertFormatSnippet('bullet')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#dfd2b8] dark:border-[#3d362b] bg-[#f4ead5]/70 dark:bg-[#2a251d] hover:opacity-90 text-xs font-semibold text-[#4f4230] dark:text-[#d7ccb8] inline-flex items-center gap-1"
              >
                <List className="w-3.5 h-3.5" />
                <span>{t.diary.formatBullet}</span>
              </button>
              <button
                type="button"
                onClick={() => insertFormatSnippet('time')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#dfd2b8] dark:border-[#3d362b] bg-[#f4ead5]/70 dark:bg-[#2a251d] hover:opacity-90 text-xs font-semibold text-[#4f4230] dark:text-[#d7ccb8] inline-flex items-center gap-1"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{t.diary.formatTime}</span>
              </button>
            </div>

            {pages.length > 1 && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label={t.diary.deletePage}
                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.diary.deletePage}</span>
              </button>
            )}
          </div>

          {/* Ruled Parchment Writing Area */}
          <textarea
            ref={textareaRef}
            data-testid="diary-page-textarea"
            value={currentPage?.content ?? ''}
            onChange={(e) => handlePageContentChange(e.target.value)}
            placeholder={t.diary.writingPlaceholder}
            aria-label={t.diary.writingPlaceholder}
            rows={11}
            className="diary-ruled-area w-full min-h-[360px] sm:min-h-[432px] resize-y px-1 py-1 text-base sm:text-lg text-[#262018] dark:text-[#efe7d8] placeholder:text-[#9c8c72] dark:placeholder:text-[#7c705d] focus:outline-none"
          />
        </div>

        {/* Multi-Page Navigation Footer */}
        <footer className="px-4 sm:px-8 py-3.5 border-t border-[#d9cab0] dark:border-[#3c3529] bg-[#f2e8d4]/80 dark:bg-[#1c1914]/90 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="diary-prev-page-btn"
              disabled={safePageIndex === 0}
              onClick={() => goToPage(safePageIndex - 1, 'prev')}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#d6c6a9] dark:border-[#3f372b] bg-[#faf4e8] dark:bg-[#26221b] text-xs sm:text-sm font-semibold text-[#332a1e] dark:text-[#e6dccb] inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.diary.prevPage}</span>
            </button>

            <button
              type="button"
              data-testid="diary-next-page-btn"
              disabled={safePageIndex >= pages.length - 1}
              onClick={() => goToPage(safePageIndex + 1, 'next')}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#d6c6a9] dark:border-[#3f372b] bg-[#faf4e8] dark:bg-[#26221b] text-xs sm:text-sm font-semibold text-[#332a1e] dark:text-[#e6dccb] inline-flex items-center gap-1 disabled:opacity-40"
            >
              <span className="hidden sm:inline">{t.diary.nextPage}</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <button
            type="button"
            data-testid="diary-add-page-btn"
            disabled={pages.length >= MAX_DIARY_PAGES}
            onClick={handleAddPage}
            className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#1f4e3d]/35 bg-[#e6efe9] dark:bg-[#1e352b] text-[#1f4e3d] dark:text-[#98d4ba] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-40"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.diary.addPage}</span>
          </button>
        </footer>
      </article>

      {/* Subtle Privacy & Swipe Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-secondary-natural">
        <p className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>{t.diary.privacyNote}</span>
        </p>
        {pages.length > 1 && (
          <p className="sm:hidden text-[11px] opacity-80">{t.diary.swipeHint}</p>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={t.diary.deletePageConfirmTitle}
        body={t.diary.deletePageConfirmBody}
        confirmLabel={t.diary.deletePage}
        onConfirm={handleConfirmDeletePage}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
