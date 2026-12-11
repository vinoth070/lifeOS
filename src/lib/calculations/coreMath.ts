import type {
  ExpenseCategory,
  ExpenseItem,
  FitnessLogEntry,
  FoodLogEntry,
  HabitItem,
  HabitLog,
  ReflectionEntry,
  TaskItem,
} from '../../types/lifeos';
import { addDays, getDayOfWeek, getMonthKey } from '../dates/dateUtils';

export interface DailyTaskProgress {
  plannedTotal: number;
  activePlannedTotal: number;
  completedPlanned: number;
  partialPlanned: number;
  incompletePlanned: number;
  skippedPlanned: number;
  cancelledPlanned: number;
  extraCompleted: number;
  extraTotal: number;
  completionPercent: number;
}

/**
 * Documented Daily Progress Formula:
 * Daily Completion Percentage = Completed Planned Tasks / Total Active Planned Tasks * 100
 * - Excludes cancelled tasks from denominator.
 * - Keeps extra (unplanned) achievements separate from planned completion percentage.
 */
export function calculateDailyTaskProgress(tasks: TaskItem[]): DailyTaskProgress {
  let plannedTotal = 0;
  let activePlannedTotal = 0;
  let completedPlanned = 0;
  let partialPlanned = 0;
  let incompletePlanned = 0;
  let skippedPlanned = 0;
  let cancelledPlanned = 0;
  let extraCompleted = 0;
  let extraTotal = 0;

  for (const t of tasks) {
    if (t.isExtra) {
      if (t.status !== 'cancelled') {
        extraTotal += 1;
        if (t.status === 'completed') extraCompleted += 1;
      }
      continue;
    }

    plannedTotal += 1;
    if (t.status === 'cancelled') {
      cancelledPlanned += 1;
      continue;
    }

    activePlannedTotal += 1;
    if (t.status === 'completed') {
      completedPlanned += 1;
    } else if (t.status === 'partial') {
      partialPlanned += 1;
    } else if (t.status === 'skipped') {
      skippedPlanned += 1;
    } else {
      incompletePlanned += 1;
    }
  }

  const completionPercent =
    activePlannedTotal === 0 ? 0 : Math.round((completedPlanned / activePlannedTotal) * 100);

  return {
    plannedTotal,
    activePlannedTotal,
    completedPlanned,
    partialPlanned,
    incompletePlanned,
    skippedPlanned,
    cancelledPlanned,
    extraCompleted,
    extraTotal,
    completionPercent,
  };
}

export function isHabitScheduledOnDate(habit: HabitItem, dateStr: string): boolean {
  if (dateStr < habit.startDate) return false;
  const dow = getDayOfWeek(dateStr); // 0=Sun, 6=Sat
  switch (habit.frequency) {
    case 'daily':
      return true;
    case 'weekdays':
      return dow >= 1 && dow <= 5;
    case 'weekends':
      return dow === 0 || dow === 6;
    case 'weekly':
      return dow === getDayOfWeek(habit.startDate);
    default:
      return true;
  }
}

export interface HabitStreakStats {
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  weeklyConsistency: number;
  monthlyConsistency: number;
  missedLast30Days: number;
  totalCompletions: number;
}

/**
 * Calculates accurate habit streaks from local calendar dates without double-counting
 * and without prematurely resetting a streak when today has not yet been completed.
 */
export function calculateHabitStreak(
  habit: HabitItem,
  logs: HabitLog[],
  todayDateStr: string,
): HabitStreakStats {
  const completedDates = new Set<string>();
  for (const log of logs) {
    if (log.habitId === habit.id && log.completed) {
      completedDates.add(log.date);
    }
  }

  const completedToday = completedDates.has(todayDateStr);

  // Build ordered scheduled dates from habit.startDate up to todayDateStr (capped at 730 days for safety)
  const earliestPossible = addDays(todayDateStr, -730);
  const scanStart = habit.startDate > earliestPossible ? habit.startDate : earliestPossible;

  const scheduledDates: string[] = [];
  let cursor = scanStart;
  while (cursor <= todayDateStr) {
    if (isHabitScheduledOnDate(habit, cursor)) {
      scheduledDates.push(cursor);
    }
    cursor = addDays(cursor, 1);
  }

  // Compute longest streak across scheduled dates
  let longestStreak = 0;
  let running = 0;
  for (const d of scheduledDates) {
    if (completedDates.has(d)) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Compute current streak walking backwards from today.
  // If today is scheduled and NOT yet completed, do not break streak until yesterday is checked.
  let currentStreak = 0;
  for (let i = scheduledDates.length - 1; i >= 0; i--) {
    const d = scheduledDates[i];
    if (completedDates.has(d)) {
      currentStreak += 1;
    } else if (d === todayDateStr) {
      // Grace period for today still in progress
      continue;
    } else {
      break;
    }
  }

  // Weekly consistency (last 7 days)
  const weekStart = addDays(todayDateStr, -6);
  const weekScheduled = scheduledDates.filter((d) => d >= weekStart);
  const weekDone = weekScheduled.filter((d) => completedDates.has(d)).length;
  const weeklyConsistency =
    weekScheduled.length === 0 ? 0 : Math.round((weekDone / weekScheduled.length) * 100);

  // Monthly consistency (last 30 days)
  const monthStart = addDays(todayDateStr, -29);
  const monthScheduled = scheduledDates.filter((d) => d >= monthStart);
  const monthDone = monthScheduled.filter((d) => completedDates.has(d)).length;
  const monthlyConsistency =
    monthScheduled.length === 0 ? 0 : Math.round((monthDone / monthScheduled.length) * 100);

  const missedLast30Days = monthScheduled.filter(
    (d) => d < todayDateStr && !completedDates.has(d),
  ).length;

  return {
    currentStreak,
    longestStreak,
    completedToday,
    weeklyConsistency,
    monthlyConsistency,
    missedLast30Days,
    totalCompletions: completedDates.size,
  };
}

/**
 * Decimal-safe currency parsing to integer paise (1 INR = 100 paise).
 * Avoids IEEE-754 floating point drift.
 */
export function rupeesToPaise(input: string | number): number {
  const raw = typeof input === 'number' ? input.toFixed(2) : String(input).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    if (!cleaned || Number.isNaN(Number(cleaned))) return 0;
    const [wholePart = '0', fracPart = ''] = cleaned.split('.');
    const whole = Number.parseInt(wholePart || '0', 10);
    const frac = Number.parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10);
    return whole * 100 + frac;
  }
  const [wholePart, fracPart = ''] = raw.split('.');
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10);
  return whole * 100 + frac;
}

export function paiseToRupeesNumber(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Formats integer paise using Indian numbering system (e.g., ₹1,25,450.50 or ₹250).
 */
export function formatINR(paise: number, showDecimalsIfWhole = false): string {
  const negative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const whole = Math.floor(absPaise / 100);
  const frac = absPaise % 100;
  const formattedWhole = whole.toLocaleString('en-IN');
  const sign = negative ? '-' : '';
  if (frac === 0 && !showDecimalsIfWhole) {
    return `${sign}₹${formattedWhole}`;
  }
  return `${sign}₹${formattedWhole}.${String(frac).padStart(2, '0')}`;
}

export interface ExpenseSummary {
  totalIncomePaise: number;
  totalExpensePaise: number;
  balancePaise: number;
  totalNetSavingsPaise: number;
  totalExcessSpendingPaise: number;
  monthlyIncomePaise: number;
  monthlyExpensePaise: number;
  monthlyNetSavingsPaise: number;
  monthlyExcessSpendingPaise: number;
  yearlyIncomePaise: number;
  yearlyExpensePaise: number;
  yearlyNetSavingsPaise: number;
  yearlyExcessSpendingPaise: number;
  todayExpensePaise: number;
  byCategoryPaise: Record<ExpenseCategory, number>;
  byCategoryYearlyPaise: Record<ExpenseCategory, number>;
}

export function calculateNetSavingsAndExcess(
  incomePaise: number,
  expensePaise: number,
): { netSavingsPaise: number; excessSpendingPaise: number } {
  const diff = Math.round(incomePaise) - Math.round(expensePaise);
  if (diff >= 0) {
    return { netSavingsPaise: diff, excessSpendingPaise: 0 };
  }
  return { netSavingsPaise: 0, excessSpendingPaise: Math.abs(diff) };
}

export function calculateExpenseSummary(
  expenses: ExpenseItem[],
  activeMonth: string,
  todayDateStr: string,
): ExpenseSummary {
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  let monthlyIncomePaise = 0;
  let monthlyExpensePaise = 0;
  let yearlyIncomePaise = 0;
  let yearlyExpensePaise = 0;
  let todayExpensePaise = 0;

  const activeYear = activeMonth.slice(0, 4);

  const emptyCats = (): Record<ExpenseCategory, number> => ({
    food: 0,
    transport: 0,
    shopping: 0,
    household: 0,
    medical: 0,
    bills: 0,
    education: 0,
    personal: 0,
    entertainment: 0,
    salary: 0,
    other: 0,
  });

  const byCategoryPaise = emptyCats();
  const byCategoryYearlyPaise = emptyCats();

  for (const item of expenses) {
    const amt = Math.round(item.amountPaise);
    const itemMonth = getMonthKey(item.date);
    const itemYear = item.date.slice(0, 4);
    if (item.type === 'income') {
      totalIncomePaise += amt;
      if (itemMonth === activeMonth) monthlyIncomePaise += amt;
      if (itemYear === activeYear) yearlyIncomePaise += amt;
    } else {
      totalExpensePaise += amt;
      if (itemMonth === activeMonth) {
        monthlyExpensePaise += amt;
        byCategoryPaise[item.category] = (byCategoryPaise[item.category] ?? 0) + amt;
      }
      if (itemYear === activeYear) {
        yearlyExpensePaise += amt;
        byCategoryYearlyPaise[item.category] = (byCategoryYearlyPaise[item.category] ?? 0) + amt;
      }
      if (item.date === todayDateStr) {
        todayExpensePaise += amt;
      }
    }
  }

  const totalCalc = calculateNetSavingsAndExcess(totalIncomePaise, totalExpensePaise);
  const monthlyCalc = calculateNetSavingsAndExcess(monthlyIncomePaise, monthlyExpensePaise);
  const yearlyCalc = calculateNetSavingsAndExcess(yearlyIncomePaise, yearlyExpensePaise);

  return {
    totalIncomePaise,
    totalExpensePaise,
    balancePaise: totalIncomePaise - totalExpensePaise,
    totalNetSavingsPaise: totalCalc.netSavingsPaise,
    totalExcessSpendingPaise: totalCalc.excessSpendingPaise,
    monthlyIncomePaise,
    monthlyExpensePaise,
    monthlyNetSavingsPaise: monthlyCalc.netSavingsPaise,
    monthlyExcessSpendingPaise: monthlyCalc.excessSpendingPaise,
    yearlyIncomePaise,
    yearlyExpensePaise,
    yearlyNetSavingsPaise: yearlyCalc.netSavingsPaise,
    yearlyExcessSpendingPaise: yearlyCalc.excessSpendingPaise,
    todayExpensePaise,
    byCategoryPaise,
    byCategoryYearlyPaise,
  };
}

export interface NutritionTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  calcium: number;
  iron: number;
  mealCount: number;
}

export function calculateNutritionTotals(logs: FoodLogEntry[]): NutritionTotals {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fibre = 0;
  let calcium = 0;
  let iron = 0;

  for (const log of logs) {
    calories += log.calories;
    protein += log.protein;
    carbs += log.carbs;
    fat += log.fat;
    fibre += log.fibre;
    calcium += log.calcium ?? 0;
    iron += log.iron ?? 0;
  }

  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    calories: Math.round(calories),
    protein: r1(protein),
    carbs: r1(carbs),
    fat: r1(fat),
    fibre: r1(fibre),
    calcium: Math.round(calcium),
    iron: r1(iron),
    mealCount: logs.length,
  };
}

export interface FitnessDailySummary {
  totalSteps: number;
  totalDurationMinutes: number;
  totalDistanceKm: number;
  totalWaterMl: number;
  latestSleepHours: number;
}

export function calculateFitnessDailySummary(logs: FitnessLogEntry[]): FitnessDailySummary {
  let totalSteps = 0;
  let totalDurationMinutes = 0;
  let totalDistanceKm = 0;
  let totalWaterMl = 0;
  let latestSleepHours = 0;

  for (const log of logs) {
    totalSteps += log.steps ?? 0;
    totalDurationMinutes += log.durationMinutes ?? 0;
    totalDistanceKm += log.distanceKm ?? 0;
    totalWaterMl += log.waterMl ?? 0;
    if (log.activityType === 'sleep' && (log.sleepHours ?? 0) > 0) {
      latestSleepHours = log.sleepHours ?? 0;
    }
  }

  return {
    totalSteps: Math.round(totalSteps),
    totalDurationMinutes: Math.round(totalDurationMinutes),
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    totalWaterMl: Math.round(totalWaterMl),
    latestSleepHours: Math.round(latestSleepHours * 10) / 10,
  };
}

export interface LifeBalanceDimension {
  key: 'tasks' | 'habits' | 'fitness' | 'nutrition' | 'finance' | 'reflection';
  score: number;
  hasData: boolean;
}

export function calculateLifeBalance(params: {
  todayTasks: TaskItem[];
  habits: HabitItem[];
  habitLogs: HabitLog[];
  todayFitness: FitnessDailySummary;
  stepGoal: number;
  waterGoalMl: number;
  todayNutrition: NutritionTotals;
  monthlyIncomePaise: number;
  monthlyExpensePaise: number;
  recentReflections: ReflectionEntry[];
  todayDateStr: string;
}): LifeBalanceDimension[] {
  const taskProg = calculateDailyTaskProgress(params.todayTasks);
  const activeHabits = params.habits.filter((h) => h.active);
  const habitAvg =
    activeHabits.length === 0
      ? 0
      : Math.round(
          activeHabits.reduce(
            (sum, h) => sum + calculateHabitStreak(h, params.habitLogs, params.todayDateStr).weeklyConsistency,
            0,
          ) / activeHabits.length,
        );

  const stepPct = params.stepGoal > 0 ? Math.min(100, Math.round((params.todayFitness.totalSteps / params.stepGoal) * 100)) : 0;
  const waterPct = params.waterGoalMl > 0 ? Math.min(100, Math.round((params.todayFitness.totalWaterMl / params.waterGoalMl) * 100)) : 0;
  const fitnessHasData = params.todayFitness.totalSteps > 0 || params.todayFitness.totalWaterMl > 0 || params.todayFitness.totalDurationMinutes > 0;
  const fitnessScore = fitnessHasData ? Math.round((stepPct + waterPct) / 2) : 0;

  const nutritionHasData = params.todayNutrition.mealCount > 0;
  const nutritionScore = nutritionHasData ? Math.min(100, params.todayNutrition.mealCount * 33) : 0;

  const financeHasData = params.monthlyIncomePaise > 0 || params.monthlyExpensePaise > 0;
  const financeScore = !financeHasData
    ? 0
    : params.monthlyIncomePaise > 0
      ? Math.max(0, Math.min(100, Math.round(((params.monthlyIncomePaise - params.monthlyExpensePaise) / params.monthlyIncomePaise) * 100) + 50))
      : 50;

  const reflectionHasData = params.recentReflections.length > 0;
  const reflectionScore = Math.min(100, params.recentReflections.length * 20);

  return [
    { key: 'tasks', score: taskProg.completionPercent, hasData: taskProg.activePlannedTotal > 0 },
    { key: 'habits', score: habitAvg, hasData: activeHabits.length > 0 },
    { key: 'fitness', score: fitnessScore, hasData: fitnessHasData },
    { key: 'nutrition', score: nutritionScore, hasData: nutritionHasData },
    { key: 'finance', score: financeScore, hasData: financeHasData },
    { key: 'reflection', score: reflectionScore, hasData: reflectionHasData },
  ];
}
