import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart2,
  Check,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Send,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import {
  calculateDailyTaskProgress,
  calculateExpenseSummary,
  calculateFitnessDailySummary,
  calculateHabitStreak,
  calculateNutritionTotals,
  formatINR,
  paiseToRupeesNumber,
  rupeesToPaise,
} from '../../lib/calculations/coreMath';
import {
  parseSimpleUserRequest,
  type ParsedQuickAction,
} from '../../lib/ai/fastActionParser';
import { addDays, getMonthKey } from '../../lib/dates/dateUtils';
import { createEmptyDiaryPage, normalizeDiaryPages } from '../../lib/diary/diaryUtils';
import type { CoachResponse, SuggestedAIAction } from '../../types/lifeos';

interface AICoachViewProps {
  initialPromptMode?: 'mistakePatterns' | null;
  onConsumeInitialPrompt?: () => void;
}

export const AICoachView: React.FC<AICoachViewProps> = ({
  initialPromptMode,
  onConsumeInitialPrompt,
}) => {
  const { language, t } = useLanguage();
  const {
    todayStr,
    profile,
    tasks,
    habits,
    habitLogs,
    reflections,
    foodLogs,
    fitnessLogs,
    expenses,
    goals,
    diaryEntries,
    saveTask,
    saveExpense,
    saveReminder,
    saveReflection,
    saveGoal,
    saveDiaryEntry,
    showToast,
  } = useLifeOS();

  const [promptInput, setPromptInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [response, setResponse] = useState<CoachResponse | null>(null);
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  const autoTriggeredRef = useRef(false);

  // Instant local action confirmation state (zero AI latency!)
  const [pendingAction, setPendingAction] = useState<ParsedQuickAction | null>(null);
  const [pendingRawInput, setPendingRawInput] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState(todayStr);
  const [editTime, setEditTime] = useState('');
  const [editAmountRupees, setEditAmountRupees] = useState('');
  const [savingAction, setSavingAction] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Compact, real-data-only context snapshot for Gemini AI Coach (kept slim for fast response)
  const userContext = useMemo(() => {
    const todayTasks = tasks.filter((x) => x.plannedDate === todayStr);
    const todayProgress = calculateDailyTaskProgress(todayTasks);
    const last7Start = addDays(todayStr, -6);
    const recentTasks = tasks
      .filter((x) => x.plannedDate >= last7Start && x.plannedDate <= todayStr)
      .slice(0, 18)
      .map((x) => ({
        title: x.title,
        date: x.plannedDate,
        status: x.status,
        category: x.category,
      }));

    const activeHabits = habits.filter((h) => h.active).map((h) => {
      const s = calculateHabitStreak(h, habitLogs, todayStr);
      return {
        name: h.name,
        currentStreak: s.currentStreak,
        consistency7: s.weeklyConsistency,
      };
    });

    const todayFitness = calculateFitnessDailySummary(fitnessLogs.filter((f) => f.date === todayStr));
    const todayNutrition = calculateNutritionTotals(foodLogs.filter((f) => f.date === todayStr));
    const currentMonth = getMonthKey(todayStr);
    const expenseSummary = calculateExpenseSummary(expenses, currentMonth, todayStr);

    const recentReflections = reflections
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 4)
      .map((r) => ({
        date: r.date,
        wentWell: r.wentWell,
        mistakesNoticed: r.mistakesNoticed,
        learned: r.learned,
        improveTomorrow: r.improveTomorrow,
      }));

    return {
      todayDate: todayStr,
      goalsConfig: {
        dailyStepGoal: profile.dailyStepGoal,
        dailyWaterGoalMl: profile.dailyWaterGoalMl,
        dailySleepGoalHours: profile.dailySleepGoalHours,
      },
      todayTaskProgress: todayProgress,
      recentTasks,
      activeHabits,
      todayFitness,
      todayNutrition,
      monthlyExpenseSummary: {
        month: currentMonth,
        income: formatINR(expenseSummary.totalIncomePaise),
        expenses: formatINR(expenseSummary.totalExpensePaise),
        netSavings: formatINR(expenseSummary.monthlyNetSavingsPaise),
        excessSpending: formatINR(expenseSummary.monthlyExcessSpendingPaise),
      },
      recentReflections,
      activeGoals: goals
        .filter((g) => g.status === 'active')
        .slice(0, 5)
        .map((g) => ({ title: g.title, category: g.category, progressPct: g.progress })),
    };
  }, [todayStr, profile, tasks, habits, habitLogs, reflections, foodLogs, fitnessLogs, expenses, goals]);

  const askCoach = async (question: string, mode = 'general') => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setErrorMsg(null);
    setSavedBanner(null);
    setPendingAction(null);
    setLastAsked(trimmed);
    try {
      const res = await fetch('/api/ai/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          mode,
          language,
          context: userContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Unable to reach AI Coach right now.');
      }
      const nextResponse: CoachResponse = {
        summary: data.summary || '',
        recordedFacts: Array.isArray(data.recordedFacts) ? data.recordedFacts : [],
        calculatedStats: Array.isArray(data.calculatedStats) ? data.calculatedStats : [],
        practicalSuggestions: Array.isArray(data.practicalSuggestions) ? data.practicalSuggestions : [],
        uncertaintyNote: data.uncertaintyNote || '',
        suggestedAction: data.suggestedAction as SuggestedAIAction | undefined,
      };
      setResponse(nextResponse);

      // If the AI proposed a structured action, stage an editable confirmation card (never auto-save!)
      const sa = nextResponse.suggestedAction;
      if (sa && sa.title) {
        const mappedKind: ParsedQuickAction['kind'] | null =
          sa.actionType === 'CREATE_TASK' || sa.actionType === 'UPDATE_TASK' || sa.actionType === 'COMPLETE_TASK'
            ? 'task'
            : sa.actionType === 'ADD_EXPENSE'
              ? 'expense'
              : sa.actionType === 'ADD_INCOME'
                ? 'income'
                : sa.actionType === 'CREATE_REMINDER'
                  ? 'reminder'
                  : sa.actionType === 'CREATE_DIARY_DRAFT'
                    ? 'diary'
                    : sa.actionType === 'CREATE_GOAL'
                      ? 'goal'
                      : null;

        if (mappedKind) {
          const staged: ParsedQuickAction = {
            kind: mappedKind,
            actionType: sa.actionType,
            title: sa.title,
            date: sa.date || todayStr,
            time: sa.time,
            amountPaise: sa.amountRupees ? rupeesToPaise(String(sa.amountRupees)) : undefined,
            completed: sa.actionType === 'COMPLETE_TASK',
            note: sa.note,
            confidence: 'medium',
            handledLocally: false,
          };
          setPendingAction(staged);
          setPendingRawInput('');
          setEditTitle(staged.title);
          setEditDate(staged.date);
          setEditTime(staged.time || '');
          setEditAmountRupees(sa.amountRupees ? String(sa.amountRupees) : '');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Coach right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPromptMode === 'mistakePatterns' && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      onConsumeInitialPrompt?.();
      askCoach(t.coach.quickPrompts.mistakePatterns, 'reflection_patterns');
    }
  }, [initialPromptMode]);

  const quickPrompts: { id: keyof typeof t.coach.quickPrompts; mode: string }[] = [
    { id: 'planTomorrow', mode: 'plan_tomorrow' },
    { id: 'weeklySummary', mode: 'weekly_summary' },
    { id: 'mistakePatterns', mode: 'reflection_patterns' },
    { id: 'expenseTips', mode: 'expense_review' },
    { id: 'mealIdeas', mode: 'meal_ideas' },
    { id: 'achievements', mode: 'achievements' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || loading) return;

    // 1. Instant local deterministic parsing for simple everyday requests (zero latency!)
    const instant = parseSimpleUserRequest(trimmed, todayStr);
    if (instant) {
      setPendingAction(instant);
      setPendingRawInput(trimmed);
      setEditTitle(instant.title);
      setEditDate(instant.date);
      setEditTime(instant.time || '');
      setEditAmountRupees(
        instant.amountPaise ? String(paiseToRupeesNumber(instant.amountPaise)) : '',
      );
      setErrorMsg(null);
      setSavedBanner(null);
      setPromptInput('');
      return;
    }

    // 2. Complex / advice / summary questions -> fast server-side AI Coach
    askCoach(trimmed, 'custom');
    setPromptInput('');
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction || savingAction) return;
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) return;

    setSavingAction(true);
    try {
      if (pendingAction.kind === 'task') {
        await saveTask({
          title: cleanTitle,
          plannedDate: editDate || todayStr,
          startTime: editTime || undefined,
          category: pendingAction.taskCategory || 'personal',
          priority: 'medium',
          status: pendingAction.completed ? 'completed' : 'pending',
          isExtra: Boolean(pendingAction.completed),
        });
      } else if (pendingAction.kind === 'expense' || pendingAction.kind === 'income') {
        const paise = rupeesToPaise(editAmountRupees);
        if (paise <= 0) {
          setSavingAction(false);
          return;
        }
        await saveExpense({
          type: pendingAction.kind,
          amountPaise: paise,
          category: pendingAction.expenseCategory || (pendingAction.kind === 'income' ? 'salary' : 'other'),
          date: editDate || todayStr,
          description: cleanTitle,
          paymentMethod: 'upi',
          isRecurring: false,
        });
      } else if (pendingAction.kind === 'reminder') {
        await saveReminder({
          title: cleanTitle,
          type: pendingAction.reminderType || 'task',
          date: editDate || todayStr,
          time: editTime || '09:00',
          recurring: 'none',
          enabled: true,
        });
      } else if (pendingAction.kind === 'reflection') {
        const existing = reflections.find((r) => r.date === (editDate || todayStr));
        await saveReflection({
          date: editDate || todayStr,
          wentWell: existing?.wentWell || '',
          notAsPlanned: existing?.notAsPlanned || '',
          mistakesNoticed: [existing?.mistakesNoticed, cleanTitle].filter(Boolean).join('\n'),
          whyHappened: existing?.whyHappened || '',
          learned: existing?.learned || '',
          improveTomorrow: existing?.improveTomorrow || '',
          gratefulFor: existing?.gratefulFor || '',
        });
      } else if (pendingAction.kind === 'diary') {
        const targetDate = editDate || todayStr;
        const existing = diaryEntries.find((d) => d.entryDate === targetDate);
        const draftText = cleanTitle;
        const nextPages = existing
          ? normalizeDiaryPages([
              ...existing.pages,
              {
                ...createEmptyDiaryPage(existing.pages.length + 1),
                content: draftText,
              },
            ])
          : normalizeDiaryPages([
              {
                ...createEmptyDiaryPage(1),
                content: draftText,
              },
            ]);
        await saveDiaryEntry({
          entryDate: targetDate,
          title: existing?.title,
          pages: nextPages,
          language,
          isDraft: true,
        });
      } else if (pendingAction.kind === 'goal') {
        const tc = pendingAction.taskCategory;
        const goalCategory =
          tc === 'health' || tc === 'fitness'
            ? 'health'
            : tc === 'finance'
              ? 'finance'
              : tc === 'family'
                ? 'family'
                : tc === 'learning'
                  ? 'learning'
                  : tc === 'work'
                    ? 'career'
                    : 'personal';
        await saveGoal({
          title: cleanTitle,
          description: pendingAction.note || '',
          category: goalCategory,
          targetDate: addDays(editDate || todayStr, 60),
          progress: 0,
          status: 'active',
        });
      }

      setSavedBanner(`${t.coach.actionSaved}: "${cleanTitle}"`);
      showToast(t.coach.actionSaved);
      setPendingAction(null);
      setPendingRawInput('');
    } catch {
      setErrorMsg('Unable to save right now. Please try again.');
    } finally {
      setSavingAction(false);
    }
  };

  const actionKindLabel = (kind: ParsedQuickAction['kind']) => {
    switch (kind) {
      case 'task':
        return t.coach.quickActionTask;
      case 'expense':
        return t.coach.quickActionExpense;
      case 'income':
        return t.coach.quickActionIncome;
      case 'reminder':
        return t.coach.quickActionReminder;
      case 'reflection':
        return t.coach.quickActionReflection;
      case 'diary':
        return t.coach.quickActionDiary;
      case 'goal':
        return t.coach.quickActionGoal;
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary-natural">
          {t.coach.title}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-secondary-natural">
          {t.coach.subtitle}
        </p>
      </header>

      {/* Main Input & Quick Topic Actions */}
      <section className="rounded-2xl border border-natural bg-surface p-5 space-y-4">
        {/* Natural Language Input Form (Instant Action + AI Advice) */}
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={t.coach.askPlaceholder}
            aria-label={t.coach.askPlaceholder}
            className="flex-1 min-h-[50px] rounded-xl border border-natural bg-subtle px-4 py-2.5 text-base text-primary-natural placeholder:text-secondary-natural focus:outline-none focus:ring-2 focus:ring-[#1f4e3d]"
          />
          <button
            type="submit"
            disabled={loading || promptInput.trim().length === 0}
            className="min-h-[50px] px-5 py-2.5 rounded-xl btn-accent font-semibold text-base inline-flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{loading ? t.coach.thinking : t.coach.askButton}</span>
          </button>
        </form>

        {/* Quick Topic Prompts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {quickPrompts.map(({ id, mode }) => (
            <button
              key={id}
              type="button"
              disabled={loading}
              onClick={() => askCoach(t.coach.quickPrompts[id], mode)}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-natural bg-subtle hover:bg-accent-soft hover:text-accent text-primary-natural text-left text-sm font-medium transition-colors flex items-center gap-2.5 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-accent shrink-0" />
              <span>{t.coach.quickPrompts[id]}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Instant Editable Action Confirmation Card (Zero AI Latency) */}
      {pendingAction && (
        <section
          data-testid="instant-action-card"
          className="rounded-2xl border-2 border-[#1f4e3d] dark:border-[#4ea17c] bg-surface p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </span>
              <div>
                <span className="inline-block text-xs font-bold uppercase tracking-wide text-accent">
                  {actionKindLabel(pendingAction.kind)}
                </span>
                <p className="text-sm font-medium text-secondary-natural">
                  {t.coach.instantBadge}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              aria-label={t.app.cancel}
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-secondary-natural hover:bg-subtle"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="instant-action-title" className="text-xs font-semibold text-secondary-natural">
                {t.expenses.description}
              </label>
              <input
                id="instant-action-title"
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-natural bg-subtle px-3.5 text-base font-medium text-primary-natural"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="instant-action-date" className="text-xs font-semibold text-secondary-natural">
                {t.expenses.date}
              </label>
              <input
                id="instant-action-date"
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-natural bg-subtle px-3 text-sm font-mono-num text-primary-natural"
              />
            </div>

            {(pendingAction.kind === 'expense' || pendingAction.kind === 'income') && (
              <div className="space-y-1">
                <label htmlFor="instant-action-amount" className="text-xs font-semibold text-secondary-natural">
                  {t.expenses.amountRupees}
                </label>
                <input
                  id="instant-action-amount"
                  type="number"
                  min={1}
                  step="0.01"
                  value={editAmountRupees}
                  onChange={(e) => setEditAmountRupees(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-natural bg-subtle px-3.5 text-base font-mono-num text-primary-natural"
                />
              </div>
            )}

            {(pendingAction.kind === 'task' || pendingAction.kind === 'reminder') && (
              <div className="space-y-1">
                <label htmlFor="instant-action-time" className="text-xs font-semibold text-secondary-natural">
                  {t.reminders.time}
                </label>
                <input
                  id="instant-action-time"
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-natural bg-subtle px-3 text-sm font-mono-num text-primary-natural"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingAction || !editTitle.trim()}
                onClick={handleConfirmPendingAction}
                className="min-h-[48px] px-5 py-2.5 rounded-xl btn-accent font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50"
              >
                {savingAction ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{t.coach.confirmActionSave}</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-natural bg-subtle text-sm font-semibold text-primary-natural"
              >
                {t.app.cancel}
              </button>
            </div>

            {pendingRawInput && (
              <button
                type="button"
                onClick={() => askCoach(pendingRawInput, 'custom')}
                className="text-xs font-semibold text-accent hover:underline py-2"
              >
                {t.coach.askButton} AI →
              </button>
            )}
          </div>
        </section>
      )}

      {savedBanner && (
        <div
          role="status"
          className="rounded-2xl bg-accent-soft border border-natural p-4 text-sm font-semibold text-accent flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-sm text-rose-800 dark:text-rose-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-natural bg-surface p-8 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-accent mx-auto" />
          <p className="text-sm font-medium text-secondary-natural">{t.coach.thinking}</p>
        </div>
      )}

      {!loading && !response && !pendingAction && !errorMsg && (
        <div className="rounded-2xl border border-dashed border-natural bg-surface p-8 text-center">
          <Sparkles className="w-7 h-7 text-accent mx-auto mb-3" />
          <p className="text-base text-secondary-natural max-w-lg mx-auto">
            {t.coach.emptyState}
          </p>
        </div>
      )}

      {/* Structured Honest Output: Facts vs Calculated Stats vs Practical Suggestions */}
      {!loading && response && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-natural bg-surface p-6 space-y-3">
            {lastAsked && (
              <p className="text-xs font-semibold uppercase tracking-wide text-secondary-natural">
                {lastAsked}
              </p>
            )}
            <p className="text-base sm:text-lg leading-relaxed text-primary-natural">
              {response.summary}
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 1. Actual Recorded Facts */}
            <section className="rounded-2xl border border-natural bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-primary-natural font-semibold">
                <CheckCircle2 className="w-5 h-5 text-accent shrink-0" />
                <h2>{t.coach.sectionFacts}</h2>
              </div>
              {response.recordedFacts.length === 0 ? (
                <p className="text-sm text-secondary-natural">{t.app.noDataYet}</p>
              ) : (
                <ul className="space-y-2.5 text-sm text-primary-natural">
                  {response.recordedFacts.map((fact, idx) => (
                    <li key={idx} className="leading-relaxed border-b border-natural pb-2 last:border-0 last:pb-0">
                      {fact}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 2. Calculated Statistics */}
            <section className="rounded-2xl border border-natural bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-primary-natural font-semibold">
                <BarChart2 className="w-5 h-5 text-accent shrink-0" />
                <h2>{t.coach.sectionStats}</h2>
              </div>
              {response.calculatedStats.length === 0 ? (
                <p className="text-sm text-secondary-natural">{t.app.noDataYet}</p>
              ) : (
                <ul className="space-y-2.5 text-sm text-primary-natural font-mono-num">
                  {response.calculatedStats.map((stat, idx) => (
                    <li key={idx} className="leading-relaxed border-b border-natural pb-2 last:border-0 last:pb-0">
                      {stat}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 3. Practical Suggestions */}
            <section className="rounded-2xl border border-natural bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-primary-natural font-semibold">
                <Lightbulb className="w-5 h-5 text-streak shrink-0" />
                <h2>{t.coach.sectionSuggestions}</h2>
              </div>
              {response.practicalSuggestions.length === 0 ? (
                <p className="text-sm text-secondary-natural">{t.app.noDataYet}</p>
              ) : (
                <ul className="space-y-2.5 text-sm text-primary-natural">
                  {response.practicalSuggestions.map((tip, idx) => (
                    <li key={idx} className="leading-relaxed border-b border-natural pb-2 last:border-0 last:pb-0">
                      {tip}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {response.uncertaintyNote && (
            <div className="rounded-xl border border-natural bg-subtle px-4 py-3 text-xs sm:text-sm text-secondary-natural">
              <strong className="font-semibold text-primary-natural">
                {t.coach.uncertaintyLabel}:
              </strong>{' '}
              {response.uncertaintyNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
