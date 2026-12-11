import React, { useMemo, useState } from 'react';
import { Check, Flame, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { calculateHabitStreak } from '../../lib/calculations/coreMath';
import { formatShortDate, getLastNDates } from '../../lib/dates/dateUtils';
import type { HabitFrequency, HabitItem } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const HabitsView: React.FC = () => {
  const { language, t } = useLanguage();
  const {
    todayStr,
    profile,
    habits,
    habitLogs,
    saveHabit,
    updateHabit,
    deleteHabit,
    toggleHabitLog,
    showToast,
  } = useLifeOS();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [targetLabel, setTargetLabel] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HabitItem | null>(null);
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);

  const last7Dates = useMemo(() => getLastNDates(todayStr, 7), [todayStr]);

  const habitRows = useMemo(
    () =>
      habits.map((h) => ({
        habit: h,
        stats: calculateHabitStreak(h, habitLogs, todayStr),
      })),
    [habits, habitLogs, todayStr],
  );

  const isDateDone = (habitId: string, date: string) =>
    habitLogs.some((l) => l.habitId === habitId && l.date === date && l.completed);

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await saveHabit({
      name: name.trim().slice(0, 120),
      description: description.trim().slice(0, 500) || undefined,
      frequency,
      targetLabel: targetLabel.trim().slice(0, 80) || undefined,
      reminderTime: reminderTime || undefined,
      startDate: todayStr,
      active: true,
    });
    setName('');
    setDescription('');
    setTargetLabel('');
    setReminderTime('');
    setModalOpen(false);
    showToast(t.app.saved);
  };

  const handleToggleToday = async (habitId: string, currentlyDone: boolean) => {
    await toggleHabitLog(habitId, todayStr, !currentlyDone);
    if (!currentlyDone) {
      setJustCompletedId(habitId);
      window.setTimeout(() => setJustCompletedId((cur) => (cur === habitId ? null : cur)), 650);
    }
    showToast(t.app.saved);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary-natural">
            {t.habits.title}
          </h1>
          <p className="mt-1 text-sm text-secondary-natural">{t.habits.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.habits.addHabit}</span>
        </button>
      </div>

      {habitRows.length === 0 ? (
        <div className="rounded-2xl border border-natural bg-surface p-10 text-center">
          <p className="text-base text-secondary-natural">{t.habits.emptyHabits}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {habitRows.map(({ habit, stats }) => {
            const isPopping = justCompletedId === habit.id && !profile.reducedMotion;
            return (
              <article
                key={habit.id}
                className={`rounded-2xl border border-natural bg-surface p-5 shadow-xs ${
                  !habit.active ? 'opacity-70' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-lg font-bold text-primary-natural">
                        {habit.name}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 text-sm font-bold text-streak tabular-nums ${
                          isPopping ? 'animate-streak-pop' : ''
                        }`}
                      >
                        <Flame className="w-4 h-4 fill-current shrink-0" />
                        <span>
                          {stats.currentStreak}{' '}
                          {stats.currentStreak === 1
                            ? t.habits.daySingular
                            : t.habits.dayPlural}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-secondary-natural">
                      {t.habits.frequencies[habit.frequency]}
                      {habit.targetLabel ? ` · ${habit.targetLabel}` : ''}
                      {' · '}
                      {habit.active ? t.habits.activeLabel : t.habits.pausedLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!habit.active}
                      onClick={() => handleToggleToday(habit.id, stats.completedToday)}
                      className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all active:scale-[0.97] disabled:opacity-40 ${
                        stats.completedToday
                          ? 'bg-accent-soft text-accent border border-natural'
                          : 'btn-accent'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {stats.completedToday ? t.habits.completedToday : t.habits.markDoneToday}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await updateHabit(habit.id, { active: !habit.active });
                        showToast(t.app.saved);
                      }}
                      aria-label={habit.active ? t.habits.pause : t.habits.resume}
                      className="min-h-[46px] px-3 rounded-xl border border-natural bg-subtle text-xs font-medium inline-flex items-center gap-1.5 text-primary-natural"
                    >
                      {habit.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>{habit.active ? t.habits.pause : t.habits.resume}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(habit)}
                      aria-label={`${t.app.delete}: ${habit.name}`}
                      className="min-h-[46px] min-w-[46px] rounded-xl text-secondary-natural hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Clear Streak Metrics: Current Streak, Best Streak, Total Completed Days */}
                <div className="mt-4 pt-4 border-t border-natural grid grid-cols-3 gap-3 text-sm tabular-nums">
                  <div>
                    <p className="text-xs text-secondary-natural">{t.habits.currentStreak}</p>
                    <p className="mt-1 font-mono-num text-lg font-bold inline-flex items-center gap-1 text-streak">
                      <Flame className="w-4 h-4 fill-current shrink-0" />
                      <span>
                        {stats.currentStreak}{' '}
                        <span className="font-sans text-xs font-medium text-secondary-natural">
                          {stats.currentStreak === 1 ? t.habits.daySingular : t.habits.dayPlural}
                        </span>
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-secondary-natural">{t.habits.bestStreak}</p>
                    <p className="mt-1 font-mono-num text-lg font-bold text-primary-natural">
                      {stats.longestStreak}{' '}
                      <span className="font-sans text-xs font-medium text-secondary-natural">
                        {stats.longestStreak === 1 ? t.habits.daySingular : t.habits.dayPlural}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-secondary-natural">{t.habits.totalCompletedDays}</p>
                    <p className="mt-1 font-mono-num text-lg font-bold text-primary-natural">
                      {stats.totalCompletions}
                    </p>
                  </div>
                </div>

                {/* Last 7 Days Toggle Strip */}
                <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
                  {last7Dates.map((d) => {
                    const done = isDateDone(habit.id, d);
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={!habit.active}
                        onClick={async () => {
                          await toggleHabitLog(habit.id, d, !done);
                          showToast(t.app.saved);
                        }}
                        className={`min-h-[46px] min-w-[60px] px-2 py-1.5 rounded-xl border text-xs font-medium flex flex-col items-center justify-center transition-colors ${
                          done
                            ? 'btn-accent border-transparent'
                            : 'border-natural bg-subtle text-secondary-natural hover:text-primary-natural'
                        }`}
                      >
                        <span>{formatShortDate(d, language)}</span>
                        <span className="mt-0.5">{done ? '✓' : '·'}</span>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Habit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t.habits.addHabit}
        >
          <form
            onSubmit={handleAddHabit}
            className="w-full max-w-md rounded-2xl bg-surface border border-natural p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-primary-natural">
                {t.habits.addHabit}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t.app.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-secondary-natural"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block text-sm font-medium text-primary-natural">
              {t.habits.habitName}
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.habits.habitNamePlaceholder}
                className="mt-1 w-full min-h-[46px] px-3.5 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
              />
            </label>

            <label className="block text-sm font-medium text-primary-natural">
              {t.habits.frequency}
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
              >
                {(['daily', 'weekdays', 'weekends', 'weekly'] as HabitFrequency[]).map((f) => (
                  <option key={f} value={f}>
                    {t.habits.frequencies[f]}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-primary-natural">
                {t.habits.targetLabel}
                <input
                  type="text"
                  value={targetLabel}
                  onChange={(e) => setTargetLabel(e.target.value)}
                  placeholder={t.habits.targetPlaceholder}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
                />
              </label>
              <label className="block text-sm font-medium text-primary-natural">
                {t.habits.reminderTime}
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
                />
              </label>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-natural text-sm font-medium text-primary-natural"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold"
              >
                {t.app.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteHabit(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
