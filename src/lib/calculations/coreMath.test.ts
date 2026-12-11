import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyTaskProgress,
  calculateExpenseSummary,
  calculateHabitStreak,
  calculateNutritionTotals,
  formatINR,
  rupeesToPaise,
} from './coreMath';
import type { ExpenseItem, FoodLogEntry, HabitItem, HabitLog, TaskItem } from '../../types/lifeos';

test('calculateDailyTaskProgress excludes cancelled tasks and keeps extra achievements separate', () => {
  const tasks: TaskItem[] = [
    { id: '1', ownerUid: 'u1', title: 'Walk', category: 'fitness', priority: 'high', plannedDate: '2026-12-11', status: 'completed', isExtra: false },
    { id: '2', ownerUid: 'u1', title: 'Read', category: 'learning', priority: 'medium', plannedDate: '2026-12-11', status: 'completed', isExtra: false },
    { id: '3', ownerUid: 'u1', title: 'Pay bill', category: 'finance', priority: 'high', plannedDate: '2026-12-11', status: 'pending', isExtra: false },
    { id: '4', ownerUid: 'u1', title: 'Cancelled errand', category: 'other', priority: 'low', plannedDate: '2026-12-11', status: 'cancelled', isExtra: false },
    { id: '5', ownerUid: 'u1', title: 'Helped neighbour', category: 'family', priority: 'medium', plannedDate: '2026-12-11', status: 'completed', isExtra: true },
  ];
  const prog = calculateDailyTaskProgress(tasks);
  assert.equal(prog.activePlannedTotal, 3);
  assert.equal(prog.completedPlanned, 2);
  assert.equal(prog.cancelledPlanned, 1);
  assert.equal(prog.extraCompleted, 1);
  assert.equal(prog.completionPercent, 67);
});

test('calculateHabitStreak deduplicates same-day logs and preserves streak if today is still in progress', () => {
  const habit: HabitItem = {
    id: 'h1',
    ownerUid: 'u1',
    name: 'Morning Walk',
    frequency: 'daily',
    startDate: '2026-12-01',
    active: true,
  };
  const logs: HabitLog[] = [
    { id: 'l1', ownerUid: 'u1', habitId: 'h1', date: '2026-12-08', completed: true },
    { id: 'l2', ownerUid: 'u1', habitId: 'h1', date: '2026-12-09', completed: true },
    { id: 'l3', ownerUid: 'u1', habitId: 'h1', date: '2026-12-09', completed: true }, // duplicate date
    { id: 'l4', ownerUid: 'u1', habitId: 'h1', date: '2026-12-10', completed: true },
  ];
  const statsBeforeTodayDone = calculateHabitStreak(habit, logs, '2026-12-11');
  assert.equal(statsBeforeTodayDone.currentStreak, 3);
  assert.equal(statsBeforeTodayDone.longestStreak, 3);
  assert.equal(statsBeforeTodayDone.completedToday, false);

  const statsAfterTodayDone = calculateHabitStreak(
    habit,
    [...logs, { id: 'l5', ownerUid: 'u1', habitId: 'h1', date: '2026-12-11', completed: true }],
    '2026-12-11',
  );
  assert.equal(statsAfterTodayDone.currentStreak, 4);
  assert.equal(statsAfterTodayDone.longestStreak, 4);
  assert.equal(statsAfterTodayDone.completedToday, true);
});

test('paise-safe INR arithmetic avoids floating-point errors', () => {
  const a = rupeesToPaise('19.99');
  const b = rupeesToPaise('0.01');
  const c = rupeesToPaise('250.50');
  assert.equal(a, 1999);
  assert.equal(b, 1);
  assert.equal(a + b, 2000);
  assert.equal(formatINR(a + b), '₹20');
  assert.equal(formatINR(c), '₹250.50');
  assert.equal(formatINR(12545000), '₹1,25,450');
});

test('calculateExpenseSummary computes income, expenses, balance, and monthly category totals', () => {
  const expenses: ExpenseItem[] = [
    { id: 'e1', ownerUid: 'u1', amountPaise: 5000000, type: 'income', category: 'salary', date: '2026-12-01', description: 'Pension', paymentMethod: 'bank', isRecurring: true },
    { id: 'e2', ownerUid: 'u1', amountPaise: 25000, type: 'expense', category: 'food', date: '2026-12-11', description: 'Vegetables', paymentMethod: 'cash', isRecurring: false },
    { id: 'e3', ownerUid: 'u1', amountPaise: 120050, type: 'expense', category: 'medical', date: '2026-12-10', description: 'Pharmacy', paymentMethod: 'upi', isRecurring: false },
  ];
  const summary = calculateExpenseSummary(expenses, '2026-12', '2026-12-11');
  assert.equal(summary.totalIncomePaise, 5000000);
  assert.equal(summary.totalExpensePaise, 145050);
  assert.equal(summary.balancePaise, 4854950);
  assert.equal(summary.monthlyNetSavingsPaise, 4854950);
  assert.equal(summary.monthlyExcessSpendingPaise, 0);
  assert.equal(summary.todayExpensePaise, 25000);
  assert.equal(summary.byCategoryPaise.food, 25000);
  assert.equal(summary.byCategoryPaise.medical, 120050);
});

test('calculateExpenseSummary reports Excess Spending and 0 Net Savings when expenses exceed income', () => {
  const expenses: ExpenseItem[] = [
    { id: 'i1', ownerUid: 'u1', amountPaise: 100000, type: 'income', category: 'salary', date: '2026-12-01', description: 'Income', paymentMethod: 'bank', isRecurring: false },
    { id: 'e1', ownerUid: 'u1', amountPaise: 175000, type: 'expense', category: 'medical', date: '2026-12-10', description: 'Clinic', paymentMethod: 'upi', isRecurring: false },
  ];
  const summary = calculateExpenseSummary(expenses, '2026-12', '2026-12-10');
  assert.equal(summary.monthlyNetSavingsPaise, 0);
  assert.equal(summary.monthlyExcessSpendingPaise, 75000);
});

test('calculateNutritionTotals sums macros and micronutrients accurately', () => {
  const logs: FoodLogEntry[] = [
    { id: 'f1', ownerUid: 'u1', date: '2026-12-11', mealType: 'breakfast', foodName: 'Idli', quantity: 3, unit: 'piece', calories: 174, protein: 6, carbs: 36, fat: 0.6, fibre: 2.4, calcium: 30, iron: 1.5, isVerified: true },
    { id: 'f2', ownerUid: 'u1', date: '2026-12-11', mealType: 'breakfast', foodName: 'Boiled Egg', quantity: 1, unit: 'egg', calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, fibre: 0, calcium: 25, iron: 0.6, isVerified: true },
  ];
  const totals = calculateNutritionTotals(logs);
  assert.equal(totals.calories, 252);
  assert.equal(totals.protein, 12.3);
  assert.equal(totals.fibre, 2.4);
  assert.equal(totals.calcium, 55);
  assert.equal(totals.iron, 2.1);
});
