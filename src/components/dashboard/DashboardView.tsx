import React, { useMemo, useState } from 'react';
import {
  CalendarArrowUp,
  Check,
  Flame,
  Mic,
  Plus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import {
  calculateDailyTaskProgress,
  calculateHabitStreak,
} from '../../lib/calculations/coreMath';
import {
  addDays,
  formatReadableDate,
  getHourInTimezone,
} from '../../lib/dates/dateUtils';
import type { NavSection, TaskItem } from '../../types/lifeos';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
  onOpenVoiceModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenVoiceModal,
}) => {
  const { language, t } = useLanguage();
  const {
    user,
    profile,
    todayStr,
    tasks,
    habits,
    habitLogs,
    saveTask,
    updateTask,
    showToast,
  } = useLifeOS();

  const [filterView, setFilterView] = useState<'all' | 'pending' | 'completed'>('all');
  const [addPanelOpen, setAddPanelOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [isExtraCompleted, setIsExtraCompleted] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const hour = getHourInTimezone(profile.timezone);
  const greetingText =
    hour < 12 ? t.greeting.morning : hour < 17 ? t.greeting.afternoon : t.greeting.evening;

  const displayName = (user?.displayName || profile.displayName || '').split(' ')[0];

  const todayTasks = useMemo(
    () =>
      tasks
        .filter((item) => item.plannedDate === todayStr && item.status !== 'cancelled')
        .sort((a, b) => {
          if (a.isExtra !== b.isExtra) return a.isExtra ? 1 : -1;
          return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
        }),
    [tasks, todayStr],
  );

  const plannedTasks = useMemo(
    () => todayTasks.filter((item) => !item.isExtra),
    [todayTasks],
  );

  const extraCompletedTasks = useMemo(
    () => todayTasks.filter((item) => item.isExtra && item.status === 'completed'),
    [todayTasks],
  );

  const taskProgress = useMemo(
    () => calculateDailyTaskProgress(tasks.filter((x) => x.plannedDate === todayStr)),
    [tasks, todayStr],
  );

  const visiblePlannedTasks = useMemo(() => {
    if (filterView === 'pending') {
      return plannedTasks.filter((x) => x.status !== 'completed');
    }
    if (filterView === 'completed') {
      return plannedTasks.filter((x) => x.status === 'completed');
    }
    return plannedTasks;
  }, [plannedTasks, filterView]);

  const bestActiveStreak = useMemo(() => {
    const activeHabits = habits.filter((h) => h.active);
    if (activeHabits.length === 0) return 0;
    return Math.max(
      ...activeHabits.map((h) => calculateHabitStreak(h, habitLogs, todayStr).currentStreak),
    );
  }, [habits, habitLogs, todayStr]);

  const remainingCount = Math.max(
    0,
    taskProgress.activePlannedTotal - taskProgress.completedPlanned,
  );

  const handleToggleComplete = async (task: TaskItem) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    await updateTask(task.id, {
      status: nextStatus,
      completedAt:
        nextStatus === 'completed'
          ? new Date().toTimeString().slice(0, 5)
          : undefined,
    });
    showToast(t.app.saved);
  };

  const handleMoveToTomorrow = async (task: TaskItem) => {
    const tomorrow = addDays(todayStr, 1);
    await saveTask({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      plannedDate: tomorrow,
      startTime: task.startTime,
      endTime: task.endTime,
      estimatedMinutes: task.estimatedMinutes,
      status: 'pending',
      isExtra: false,
      recurrence: 'none',
      carriedFromTaskId: task.id,
    });
    await updateTask(task.id, { status: 'skipped' });
    showToast(t.dashboard.movedToTomorrow);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTaskTitle.trim();
    if (!cleaned) {
      setValidationError(t.tasks.validationTitleRequired);
      return;
    }
    setValidationError(null);
    setSavingTask(true);
    try {
      await saveTask({
        title: cleaned.slice(0, 200),
        category: 'personal',
        priority: 'medium',
        plannedDate: todayStr,
        startTime: newTaskTime || undefined,
        status: isExtraCompleted ? 'completed' : 'pending',
        isExtra: isExtraCompleted,
        recurrence: 'none',
        completedAt: isExtraCompleted ? new Date().toTimeString().slice(0, 5) : undefined,
      });
      setNewTaskTitle('');
      setNewTaskTime('');
      setIsExtraCompleted(false);
      setAddPanelOpen(false);
      showToast(t.app.saved);
    } finally {
      setSavingTask(false);
    }
  };

  const handleSuggestionTap = async (label: string) => {
    setNewTaskTitle(label);
    setValidationError(null);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Top Calm Greeting Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-secondary-natural">
            {formatReadableDate(todayStr, language)}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural">
            {greetingText}
            {displayName ? `, ${displayName}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {bestActiveStreak > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-streak-soft text-streak text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <Flame className="w-4 h-4 fill-current shrink-0" />
              <span className="tabular-nums">
                {bestActiveStreak}{' '}
                {bestActiveStreak === 1 ? t.habits.daySingular : t.habits.dayPlural}
              </span>
            </button>
          )}
          <PWAInstallButton compact />
        </div>
      </section>

      {/* Main Focal Card: TODAY'S TASKS ("What should I do today?") */}
      <section
        aria-labelledby="home-todays-tasks-heading"
        className="rounded-2xl border border-natural bg-surface p-5 sm:p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="home-todays-tasks-heading"
              className="font-display text-xl sm:text-2xl font-bold text-primary-natural"
            >
              {t.dashboard.todaysTasks}
            </h2>
            <p className="mt-0.5 text-sm text-secondary-natural">
              {t.dashboard.whatShouldIDo}
            </p>
          </div>

          {/* Interactive View Filter */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-subtle self-start sm:self-auto">
            {(
              [
                { id: 'all', label: t.app.all },
                { id: 'pending', label: t.dashboard.viewPending },
                { id: 'completed', label: t.dashboard.viewCompleted },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterView(tab.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  filterView === tab.id
                    ? 'bg-surface text-primary-natural shadow-xs font-semibold'
                    : 'text-secondary-natural hover:text-primary-natural'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Simple Progress Indicator */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm tabular-nums">
            <span className="font-semibold text-primary-natural">
              {taskProgress.completedPlanned} {t.dashboard.progressOf}{' '}
              {taskProgress.activePlannedTotal} {t.dashboard.completedWord}
            </span>
            <span className="text-secondary-natural">
              {remainingCount} {t.dashboard.remainingWord}
            </span>
          </div>
          <div className="h-3 rounded-full bg-subtle overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: 'var(--accent-primary)' }}
              initial={false}
              animate={{ width: `${taskProgress.completionPercent}%` }}
              transition={{ duration: profile.reducedMotion ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          {taskProgress.activePlannedTotal > 0 && remainingCount === 0 && (
            <p className="text-sm font-medium text-accent pt-0.5">
              {t.dashboard.allDoneMessage}
            </p>
          )}
        </div>

        {/* Task Checklist */}
        {visiblePlannedTasks.length === 0 ? (
          <div className="rounded-xl bg-subtle p-6 text-center space-y-2">
            <p className="text-base text-secondary-natural">{t.tasks.emptyToday}</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {visiblePlannedTasks.map((task) => {
              const done = task.status === 'completed';
              return (
                <li
                  key={task.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(task)}
                    aria-pressed={done}
                    className="flex-1 min-w-0 min-h-[46px] flex items-center gap-3.5 text-left group"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white dark:text-[#0e1913]'
                          : 'border-stone-400 dark:border-stone-500 bg-surface group-hover:border-[var(--accent-primary)]'
                      }`}
                    >
                      {done && <Check className="w-4 h-4 stroke-[3]" />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-base sm:text-lg font-medium leading-snug ${
                          done
                            ? 'line-through text-secondary-natural'
                            : 'text-primary-natural'
                        }`}
                      >
                        {task.title}
                      </span>
                      {task.startTime && (
                        <span className="block text-xs text-secondary-natural font-mono-num mt-0.5">
                          {task.startTime}
                        </span>
                      )}
                    </span>
                  </button>

                  {!done && (
                    <button
                      type="button"
                      onClick={() => handleMoveToTomorrow(task)}
                      title={t.dashboard.moveToTomorrow}
                      aria-label={`${t.dashboard.moveToTomorrow}: ${task.title}`}
                      className="min-h-[40px] px-3 rounded-xl border border-natural bg-subtle hover:opacity-85 text-xs font-medium text-secondary-natural inline-flex items-center gap-1.5 shrink-0"
                    >
                      <CalendarArrowUp className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">{t.dashboard.moveToTomorrow}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Extra Completed Unplanned Tasks (shown quietly when present) */}
        {extraCompletedTasks.length > 0 && (
          <div className="pt-3 border-t border-natural space-y-2">
            <p className="text-xs font-semibold text-secondary-natural">
              {t.dashboard.extraDone} ({extraCompletedTasks.length})
            </p>
            <ul className="space-y-1.5">
              {extraCompletedTasks.map((item) => (
                <li
                  key={item.id}
                  className="text-sm text-secondary-natural flex items-center gap-2"
                >
                  <Check className="w-4 h-4 text-accent shrink-0" />
                  <span>{item.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary Focal CTA: + Add New Task */}
        {!addPanelOpen ? (
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setAddPanelOpen(true)}
              className="flex-1 min-h-[54px] px-5 py-3 rounded-xl btn-accent text-base font-semibold inline-flex items-center justify-center gap-2.5 shadow-xs transition-colors active:scale-[0.99]"
            >
              <Plus className="w-5 h-5 shrink-0" />
              <span>{t.dashboard.addNewTaskBig}</span>
            </button>

            <button
              type="button"
              onClick={onOpenVoiceModal}
              className="min-h-[54px] px-5 py-3 rounded-xl border border-natural bg-subtle hover:opacity-90 text-base font-semibold text-primary-natural inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Mic className="w-5 h-5 text-accent shrink-0" />
              <span>{t.dashboard.useVoiceBtn}</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleAddTask}
            className="pt-4 border-t border-natural space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-primary-natural">
                {t.dashboard.addNewTaskBig}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAddPanelOpen(false);
                  setValidationError(null);
                }}
                aria-label={t.app.close}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-secondary-natural hover:bg-subtle"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                autoFocus
                value={newTaskTitle}
                onChange={(e) => {
                  setNewTaskTitle(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={t.dashboard.typeTaskPlaceholder}
                aria-label={t.tasks.taskTitle}
                className="sm:col-span-8 min-h-[48px] px-4 rounded-xl border border-natural bg-canvas text-base text-primary-natural placeholder:text-secondary-natural focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              />
              <input
                type="time"
                value={newTaskTime}
                onChange={(e) => setNewTaskTime(e.target.value)}
                aria-label={t.tasks.startTime}
                className="sm:col-span-4 min-h-[48px] px-3.5 rounded-xl border border-natural bg-canvas text-base font-mono-num text-primary-natural"
              />
            </div>

            {/* Suggested Common Tasks */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-secondary-natural">
                {t.dashboard.suggestedTasksLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {t.dashboard.suggestedTasks.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestionTap(suggestion)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-natural bg-subtle hover:bg-accent-soft hover:text-accent text-xs sm:text-sm font-medium text-primary-natural transition-colors"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 min-h-[40px] text-sm text-secondary-natural cursor-pointer">
              <input
                type="checkbox"
                checked={isExtraCompleted}
                onChange={(e) => setIsExtraCompleted(e.target.checked)}
                className="w-5 h-5 rounded accent-[var(--accent-primary)]"
              />
              <span>{t.dashboard.addExtraDoneBtn}</span>
            </label>

            {validationError && (
              <p role="alert" className="text-sm text-rose-700 dark:text-rose-400 font-medium">
                {validationError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={savingTask}
                className="min-h-[48px] px-6 rounded-xl btn-accent text-base font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Check className="w-5 h-5" />
                <span>{t.app.save}</span>
              </button>
              <button
                type="button"
                onClick={onOpenVoiceModal}
                className="min-h-[48px] px-4 rounded-xl border border-natural bg-subtle text-sm font-semibold text-primary-natural inline-flex items-center gap-2"
              >
                <Mic className="w-4 h-4 text-accent" />
                <span>{t.dashboard.useVoiceBtn}</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
