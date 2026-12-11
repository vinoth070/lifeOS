import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mic,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { calculateDailyTaskProgress } from '../../lib/calculations/coreMath';
import { addDays, formatReadableDate } from '../../lib/dates/dateUtils';
import type { TaskCategory, TaskItem, TaskStatus } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface TodayViewProps {
  onOpenVoiceModal: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onOpenVoiceModal }) => {
  const { language, t } = useLanguage();
  const { todayStr, profile, tasks, saveTask, updateTask, deleteTask, showToast } = useLifeOS();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('personal');
  const [quickIsExtra, setQuickIsExtra] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [carryTask, setCarryTask] = useState<TaskItem | null>(null);
  const [carryDate, setCarryDate] = useState(addDays(todayStr, 1));
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

  // Smooth in-place checkmark completion choreography state
  const [completingIds, setCompletingIds] = useState<Record<string, boolean>>({});
  const [recentlyCompletedIds, setRecentlyCompletedIds] = useState<Record<string, boolean>>({});
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timerId of timersRef.current) {
        window.clearTimeout(timerId);
      }
      timersRef.current = [];
    };
  }, []);

  const dayTasks = useMemo(
    () =>
      tasks
        .filter((item) => item.plannedDate === selectedDate)
        .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99')),
    [tasks, selectedDate],
  );

  const progress = useMemo(() => calculateDailyTaskProgress(dayTasks), [dayTasks]);

  const plannedRemaining = dayTasks.filter(
    (item) => !item.isExtra && (item.status === 'pending' || item.status === 'in_progress' || item.status === 'partial'),
  );
  const plannedCompleted = dayTasks.filter((item) => !item.isExtra && item.status === 'completed');
  const extraAchievements = dayTasks.filter((item) => item.isExtra && item.status !== 'cancelled');
  const skippedOrCancelled = dayTasks.filter(
    (item) => item.status === 'skipped' || item.status === 'cancelled',
  );

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) {
      setValidationError(t.tasks.validationTitleRequired);
      return;
    }
    setValidationError(null);
    await saveTask({
      title: quickTitle.trim().slice(0, 200),
      category: quickCategory,
      priority: 'medium',
      plannedDate: selectedDate,
      startTime: quickTime || undefined,
      status: quickIsExtra ? 'completed' : 'pending',
      isExtra: quickIsExtra,
      completedAt: quickIsExtra ? new Date().toTimeString().slice(0, 5) : undefined,
      recurrence: 'none',
    });
    setQuickTitle('');
    setQuickTime('');
    setQuickIsExtra(false);
    showToast(t.app.saved);
  };

  const handleStatusChange = async (task: TaskItem, nextStatus: TaskStatus) => {
    // Play smooth in-place checkmark draw before moving the task into the Completed list
    const wantsAnimation =
      nextStatus === 'completed' &&
      task.status !== 'completed' &&
      !profile.reducedMotion &&
      !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (wantsAnimation) {
      if (completingIds[task.id]) return;
      setCompletingIds((prev) => ({ ...prev, [task.id]: true }));

      const commitTimer = window.setTimeout(async () => {
        try {
          await updateTask(task.id, {
            status: 'completed',
            completedAt: new Date().toTimeString().slice(0, 5),
          });
          setRecentlyCompletedIds((prev) => ({ ...prev, [task.id]: true }));
          const clearRecentTimer = window.setTimeout(() => {
            setRecentlyCompletedIds((prev) => {
              const next = { ...prev };
              delete next[task.id];
              return next;
            });
          }, 550);
          timersRef.current.push(clearRecentTimer);
          showToast(t.app.saved);
        } finally {
          setCompletingIds((prev) => {
            const next = { ...prev };
            delete next[task.id];
            return next;
          });
        }
      }, 320);

      timersRef.current.push(commitTimer);
      return;
    }

    await updateTask(task.id, {
      status: nextStatus,
      completedAt:
        nextStatus === 'completed' ? new Date().toTimeString().slice(0, 5) : task.completedAt,
    });
    showToast(t.app.saved);
  };

  const handleConfirmCarryForward = async () => {
    if (!carryTask) return;
    // Preserve original task history untouched (mark note / keep original status), create new occurrence on target date
    await saveTask({
      title: carryTask.title,
      description: carryTask.description,
      category: carryTask.category,
      priority: carryTask.priority,
      plannedDate: carryDate,
      startTime: carryTask.startTime,
      endTime: carryTask.endTime,
      estimatedMinutes: carryTask.estimatedMinutes,
      reminderTime: carryTask.reminderTime,
      status: 'pending',
      isExtra: false,
      notes: carryTask.notes,
      recurrence: carryTask.recurrence || 'none',
      carriedFromTaskId: carryTask.id,
    });
    setCarryTask(null);
    showToast(t.tasks.carryForwardSuccess);
  };

  const renderTaskRow = (task: TaskItem) => {
    const isCompleting = Boolean(completingIds[task.id]);
    const isRecentlyCompleted = Boolean(recentlyCompletedIds[task.id]);
    const isDone = task.status === 'completed';
    const showChecked = isDone || isCompleting;

    return (
      <li
        key={task.id}
        data-testid={`today-task-row-${task.id}`}
        data-completing={isCompleting ? 'true' : 'false'}
        className={`py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200 ${
          isCompleting
            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
        } ${isRecentlyCompleted && !profile.reducedMotion ? 'animate-task-settle' : ''}`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            data-testid={`today-task-toggle-${task.id}`}
            onClick={() => handleStatusChange(task, isDone ? 'pending' : 'completed')}
            aria-label={`${isDone ? t.tasks.markPending : t.tasks.markCompleted}: ${task.title}`}
            aria-pressed={showChecked}
            className="relative -ml-1 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] active:scale-95 transition-transform"
          >
            {isCompleting && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute w-8 h-8 rounded-xl border-2 border-emerald-500/70 animate-check-ring"
              />
            )}
            <span
              className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-colors duration-200 ${
                showChecked
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-transparent text-transparent hover:border-emerald-600/70'
              } ${isCompleting ? 'animate-check-pop' : ''}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="w-4 h-4"
              >
                <path
                  d="M5 13l4 4L19 7"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={
                    isCompleting
                      ? 'animate-check-draw'
                      : showChecked
                        ? 'opacity-100'
                        : 'opacity-0'
                  }
                />
              </svg>
            </span>
          </button>

          <div className="min-w-0 pt-1">
            <p
              className={`text-sm sm:text-base font-medium leading-snug transition-all duration-200 ${
                showChecked
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {task.title}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.tasks.categories[task.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{t.tasks.priorities[task.priority]}</span>
              <span aria-hidden="true">·</span>
              <span>{t.tasks.statuses[task.status]}</span>
              {task.startTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {task.startTime}
                  </span>
                </>
              )}
              {task.completedAt && isDone && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                    ✓ {task.completedAt}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 pl-12 sm:pl-0">
          {!isDone && (
            <button
              type="button"
              onClick={() => handleStatusChange(task, 'partial')}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {t.tasks.markPartial}
            </button>
          )}
          {!isDone && !task.isExtra && (
            <button
              type="button"
              onClick={() => {
                setCarryTask(task);
                setCarryDate(addDays(selectedDate, 1));
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-accent hover:bg-accent-soft inline-flex items-center gap-1"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>{t.tasks.carryForward}</span>
            </button>
          )}
          {task.status !== 'skipped' && !isDone && (
            <button
              type="button"
              onClick={() => handleStatusChange(task, 'skipped')}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {t.tasks.markSkipped}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteTarget(task)}
            aria-label={`${t.app.delete}: ${task.title}`}
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.tasks.todayTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {formatReadableDate(selectedDate, language)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            aria-label={t.app.yesterday}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date"
            aria-label={t.tasks.plannedDate}
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-mono-num"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            aria-label={t.app.tomorrow}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="min-h-[44px] px-3.5 rounded-xl bg-accent-soft text-accent text-sm font-semibold"
            >
              {t.app.today}
            </button>
          )}
        </div>
      </div>

      {/* Progress Meter Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.dashboard.dailyCompletion}</p>
            <p className="mt-1 font-mono-num text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
              {progress.completionPercent}%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm tabular-nums">
            <span>
              {t.dashboard.tasksCompleted}:{' '}
              <strong className="font-mono-num">
                {progress.completedPlanned}/{progress.activePlannedTotal}
              </strong>
            </span>
            <span>
              {t.dashboard.extraDone}:{' '}
              <strong className="font-mono-num text-accent">+{progress.extraCompleted}</strong>
            </span>
          </div>
        </div>
        <div className="mt-4 h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progress.completionPercent}%`,
              backgroundColor: 'var(--accent-primary)',
            }}
          />
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {t.tasks.formulaNote}
        </p>
      </section>

      {/* Quick Add Planned Task or Extra Achievement */}
      <form
        onSubmit={handleQuickAdd}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setQuickIsExtra(false)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                !quickIsExtra
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.tasks.addNewTask}
            </button>
            <button
              type="button"
              onClick={() => setQuickIsExtra(true)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                quickIsExtra
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.tasks.addExtraTask}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenVoiceModal}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-accent-soft text-accent text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Mic className="w-4 h-4" />
            <span>{t.app.voiceShortcut}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={t.tasks.taskTitlePlaceholder}
            aria-label={t.tasks.taskTitle}
            className="sm:col-span-6 min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40"
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as TaskCategory)}
            aria-label={t.tasks.category}
            className="sm:col-span-3 min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            {(Object.keys(t.tasks.categories) as TaskCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {t.tasks.categories[cat]}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={quickTime}
            onChange={(e) => setQuickTime(e.target.value)}
            aria-label={t.tasks.startTime}
            className="sm:col-span-3 min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
          />
        </div>

        {validationError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {validationError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{quickIsExtra ? t.tasks.addExtraTask : t.app.add}</span>
          </button>
        </div>
      </form>

      {/* Task Sections A, B, C, D */}
      {dayTasks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-base text-slate-600 dark:text-slate-300">{t.tasks.emptyToday}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {plannedRemaining.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base font-bold">
                  {t.tasks.sectionPlannedIncomplete}
                </h2>
                <span className="font-mono-num text-xs text-slate-500">{plannedRemaining.length}</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {plannedRemaining.map(renderTaskRow)}
              </ul>
            </section>
          )}

          {plannedCompleted.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {t.tasks.sectionPlannedCompleted}
                </h2>
                <span className="font-mono-num text-xs text-slate-500">{plannedCompleted.length}</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {plannedCompleted.map(renderTaskRow)}
              </ul>
            </section>
          )}

          {extraAchievements.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base font-bold inline-flex items-center gap-2 text-accent">
                  <Sparkles className="w-4 h-4" />
                  <span>{t.tasks.sectionExtraAchievements}</span>
                </h2>
                <span className="font-mono-num text-xs text-slate-500">{extraAchievements.length}</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {extraAchievements.map(renderTaskRow)}
              </ul>
            </section>
          )}

          {skippedOrCancelled.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-500">
                  {t.tasks.sectionCancelled}
                </h2>
                <span className="font-mono-num text-xs text-slate-500">{skippedOrCancelled.length}</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {skippedOrCancelled.map(renderTaskRow)}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Carry Forward Modal */}
      {carryTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t.tasks.carryForwardTitle}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.tasks.carryForwardTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {t.tasks.carryForwardBody}
            </p>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {carryTask.title}
            </p>
            <label className="block mt-4 text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.tasks.plannedDate}
              <input
                type="date"
                value={carryDate}
                onChange={(e) => setCarryDate(e.target.value)}
                className="mt-1.5 w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCarryTask(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                {t.app.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmCarryForward}
                className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold"
              >
                {t.tasks.carryForward}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteTask(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
