import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import {
  calculateDailyTaskProgress,
  calculateExpenseSummary,
  calculateFitnessDailySummary,
  calculateLifeBalance,
  calculateNutritionTotals,
  formatINR,
  paiseToRupeesNumber,
} from '../../lib/calculations/coreMath';
import { formatShortDate, getLastNDates, getMonthKey, getYearKey } from '../../lib/dates/dateUtils';
import type { ExpenseCategory } from '../../types/lifeos';

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';

export const ReportsView: React.FC = () => {
  const { language, t } = useLanguage();
  const {
    todayStr,
    profile,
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

  const [period, setPeriod] = useState<Period>('weekly');

  const datesWindow = useMemo(() => {
    if (period === 'daily') return [todayStr];
    if (period === 'weekly') return getLastNDates(todayStr, 7);
    if (period === 'monthly') return getLastNDates(todayStr, 30);
    return getLastNDates(todayStr, 30); // Monthly roll-up shown separately for yearly
  }, [period, todayStr]);

  const taskTrendData = useMemo(() => {
    return datesWindow.map((d) => {
      const dayTasks = tasks.filter((x) => x.plannedDate === d);
      const prog = calculateDailyTaskProgress(dayTasks);
      return {
        date: formatShortDate(d, language),
        completion: prog.activePlannedTotal > 0 ? prog.completionPercent : null,
        completed: prog.completedPlanned,
      };
    });
  }, [datesWindow, tasks, language]);

  const fitnessTrendData = useMemo(() => {
    return datesWindow.map((d) => {
      const s = calculateFitnessDailySummary(fitnessLogs.filter((f) => f.date === d));
      return {
        date: formatShortDate(d, language),
        steps: s.totalSteps > 0 ? s.totalSteps : null,
        waterMl: s.totalWaterMl > 0 ? s.totalWaterMl : null,
      };
    });
  }, [datesWindow, fitnessLogs, language]);

  const activeMonth = getMonthKey(todayStr);
  const activeYear = getYearKey(todayStr);

  const expenseSummary = useMemo(
    () => calculateExpenseSummary(expenses, activeMonth, todayStr),
    [expenses, activeMonth, todayStr],
  );

  const expenseCategoryData = useMemo(() => {
    const cats = Object.keys(expenseSummary.byCategoryPaise) as ExpenseCategory[];
    return cats
      .filter((c) => c !== 'salary' && expenseSummary.byCategoryPaise[c] > 0)
      .map((c) => ({
        name: t.expenses.categories[c],
        amount: paiseToRupeesNumber(expenseSummary.byCategoryPaise[c]),
      }));
  }, [expenseSummary.byCategoryPaise, t.expenses.categories]);

  const todayFitness = useMemo(
    () => calculateFitnessDailySummary(fitnessLogs.filter((f) => f.date === todayStr)),
    [fitnessLogs, todayStr],
  );
  const todayNutrition = useMemo(
    () => calculateNutritionTotals(foodLogs.filter((f) => f.date === todayStr)),
    [foodLogs, todayStr],
  );

  const lifeBalance = useMemo(
    () =>
      calculateLifeBalance({
        todayTasks: tasks.filter((x) => x.plannedDate === todayStr),
        habits,
        habitLogs,
        todayFitness,
        stepGoal: profile.dailyStepGoal || 6000,
        waterGoalMl: profile.dailyWaterGoalMl || 2000,
        todayNutrition,
        monthlyIncomePaise: expenseSummary.monthlyIncomePaise,
        monthlyExpensePaise: expenseSummary.monthlyExpensePaise,
        recentReflections: reflections.slice(0, 7),
        todayDateStr: todayStr,
      }),
    [tasks, todayStr, habits, habitLogs, todayFitness, profile, todayNutrition, expenseSummary, reflections],
  );

  const yearlyStats = useMemo(() => {
    const yTasks = tasks.filter((x) => x.plannedDate.startsWith(activeYear) && x.status === 'completed').length;
    const yGoals = goals.filter((g) => g.status === 'achieved').length;
    const yIncome = expenses
      .filter((e) => e.date.startsWith(activeYear) && e.type === 'income')
      .reduce((s, e) => s + e.amountPaise, 0);
    const yExp = expenses
      .filter((e) => e.date.startsWith(activeYear) && e.type === 'expense')
      .reduce((s, e) => s + e.amountPaise, 0);
    const milestones = notes.filter((n) => n.kind === 'milestone');
    return { yTasks, yGoals, yIncome, yExp, milestones };
  }, [tasks, goals, expenses, notes, activeYear]);

  const exportCsvReport = () => {
    const rows = [
      ['Date', 'Planned Completed', 'Completion %', 'Steps', 'Water (ml)'],
      ...datesWindow.map((d) => {
        const tp = calculateDailyTaskProgress(tasks.filter((x) => x.plannedDate === d));
        const fs = calculateFitnessDailySummary(fitnessLogs.filter((f) => f.date === d));
        return [d, tp.completedPlanned, tp.completionPercent, fs.totalSteps, fs.totalWaterMl];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LIFEOS_Report_${period}_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const balanceLabels: Record<string, string> = {
    tasks: t.nav.today,
    habits: t.nav.habits,
    fitness: t.nav.fitness,
    nutrition: t.nav.nutrition,
    finance: t.nav.expenses,
    reflection: t.nav.reflection,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.reports.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.reports.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsvReport}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{t.reports.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>{t.reports.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Period Segmented Control */}
      <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
        {(['daily', 'weekly', 'monthly', 'yearly'] as Period[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
              period === p
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.reports[p]}
          </button>
        ))}
      </div>

      {/* Yearly Summary KPIs */}
      {period === 'yearly' && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">{activeYear} · {t.dashboard.tasksCompleted}</p>
            <p className="mt-1 font-mono-num text-2xl font-bold">{yearlyStats.yTasks}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">{t.tools.tabs.goals}</p>
            <p className="mt-1 font-mono-num text-2xl font-bold">{yearlyStats.yGoals}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">{activeYear} · {t.expenses.totalIncome}</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatINR(yearlyStats.yIncome)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">{activeYear} · {t.expenses.totalExpenses}</p>
            <p className="mt-1 font-mono-num text-2xl font-bold">{formatINR(yearlyStats.yExp)}</p>
          </div>
        </section>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-bold mb-4">{t.reports.taskTrend}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={taskTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="completion"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-bold mb-4">{t.reports.expenseByCategory}</h2>
          {expenseCategoryData.length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">{t.reports.noChartData}</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseCategoryData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val: unknown) => [`₹${Number(val).toLocaleString('en-IN')}`, t.expenses.typeExpense]} />
                  <Bar dataKey="amount" fill="var(--accent-primary)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-bold mb-4">{t.reports.fitnessTrend}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fitnessTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="steps" name={t.fitness.stepsToday} fill="#0284c7" radius={[6, 6, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Life Balance Overview */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
          <h2 className="font-display text-base font-bold">{t.reports.lifeBalance}</h2>
          {lifeBalance.map((dim) => (
            <div key={dim.key} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span>{balanceLabels[dim.key]}</span>
                <span className="font-mono-num text-xs text-slate-500">
                  {dim.hasData ? `${dim.score}%` : t.app.noDataYet}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${dim.hasData ? dim.score : 0}%`,
                    backgroundColor: 'var(--accent-primary)',
                  }}
                />
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Achievements & Milestones Timeline */}
      {yearlyStats.milestones.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display text-base font-bold mb-3">{t.reports.milestonesTitle}</h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {yearlyStats.milestones.map((m) => (
              <li key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</p>
                  {m.content && <p className="text-xs text-slate-500 mt-0.5">{m.content}</p>}
                </div>
                {m.date && <span className="font-mono-num text-xs text-accent">{m.date}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
