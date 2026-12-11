import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { formatINR } from '../../lib/calculations/coreMath';
import {
  addDays,
  formatReadableDate,
  getLastNDates,
  getMonthCalendarGrid,
  getMonthName,
  getWeekdayNames,
} from '../../lib/dates/dateUtils';

export const CalendarView: React.FC = () => {
  const { language, t } = useLanguage();
  const {
    todayStr,
    tasks,
    habits,
    habitLogs,
    foodLogs,
    fitnessLogs,
    expenses,
    reflections,
    goals,
    notes,
  } = useLifeOS();

  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [year, setYear] = useState(() => Number(todayStr.slice(0, 4)));
  const [monthIdx, setMonthIdx] = useState(() => Number(todayStr.slice(5, 7)) - 1);
  const [searchQuery, setSearchQuery] = useState('');

  const weekdays = getWeekdayNames(language, true);
  const gridCells = useMemo(() => getMonthCalendarGrid(year, monthIdx), [year, monthIdx]);
  const weekDates = useMemo(() => getLastNDates(selectedDate, 7), [selectedDate]);

  // Index dates that have at least one record for fast calendar markers
  const activeDateSet = useMemo(() => {
    const s = new Set<string>();
    tasks.forEach((x) => s.add(x.plannedDate));
    habitLogs.forEach((x) => x.completed && s.add(x.date));
    foodLogs.forEach((x) => s.add(x.date));
    fitnessLogs.forEach((x) => s.add(x.date));
    expenses.forEach((x) => s.add(x.date));
    reflections.forEach((x) => s.add(x.date));
    return s;
  }, [tasks, habitLogs, foodLogs, fitnessLogs, expenses, reflections]);

  // Actual historical records for selectedDate
  const dateRecords = useMemo(() => {
    const dTasks = tasks.filter((x) => x.plannedDate === selectedDate);
    const dHabitLogs = habitLogs.filter((x) => x.date === selectedDate && x.completed);
    const dFood = foodLogs.filter((x) => x.date === selectedDate);
    const dFit = fitnessLogs.filter((x) => x.date === selectedDate);
    const dExp = expenses.filter((x) => x.date === selectedDate);
    const dRef = reflections.filter((x) => x.date === selectedDate);
    const totalCount =
      dTasks.length + dHabitLogs.length + dFood.length + dFit.length + dExp.length + dRef.length;
    return { dTasks, dHabitLogs, dFood, dFit, dExp, dRef, totalCount };
  }, [selectedDate, tasks, habitLogs, foodLogs, fitnessLogs, expenses, reflections]);

  // Global searchable life history
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; kind: string; title: string; date?: string; detail?: string }[] = [];

    tasks.forEach((x) => {
      if (x.title.toLowerCase().includes(q) || (x.notes || '').toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.nav.planner, title: x.title, date: x.plannedDate, detail: t.tasks.statuses[x.status] });
      }
    });
    expenses.forEach((x) => {
      if (x.description.toLowerCase().includes(q) || (x.notes || '').toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.nav.expenses, title: x.description, date: x.date, detail: formatINR(x.amountPaise) });
      }
    });
    foodLogs.forEach((x) => {
      if (x.foodName.toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.nav.nutrition, title: x.foodName, date: x.date, detail: `${x.calories} ${t.nutrition.kcal}` });
      }
    });
    reflections.forEach((x) => {
      const joined = `${x.wentWell || ''} ${x.mistakesNoticed || ''} ${x.learned || ''} ${x.gratefulFor || ''}`;
      if (joined.toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.nav.reflection, title: x.wentWell || x.learned || x.date, date: x.date });
      }
    });
    goals.forEach((x) => {
      if (x.title.toLowerCase().includes(q) || (x.description || '').toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.tools.tabs.goals, title: x.title, date: x.targetDate, detail: `${x.progress}%` });
      }
    });
    notes.forEach((x) => {
      if (x.title.toLowerCase().includes(q) || (x.content || '').toLowerCase().includes(q)) {
        results.push({ id: x.id, kind: t.nav.tools, title: x.title, date: x.date });
      }
    });

    return results.slice(0, 40);
  }, [searchQuery, tasks, expenses, foodLogs, reflections, goals, notes, t]);

  const shiftMonth = (delta: number) => {
    let nextMonth = monthIdx + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonthIdx(nextMonth);
    setYear(nextYear);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.calendar.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.calendar.subtitle}</p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start sm:self-auto">
          {(['daily', 'weekly', 'monthly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                viewMode === m
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m === 'daily' ? t.calendar.dailyView : m === 'weekly' ? t.calendar.weeklyView : t.calendar.monthlyView}
            </button>
          ))}
        </div>
      </div>

      {/* Global Searchable Life History */}
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.calendar.searchPlaceholder}
          aria-label={t.calendar.searchPlaceholder}
          className="w-full min-h-[48px] pl-12 pr-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      {searchQuery.trim() && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-display text-base font-bold">
            {t.calendar.searchResults} ({searchResults.length})
          </h2>
          {searchResults.length === 0 ? (
            <p className="text-sm text-slate-500">{t.app.noDataYet}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {searchResults.map((r) => (
                <li key={`${r.kind}_${r.id}`} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.kind}
                      {r.date ? ` · ${r.date}` : ''}
                      {r.detail ? ` · ${r.detail}` : ''}
                    </p>
                  </div>
                  {r.date && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(r.date!);
                        setSearchQuery('');
                      }}
                      className="text-xs font-semibold text-accent hover:underline shrink-0"
                    >
                      {r.date}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Calendar Grid (Monthly or Weekly) */}
      {viewMode === 'monthly' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="font-display text-lg font-bold">
              {getMonthName(monthIdx, language)} {year}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 mb-2">
            {weekdays.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {gridCells.map((cell) => {
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              const hasRecords = activeDateSet.has(cell.dateStr);
              const dayNum = Number(cell.dateStr.slice(8, 10));
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center text-sm font-mono-num transition-colors ${
                    isSelected
                      ? 'btn-accent font-bold'
                      : isToday
                        ? 'bg-accent-soft text-accent font-bold'
                        : cell.inMonth
                          ? 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasRecords && (
                    <span
                      className={`mt-0.5 text-[10px] leading-none ${
                        isSelected ? 'text-white dark:text-slate-950' : 'text-accent'
                      }`}
                    >
                      •
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {viewMode === 'weekly' && (
        <div className="grid grid-cols-7 gap-2">
          {weekDates.map((d) => {
            const isSelected = d === selectedDate;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`min-h-[60px] rounded-2xl border p-2 flex flex-col items-center justify-center font-mono-num text-sm ${
                  isSelected
                    ? 'btn-accent border-transparent font-bold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <span className="text-xs opacity-80">{d.slice(5)}</span>
                {activeDateSet.has(d) && <span className="text-xs mt-0.5">•</span>}
              </button>
            );
          })}
        </div>
      )}

      {viewMode === 'daily' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono-num text-sm"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Selected Date Historical Snapshot */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <h2 className="font-display text-lg font-bold">
          {t.calendar.recordsForDate}: {formatReadableDate(selectedDate, language)}
        </h2>

        {dateRecords.totalCount === 0 ? (
          <p className="text-sm text-slate-500">{t.calendar.noRecordsForDate}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            {dateRecords.dTasks.length > 0 && (
              <div>
                <h3 className="font-semibold text-accent mb-2">{t.nav.planner} ({dateRecords.dTasks.length})</h3>
                <ul className="space-y-1.5">
                  {dateRecords.dTasks.map((tk) => (
                    <li key={tk.id} className="text-slate-700 dark:text-slate-200">
                      {tk.title} · <span className="text-xs text-slate-500">{t.tasks.statuses[tk.status]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {dateRecords.dHabitLogs.length > 0 && (
              <div>
                <h3 className="font-semibold text-accent mb-2">{t.nav.habits} ({dateRecords.dHabitLogs.length})</h3>
                <ul className="space-y-1.5">
                  {dateRecords.dHabitLogs.map((hl) => {
                    const hab = habits.find((h) => h.id === hl.habitId);
                    return (
                      <li key={hl.id} className="text-slate-700 dark:text-slate-200">
                        ✓ {hab ? hab.name : hl.habitId}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {dateRecords.dExp.length > 0 && (
              <div>
                <h3 className="font-semibold text-accent mb-2">{t.nav.expenses} ({dateRecords.dExp.length})</h3>
                <ul className="space-y-1.5">
                  {dateRecords.dExp.map((ex) => (
                    <li key={ex.id} className="flex justify-between gap-2 text-slate-700 dark:text-slate-200">
                      <span>{ex.description}</span>
                      <span className="font-mono-num font-semibold">
                        {ex.type === 'income' ? '+' : '-'}{formatINR(ex.amountPaise)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {dateRecords.dFood.length > 0 && (
              <div>
                <h3 className="font-semibold text-accent mb-2">{t.nav.nutrition} ({dateRecords.dFood.length})</h3>
                <ul className="space-y-1.5">
                  {dateRecords.dFood.map((fl) => (
                    <li key={fl.id} className="text-slate-700 dark:text-slate-200">
                      {fl.foodName} ({fl.quantity} {fl.unit}) · {fl.calories} {t.nutrition.kcal}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {dateRecords.dFit.length > 0 && (
              <div>
                <h3 className="font-semibold text-accent mb-2">{t.nav.fitness} ({dateRecords.dFit.length})</h3>
                <ul className="space-y-1.5">
                  {dateRecords.dFit.map((ft) => (
                    <li key={ft.id} className="text-slate-700 dark:text-slate-200">
                      {t.fitness.types[ft.activityType]}
                      {ft.steps ? ` · ${ft.steps} steps` : ''}
                      {ft.waterMl ? ` · ${ft.waterMl} ml` : ''}
                      {ft.sleepHours ? ` · ${ft.sleepHours}h` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {dateRecords.dRef.length > 0 && (
              <div className="md:col-span-2">
                <h3 className="font-semibold text-accent mb-2">{t.nav.reflection}</h3>
                {dateRecords.dRef.map((rf) => (
                  <p key={rf.id} className="text-slate-700 dark:text-slate-200">
                    {rf.wentWell || rf.learned || rf.gratefulFor}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
