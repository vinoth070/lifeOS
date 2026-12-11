import React, { useMemo, useState } from 'react';
import { Activity, Droplets, Footprints, Moon, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { calculateFitnessDailySummary } from '../../lib/calculations/coreMath';
import { formatShortDate, getLastNDates } from '../../lib/dates/dateUtils';
import type { FitnessActivityType, FitnessLogEntry } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface FitnessViewProps {
  initialSubTab?: string;
}

export const FitnessView: React.FC<FitnessViewProps> = ({ initialSubTab }) => {
  const { language, t } = useLanguage();
  const { todayStr, profile, fitnessLogs, saveFitnessLog, deleteFitnessLog, showToast } = useLifeOS();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [activityType, setActivityType] = useState<FitnessActivityType>(
    initialSubTab === 'walking' ? 'walking' : 'walking',
  );
  const [steps, setSteps] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [source, setSource] = useState<'manual' | 'device'>('manual');
  const [notes, setNotes] = useState('');

  const [sleepHours, setSleepHours] = useState('7.5');
  const [bedtime, setBedtime] = useState('22:00');
  const [wakeTime, setWakeTime] = useState('05:30');
  const [deleteTarget, setDeleteTarget] = useState<FitnessLogEntry | null>(null);

  const dayLogs = useMemo(
    () => fitnessLogs.filter((f) => f.date === selectedDate),
    [fitnessLogs, selectedDate],
  );
  const summary = useMemo(() => calculateFitnessDailySummary(dayLogs), [dayLogs]);

  const weeklyData = useMemo(() => {
    const dates = getLastNDates(selectedDate, 7);
    return dates.map((d) => {
      const s = calculateFitnessDailySummary(fitnessLogs.filter((f) => f.date === d));
      return {
        date: formatShortDate(d, language),
        steps: s.totalSteps,
        waterL: Math.round((s.totalWaterMl / 1000) * 100) / 100,
      };
    });
  }, [fitnessLogs, selectedDate, language]);

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const stepsNum = Number(steps) || 0;
    const durNum = Number(durationMinutes) || 0;
    const distNum = Number(distanceKm) || 0;
    if (stepsNum <= 0 && durNum <= 0 && distNum <= 0) return;

    await saveFitnessLog({
      date: selectedDate,
      activityType,
      steps: stepsNum > 0 ? Math.round(stepsNum) : undefined,
      durationMinutes: durNum > 0 ? Math.round(durNum) : undefined,
      distanceKm: distNum > 0 ? Math.round(distNum * 100) / 100 : undefined,
      source,
      notes: notes.trim().slice(0, 500) || undefined,
    });
    setSteps('');
    setDurationMinutes('');
    setDistanceKm('');
    setNotes('');
    showToast(t.app.saved);
  };

  const handleAddWater = async (ml: number) => {
    await saveFitnessLog({
      date: selectedDate,
      activityType: 'water',
      waterMl: ml,
      source: 'manual',
    });
    showToast(t.app.saved);
  };

  const handleLogSleep = async (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Number(sleepHours);
    if (!hrs || hrs <= 0 || hrs > 24) return;
    await saveFitnessLog({
      date: selectedDate,
      activityType: 'sleep',
      sleepHours: Math.round(hrs * 10) / 10,
      sleepBedtime: bedtime || undefined,
      sleepWakeTime: wakeTime || undefined,
      source: 'manual',
    });
    showToast(t.app.saved);
  };

  const stepGoal = profile.dailyStepGoal || 6000;
  const waterGoal = profile.dailyWaterGoalMl || 2000;
  const stepPct = Math.min(100, Math.round((summary.totalSteps / stepGoal) * 100));
  const waterPct = Math.min(100, Math.round((summary.totalWaterMl / waterGoal) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.fitness.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.fitness.subtitle}</p>
        </div>
        <input
          type="date"
          aria-label={t.expenses.date}
          value={selectedDate}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-mono-num self-start sm:self-auto"
        />
      </div>

      {/* Gentle Medical Guidance Notice */}
      <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 px-4 py-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {t.fitness.medicalNotice}
      </p>

      {/* Daily Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.fitness.stepsToday}</span>
            <Footprints className="w-4 h-4 text-accent" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold">
            {summary.totalSteps.toLocaleString('en-IN')}
          </p>
          <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${stepPct}%`, backgroundColor: 'var(--accent-primary)' }} />
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t.fitness.goal}: {stepGoal.toLocaleString('en-IN')} ({stepPct}%)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.fitness.walkingTime}</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold">{summary.totalDurationMinutes}</p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {t.fitness.distance}: {summary.totalDistanceKm} km
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.fitness.waterToday}</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold">
            {(summary.totalWaterMl / 1000).toFixed(2).replace(/\.00$/, '')} {t.dashboard.litres}
          </p>
          <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-sky-500" style={{ width: `${waterPct}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.totalWaterMl} / {waterGoal} ml
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.fitness.sleepToday}</span>
            <Moon className="w-4 h-4 text-violet-600" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold">
            {summary.latestSleepHours > 0 ? `${summary.latestSleepHours}h` : '—'}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {t.fitness.goal}: {profile.dailySleepGoalHours}h
          </p>
        </div>
      </div>

      {/* Quick Water Controls + Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleLogActivity}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold">{t.fitness.logActivity}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              {t.fitness.activityType}
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as FitnessActivityType)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {(['walking', 'exercise', 'yoga', 'cycling', 'other'] as FitnessActivityType[]).map((at) => (
                  <option key={at} value={at}>
                    {t.fitness.types[at]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              {t.fitness.sourceLabel}
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as 'manual' | 'device')}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="manual">{t.fitness.sourceManual}</option>
                <option value="device">{t.fitness.sourceDevice}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm font-medium">
              {t.fitness.stepsCount}
              <input
                type="number"
                min="0"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder="3500"
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </label>
            <label className="block text-sm font-medium">
              {t.fitness.durationMinutes}
              <input
                type="number"
                min="0"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                placeholder="30"
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </label>
            <label className="block text-sm font-medium">
              {t.fitness.distanceKm}
              <input
                type="number"
                min="0"
                step="0.1"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="2.5"
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
              />
            </label>
          </div>

          <label className="block text-sm font-medium">
            {t.fitness.notes}
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </label>

          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.app.save}</span>
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          {/* Quick Water Panel */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="font-display text-base font-bold mb-3">{t.fitness.logWaterBtn}</h2>
            <div className="grid grid-cols-3 gap-2.5">
              {[200, 250, 500].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => handleAddWater(ml)}
                  className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-sm font-mono-num font-semibold text-sky-700 dark:text-sky-400"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </section>

          {/* Sleep Log Form */}
          <form
            onSubmit={handleLogSleep}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold">{t.fitness.logSleepBtn}</h2>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block text-xs font-medium">
                {t.fitness.sleepHours}
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="24"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  className="mt-1 w-full min-h-[42px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
              <label className="block text-xs font-medium">
                {t.fitness.bedtime}
                <input
                  type="time"
                  value={bedtime}
                  onChange={(e) => setBedtime(e.target.value)}
                  className="mt-1 w-full min-h-[42px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
              <label className="block text-xs font-medium">
                {t.fitness.wakeTime}
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="mt-1 w-full min-h-[42px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t.fitness.logSleepBtn}
            </button>
          </form>
        </div>
      </div>

      {/* Weekly Activity Chart */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-display text-base font-bold mb-4">{t.fitness.weeklySummary}</h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="steps" name={t.fitness.stepsToday} fill="var(--accent-primary)" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Activity History for Selected Date */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-base font-bold">{t.fitness.historyTitle}</h2>
        </div>
        {dayLogs.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">{t.fitness.emptyHistory}</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {dayLogs.map((log) => (
              <li key={log.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t.fitness.types[log.activityType]}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {log.steps ? `${log.steps.toLocaleString('en-IN')} steps · ` : ''}
                    {log.durationMinutes ? `${log.durationMinutes} min · ` : ''}
                    {log.distanceKm ? `${log.distanceKm} km · ` : ''}
                    {log.waterMl ? `${log.waterMl} ml · ` : ''}
                    {log.sleepHours ? `${log.sleepHours}h (${log.sleepBedtime || ''}–${log.sleepWakeTime || ''}) · ` : ''}
                    {log.source === 'device' ? t.fitness.sourceDevice : t.fitness.sourceManual}
                  </p>
                  {log.notes && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{log.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(log)}
                  aria-label={`${t.app.delete}: ${t.fitness.types[log.activityType]}`}
                  className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteFitnessLog(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
