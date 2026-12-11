import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  PenLine,
  Search,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import {
  formatReadableDate,
  getMonthCalendarGrid,
  getMonthName,
  getWeekdayNames,
} from '../../lib/dates/dateUtils';
import { filterDiaryEntries } from '../../lib/diary/diaryUtils';

interface DiaryCalendarViewProps {
  initialDate: string;
  onSelectDate: (entryDate: string) => void;
  onBackToNotebook: () => void;
}

export const DiaryCalendarView: React.FC<DiaryCalendarViewProps> = ({
  initialDate,
  onSelectDate,
  onBackToNotebook,
}) => {
  const { language, t } = useLanguage();
  const { diaryEntries, todayStr } = useLifeOS();

  const parsedInitial = useMemo(() => {
    const safe = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayStr;
    const [y, m] = safe.split('-').map(Number);
    return {
      dateStr: safe,
      year: y || 2026,
      monthIndex0: (m || 1) - 1,
    };
  }, [initialDate, todayStr]);

  const [viewYear, setViewYear] = useState(parsedInitial.year);
  const [viewMonth0, setViewMonth0] = useState(parsedInitial.monthIndex0);
  const [selectedDate, setSelectedDate] = useState(parsedInitial.dateStr);
  const [searchQuery, setSearchQuery] = useState('');

  const entryByDate = useMemo(() => {
    const map = new Map<string, (typeof diaryEntries)[number]>();
    for (const entry of diaryEntries) {
      map.set(entry.entryDate, entry);
    }
    return map;
  }, [diaryEntries]);

  const calendarCells = useMemo(
    () => getMonthCalendarGrid(viewYear, viewMonth0),
    [viewYear, viewMonth0],
  );

  const weekdaysShort = useMemo(() => getWeekdayNames(language, true), [language]);
  const monthLabel = getMonthName(viewMonth0, language);

  const selectedEntry = entryByDate.get(selectedDate) ?? null;

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return filterDiaryEntries(diaryEntries, searchQuery);
  }, [diaryEntries, searchQuery]);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(viewYear, viewMonth0 + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth0(d.getUTCMonth());
  };

  const shiftYear = (delta: number) => {
    setViewYear((y) => Math.max(1950, Math.min(2100, y + delta)));
  };

  const handleJumpToday = () => {
    const [y, m] = todayStr.split('-').map(Number);
    setViewYear(y);
    setViewMonth0(m - 1);
    setSelectedDate(todayStr);
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto" data-testid="diary-calendar-view">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural">
            {t.diary.calendarTitle}
          </h1>
          <p className="mt-1 text-sm text-secondary-natural">
            {t.diary.calendarSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToNotebook}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-natural bg-surface hover:bg-subtle text-sm font-semibold text-primary-natural inline-flex items-center gap-2 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.diary.backToNotebook}</span>
        </button>
      </div>

      {/* Search saved diary entries */}
      <div className="relative">
        <Search className="w-4 h-4 text-secondary-natural absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.diary.searchPlaceholder}
          aria-label={t.diary.searchPlaceholder}
          className="w-full min-h-[48px] pl-10 pr-10 rounded-2xl border border-natural bg-surface text-sm sm:text-base text-primary-natural placeholder:text-secondary-natural/75 focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/30"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={t.app.close}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-secondary-natural hover:bg-subtle"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Search Results List */}
      {searchQuery.trim().length > 0 && (
        <section className="rounded-2xl border border-natural bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary-natural">
              {t.calendar.searchResults} ({searchResults.length})
            </h2>
          </div>
          {searchResults.length === 0 ? (
            <p className="text-sm text-secondary-natural py-2">{t.diary.noEntryForDay}</p>
          ) : (
            <div className="space-y-2">
              {searchResults.map((entry) => {
                const snippet = entry.pages.find((p) => p.content.trim())?.content.trim() || '';
                const countLabel =
                  entry.pageCount === 1
                    ? `1 ${t.diary.pageSingularLabel}`
                    : `${entry.pageCount} ${t.diary.pagesCountLabel}`;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectDate(entry.entryDate)}
                    className="w-full text-left p-3.5 rounded-xl border border-natural bg-canvas/50 hover:bg-subtle transition-colors space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-primary-natural">
                        {formatReadableDate(entry.entryDate, language)}
                      </span>
                      <span className="text-xs font-medium text-accent">{countLabel}</span>
                    </div>
                    {entry.title && (
                      <p className="text-sm font-semibold text-primary-natural truncate">
                        {entry.title}
                      </p>
                    )}
                    {snippet && (
                      <p className="text-xs sm:text-sm text-secondary-natural line-clamp-2">
                        {snippet}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Monthly Calendar Card */}
      <section className="rounded-2xl border border-natural bg-surface p-4 sm:p-6 space-y-4">
        {/* Month & Year Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftYear(-1)}
              aria-label={t.diary.prevYear}
              title={t.diary.prevYear}
              className="min-h-[42px] min-w-[40px] rounded-xl border border-natural bg-subtle hover:opacity-90 flex items-center justify-center text-primary-natural"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label={t.diary.prevMonth}
              title={t.diary.prevMonth}
              className="min-h-[42px] min-w-[40px] rounded-xl border border-natural bg-subtle hover:opacity-90 flex items-center justify-center text-primary-natural"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="text-center min-w-0 px-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-primary-natural">
              {monthLabel} {viewYear}
            </h2>
            <p className="text-xs text-secondary-natural">
              {t.diary.savedEntriesCount}: <span className="font-mono-num font-semibold">{diaryEntries.length}</span>
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label={t.diary.nextMonth}
              title={t.diary.nextMonth}
              className="min-h-[42px] min-w-[40px] rounded-xl border border-natural bg-subtle hover:opacity-90 flex items-center justify-center text-primary-natural"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftYear(1)}
              aria-label={t.diary.nextYear}
              title={t.diary.nextYear}
              className="min-h-[42px] min-w-[40px] rounded-xl border border-natural bg-subtle hover:opacity-90 flex items-center justify-center text-primary-natural"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Jump to Today helper */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleJumpToday}
            className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft inline-flex items-center gap-1.5"
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{t.diary.todayBtn}</span>
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdaysShort.map((day) => (
            <div
              key={day}
              className="py-1.5 text-xs font-semibold text-secondary-natural truncate"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarCells.map(({ dateStr, inMonth }) => {
            const hasEntry = entryByDate.has(dateStr);
            const isSelected = selectedDate === dateStr;
            const isToday = dateStr === todayStr;
            const dayNum = Number(dateStr.slice(8, 10));

            return (
              <button
                key={dateStr}
                type="button"
                data-testid={`diary-cal-day-${dateStr}`}
                data-has-entry={hasEntry ? 'true' : 'false'}
                onClick={() => {
                  setSelectedDate(dateStr);
                  if (!inMonth) {
                    const [yy, mm] = dateStr.split('-').map(Number);
                    setViewYear(yy);
                    setViewMonth0(mm - 1);
                  }
                }}
                aria-label={formatReadableDate(dateStr, language)}
                aria-pressed={isSelected}
                className={`relative min-h-[46px] sm:min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors text-sm font-mono-num ${
                  isSelected
                    ? 'btn-accent font-bold shadow-xs'
                    : isToday
                      ? 'bg-accent-soft text-accent font-bold border border-[var(--accent-primary)]/40'
                      : inMonth
                        ? 'bg-canvas/55 hover:bg-subtle text-primary-natural'
                        : 'text-secondary-natural/45 hover:bg-subtle/60'
                }`}
              >
                <span>{dayNum}</span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasEntry
                      ? isSelected
                        ? 'bg-amber-200'
                        : 'bg-[var(--accent-primary)]'
                      : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Date Details / Empty State */}
      <section
        className="rounded-2xl border border-natural bg-surface p-5 space-y-4"
        data-testid="diary-calendar-selected-panel"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-diary-serif text-lg sm:text-xl font-bold text-primary-natural">
            {formatReadableDate(selectedDate, language)}
          </h3>
          {selectedEntry && (
            <span className="text-xs font-semibold text-accent bg-accent-soft px-2.5 py-1 rounded-lg">
              {selectedEntry.pageCount === 1
                ? `1 ${t.diary.pageSingularLabel}`
                : `${selectedEntry.pageCount} ${t.diary.pagesCountLabel}`}
            </span>
          )}
        </div>

        {selectedEntry ? (
          <div className="space-y-3">
            {selectedEntry.title && (
              <p className="text-base font-semibold text-primary-natural">
                {selectedEntry.title}
              </p>
            )}
            <p className="text-sm text-secondary-natural leading-relaxed line-clamp-3 whitespace-pre-line">
              {selectedEntry.pages[0]?.content || ''}
            </p>
            <button
              type="button"
              data-testid="diary-open-entry-btn"
              onClick={() => onSelectDate(selectedDate)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent text-sm sm:text-base font-semibold inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t.diary.openEntry}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3" data-testid="diary-calendar-empty-state">
            <p className="text-sm sm:text-base text-secondary-natural">
              {t.diary.noEntryForDay}
            </p>
            <button
              type="button"
              data-testid="diary-create-entry-btn"
              onClick={() => onSelectDate(selectedDate)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent text-sm sm:text-base font-semibold inline-flex items-center gap-2"
            >
              <PenLine className="w-4 h-4" />
              <span>{t.diary.createDiaryEntry}</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
