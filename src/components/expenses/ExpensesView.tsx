import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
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
import {
  calculateExpenseSummary,
  formatINR,
  paiseToRupeesNumber,
  rupeesToPaise,
} from '../../lib/calculations/coreMath';
import { getMonthKey } from '../../lib/dates/dateUtils';
import type {
  ExpenseCategory,
  ExpenseItem,
  ExpenseType,
  PaymentMethod,
} from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'food',
  'bills',
  'transport',
  'medical',
  'shopping',
  'household',
  'education',
  'personal',
  'entertainment',
  'salary',
  'other',
];

interface ExpensesViewProps {
  initialSubTab?: string;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({ initialSubTab }) => {
  const { t } = useLanguage();
  const {
    todayStr,
    expenses,
    budgets,
    saveExpense,
    deleteExpense,
    saveBudget,
    deleteBudget,
    showToast,
  } = useLifeOS();

  const [periodView, setPeriodView] = useState<'monthly' | 'yearly'>('monthly');
  const [activeMonth, setActiveMonth] = useState(getMonthKey(todayStr));
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | ExpenseType>('all');
  const [filterCat, setFilterCat] = useState<string>('all');

  // Form state
  const [editId, setEditId] = useState<string>('');
  const [txType, setTxType] = useState<ExpenseType>(initialSubTab === 'income' ? 'income' : 'expense');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(initialSubTab === 'income' ? 'salary' : 'food');
  const [date, setDate] = useState(todayStr);
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [isRecurring, setIsRecurring] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Budget / Savings modals
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetCat, setBudgetCat] = useState<ExpenseCategory>('food');
  const [budgetLimitStr, setBudgetLimitStr] = useState('5000');

  const [savingsModal, setSavingsModal] = useState(false);
  const [savingsTitle, setSavingsTitle] = useState('');
  const [savingsTargetStr, setSavingsTargetStr] = useState('');
  const [savingsSavedStr, setSavingsSavedStr] = useState('0');

  const [deleteTarget, setDeleteTarget] = useState<ExpenseItem | null>(null);

  const budgetSectionRef = useRef<HTMLElement | null>(null);
  const chartSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (initialSubTab === 'income') {
      setTxType('income');
      setCategory('salary');
    } else if (initialSubTab === 'expense') {
      setTxType('expense');
      setCategory('food');
    } else if (initialSubTab === 'budget' || initialSubTab === 'savings') {
      budgetSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (initialSubTab === 'reports') {
      chartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [initialSubTab]);

  const summary = useMemo(
    () => calculateExpenseSummary(expenses, activeMonth, todayStr),
    [expenses, activeMonth, todayStr],
  );

  const activeYear = activeMonth.slice(0, 4);
  const displayIncomePaise = periodView === 'monthly' ? summary.monthlyIncomePaise : summary.yearlyIncomePaise;
  const displayExpensePaise = periodView === 'monthly' ? summary.monthlyExpensePaise : summary.yearlyExpensePaise;
  const displayNetSavingsPaise =
    periodView === 'monthly' ? summary.monthlyNetSavingsPaise : summary.yearlyNetSavingsPaise;
  const displayExcessSpendingPaise =
    periodView === 'monthly' ? summary.monthlyExcessSpendingPaise : summary.yearlyExcessSpendingPaise;

  const activeCategoryMap =
    periodView === 'monthly' ? summary.byCategoryPaise : summary.byCategoryYearlyPaise;

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const prefix = periodView === 'monthly' ? activeMonth : activeYear;
    return expenses
      .filter((item) => item.date.startsWith(prefix))
      .filter((item) => filterType === 'all' || item.type === filterType)
      .filter((item) => filterCat === 'all' || item.category === filterCat)
      .filter((item) =>
        q
          ? item.description.toLowerCase().includes(q) ||
            (item.notes || '').toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, periodView, activeMonth, activeYear, filterType, filterCat, searchTerm]);

  const categoryChartData = useMemo(() => {
    return EXPENSE_CATEGORIES.filter((c) => c !== 'salary' && activeCategoryMap[c] > 0).map(
      (c) => ({
        category: t.expenses.categories[c],
        amount: paiseToRupeesNumber(activeCategoryMap[c]),
      }),
    );
  }, [activeCategoryMap, t.expenses.categories]);

  const monthlyBudgets = useMemo(
    () => budgets.filter((b) => !b.isSavingsGoal && (!b.month || b.month === activeMonth)),
    [budgets, activeMonth],
  );
  const savingsGoals = useMemo(() => budgets.filter((b) => b.isSavingsGoal), [budgets]);

  const resetForm = () => {
    setEditId('');
    setAmountInput('');
    setDate(todayStr);
    setDescription('');
    setPaymentMethod('upi');
    setIsRecurring(false);
    setNotes('');
    setFormError(null);
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = rupeesToPaise(amountInput);
    if (paise <= 0) {
      setFormError(t.expenses.validationAmount);
      return;
    }
    if (!description.trim()) {
      setFormError(t.tasks.validationTitleRequired);
      return;
    }
    setFormError(null);
    await saveExpense({
      id: editId || undefined,
      amountPaise: paise,
      type: txType,
      category,
      date,
      description: description.trim().slice(0, 200),
      paymentMethod,
      isRecurring,
      notes: notes.trim().slice(0, 500) || undefined,
    });
    resetForm();
    showToast(t.app.saved);
  };

  const startEdit = (item: ExpenseItem) => {
    setEditId(item.id);
    setTxType(item.type);
    setAmountInput((item.amountPaise / 100).toFixed(item.amountPaise % 100 === 0 ? 0 : 2));
    setCategory(item.category);
    setDate(item.date);
    setDescription(item.description);
    setPaymentMethod(item.paymentMethod);
    setIsRecurring(item.isRecurring);
    setNotes(item.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Category', 'Title', 'Payment', 'Amount (INR)', 'Notes'];
    const rows = filteredTransactions.map((item) => [
      item.date,
      item.type,
      item.category,
      `"${item.description.replace(/"/g, '""')}"`,
      item.paymentMethod,
      (item.amountPaise / 100).toFixed(2),
      `"${(item.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LIFEOS_Money_${periodView === 'monthly' ? activeMonth : activeYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxBar = Math.max(displayIncomePaise, displayExpensePaise, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary-natural">
            {t.expenses.title}
          </h1>
          <p className="mt-1 text-sm sm:text-base text-secondary-natural">{t.expenses.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-subtle p-1">
            <button
              type="button"
              onClick={() => setPeriodView('monthly')}
              className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                periodView === 'monthly'
                  ? 'bg-surface text-primary-natural shadow-xs font-semibold'
                  : 'text-secondary-natural'
              }`}
            >
              {t.expenses.monthlyOverview}
            </button>
            <button
              type="button"
              onClick={() => setPeriodView('yearly')}
              className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                periodView === 'yearly'
                  ? 'bg-surface text-primary-natural shadow-xs font-semibold'
                  : 'text-secondary-natural'
              }`}
            >
              {t.expenses.yearlyOverview}
            </button>
          </div>

          <input
            type="month"
            aria-label={t.reports.monthly}
            value={activeMonth}
            onChange={(e) => e.target.value && setActiveMonth(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-natural bg-surface text-sm font-mono-num text-primary-natural"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-3.5 rounded-xl border border-natural bg-surface text-sm font-medium inline-flex items-center gap-2 hover:bg-subtle text-primary-natural"
          >
            <Download className="w-4 h-4" />
            <span>{t.expenses.exportCsv}</span>
          </button>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-xl border border-natural bg-subtle px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-secondary-natural">
        <Shield className="w-4 h-4 text-accent shrink-0" />
        <span>{t.expenses.securityNote}</span>
      </div>

      {/* Financial Overview: Income, Expenses, Net Savings, Excess Spending / Remaining Balance */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        <div className="rounded-2xl border border-natural bg-surface p-4 sm:p-5 shadow-xs">
          <p className="text-xs sm:text-sm text-secondary-natural">{t.expenses.totalIncome}</p>
          <p className="mt-2 font-mono-num text-xl sm:text-2xl font-bold text-accent">
            {formatINR(displayIncomePaise)}
          </p>
        </div>

        <div className="rounded-2xl border border-natural bg-surface p-4 sm:p-5 shadow-xs">
          <p className="text-xs sm:text-sm text-secondary-natural">{t.expenses.totalExpenses}</p>
          <p className="mt-2 font-mono-num text-xl sm:text-2xl font-bold text-primary-natural">
            {formatINR(displayExpensePaise)}
          </p>
        </div>

        <div className="rounded-2xl border border-natural bg-surface p-4 sm:p-5 shadow-xs">
          <p className="text-xs sm:text-sm text-secondary-natural">{t.expenses.netSavings}</p>
          <p className="mt-2 font-mono-num text-xl sm:text-2xl font-bold text-accent">
            {formatINR(displayNetSavingsPaise)}
          </p>
        </div>

        <div className="rounded-2xl border border-natural bg-surface p-4 sm:p-5 shadow-xs">
          <p className="text-xs sm:text-sm text-secondary-natural">
            {displayExcessSpendingPaise > 0
              ? t.expenses.excessSpending
              : t.expenses.remainingBalance}
          </p>
          <p
            className={`mt-2 font-mono-num text-xl sm:text-2xl font-bold ${
              displayExcessSpendingPaise > 0 ? 'text-streak' : 'text-primary-natural'
            }`}
          >
            {displayExcessSpendingPaise > 0
              ? formatINR(displayExcessSpendingPaise)
              : formatINR(summary.balancePaise)}
          </p>
        </div>
      </div>

      {/* Simple Income vs Expense Comparison Bar */}
      <section className="rounded-2xl border border-natural bg-surface p-5 shadow-xs space-y-3 tabular-nums">
        <h2 className="font-display text-base font-bold text-primary-natural">
          {t.expenses.incomeVsExpense}
        </h2>
        <div className="space-y-2.5 text-sm">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-secondary-natural">{t.expenses.totalIncome}</span>
              <span className="font-mono-num font-semibold text-accent">{formatINR(displayIncomePaise)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round((displayIncomePaise / maxBar) * 100)}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-secondary-natural">{t.expenses.totalExpenses}</span>
              <span className="font-mono-num font-semibold text-primary-natural">{formatINR(displayExpensePaise)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.round((displayExpensePaise / maxBar) * 100)}%`,
                  backgroundColor: displayExcessSpendingPaise > 0 ? 'var(--warm-orange)' : '#78716c',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Plain-Language Add Expense / Add Income Form */}
      <form
        onSubmit={handleSaveTransaction}
        className="rounded-2xl border border-natural bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-primary-natural">
            {editId
              ? t.expenses.editTransaction
              : txType === 'income'
                ? t.expenses.addIncomeBtn
                : t.expenses.addExpenseBtn}
          </h2>
          <div className="inline-flex rounded-xl bg-subtle p-1">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                if (category === 'salary') setCategory('food');
              }}
              className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                txType === 'expense'
                  ? 'bg-surface text-primary-natural shadow-xs'
                  : 'text-secondary-natural'
              }`}
            >
              {t.expenses.addExpenseBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                if (category === 'food') setCategory('salary');
              }}
              className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                txType === 'income'
                  ? 'bg-surface text-primary-natural shadow-xs'
                  : 'text-secondary-natural'
              }`}
            >
              {t.expenses.addIncomeBtn}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="sm:col-span-3 block text-sm font-medium text-primary-natural">
            {t.expenses.amountRupees}
            <input
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="250"
              className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-natural bg-canvas text-base font-mono-num text-primary-natural"
            />
          </label>
          <label className="sm:col-span-5 block text-sm font-medium text-primary-natural">
            {t.expenses.description}
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.expenses.descriptionPlaceholder}
              className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-natural bg-canvas text-base text-primary-natural"
            />
          </label>
          <label className="sm:col-span-4 block text-sm font-medium text-primary-natural">
            {t.expenses.category}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.expenses.categories[c]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-3 block text-sm font-medium text-primary-natural">
            {t.expenses.date}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
            />
          </label>
          <label className="sm:col-span-3 block text-sm font-medium text-primary-natural">
            {t.expenses.paymentMethod}
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              {(['cash', 'upi', 'bank', 'card', 'other'] as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {t.expenses.payments[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-6 block text-sm font-medium text-primary-natural">
            {t.expenses.notes}
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.expenses.notes}
              className="mt-1 w-full min-h-[46px] px-3.5 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            />
          </label>
        </div>

        <label className="flex items-center gap-2.5 min-h-[40px] text-sm text-secondary-natural cursor-pointer">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="w-5 h-5 rounded accent-[var(--accent-primary)]"
          />
          <span>{t.expenses.isRecurring}</span>
        </label>

        {formError && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-400 font-medium">
            {formError}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>
              {editId
                ? t.app.update
                : txType === 'income'
                  ? t.expenses.addIncomeBtn
                  : t.expenses.addExpenseBtn}
            </span>
          </button>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[48px] px-4 rounded-xl border border-natural bg-subtle text-sm font-medium text-primary-natural"
            >
              {t.app.cancel}
            </button>
          )}
        </div>
      </form>

      {/* Budgets, Savings Goals & Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          ref={budgetSectionRef}
          className="lg:col-span-6 rounded-2xl border border-natural bg-surface p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-primary-natural">
              {t.expenses.budgetsTitle}
            </h2>
            <button
              type="button"
              onClick={() => setBudgetModal(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-accent-soft text-accent text-xs font-semibold"
            >
              + {t.expenses.addBudget}
            </button>
          </div>

          {monthlyBudgets.length === 0 ? (
            <p className="text-sm text-secondary-natural">{t.app.noDataYet}</p>
          ) : (
            <div className="space-y-3.5">
              {monthlyBudgets.map((b) => {
                const cat = (b.category || 'other') as ExpenseCategory;
                const spent = summary.byCategoryPaise[cat] || 0;
                const limitVal = b.limitPaise || 1;
                const pct = Math.round((spent / limitVal) * 100);
                const over = pct > 100;
                const near = pct >= 80 && pct <= 100;
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-primary-natural">
                        {t.expenses.categories[cat]}
                      </span>
                      <div className="flex items-center gap-2 font-mono-num text-xs text-primary-natural">
                        <span>
                          {formatINR(spent)} / {formatINR(limitVal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteBudget(b.id)}
                          aria-label={t.app.delete}
                          className="text-secondary-natural hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-2.5 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: over
                            ? '#dc2626'
                            : near
                              ? 'var(--warm-orange)'
                              : 'var(--accent-primary)',
                        }}
                      />
                    </div>
                    <p
                      className={`text-xs inline-flex items-center gap-1 ${
                        over
                          ? 'text-rose-700 dark:text-rose-400 font-semibold'
                          : near
                            ? 'text-streak font-medium'
                            : 'text-secondary-natural'
                      }`}
                    >
                      {(over || near) && <AlertTriangle className="w-3.5 h-3.5" />}
                      <span>
                        {over
                          ? t.expenses.budgetExceeded
                          : near
                            ? t.expenses.budgetNear
                            : t.expenses.budgetOk}{' '}
                        ({pct}%)
                      </span>
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Savings Goals */}
          <div className="pt-4 border-t border-natural space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-primary-natural">
                {t.expenses.savingsTitle}
              </h3>
              <button
                type="button"
                onClick={() => setSavingsModal(true)}
                className="min-h-[38px] px-3 rounded-xl border border-natural bg-subtle text-xs font-semibold text-primary-natural"
              >
                + {t.expenses.addSavingsGoal}
              </button>
            </div>
            {savingsGoals.map((g) => {
              const target = g.targetPaise || 1;
              const saved = g.savedPaise || 0;
              const pct = Math.min(100, Math.round((saved / target) * 100));
              return (
                <div key={g.id} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-primary-natural">{g.title}</span>
                    <div className="flex items-center gap-2 font-mono-num text-xs text-primary-natural">
                      <span>
                        {formatINR(saved)} / {formatINR(target)} ({pct}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteBudget(g.id)}
                        aria-label={t.app.delete}
                        className="text-secondary-natural hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent-primary)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          ref={chartSectionRef}
          className="lg:col-span-6 rounded-2xl border border-natural bg-surface p-5 shadow-xs"
        >
          <h2 className="font-display text-base font-bold text-primary-natural mb-4">
            {t.expenses.categoryBreakdown}
          </h2>
          {categoryChartData.length === 0 ? (
            <p className="text-sm text-secondary-natural py-10 text-center">
              {t.reports.noChartData}
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,113,108,0.2)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#78716c' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={110}
                    tick={{ fontSize: 12, fill: '#78716c' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `₹${Number(val).toLocaleString('en-IN')}`,
                      t.expenses.typeExpense,
                    ]}
                  />
                  <Bar
                    dataKey="amount"
                    fill="var(--accent-primary)"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Money History with Search & Filters */}
      <section className="rounded-2xl border border-natural bg-surface shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-natural flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-primary-natural">
            {t.expenses.historyTitle}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-secondary-natural absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.app.search}
                aria-label={t.app.search}
                className="min-h-[42px] pl-9 pr-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural w-full sm:w-48"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | ExpenseType)}
              aria-label={t.app.filter}
              className="min-h-[42px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              <option value="all">{t.app.all}</option>
              <option value="expense">{t.expenses.typeExpense}</option>
              <option value="income">{t.expenses.typeIncome}</option>
            </select>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              aria-label={t.expenses.category}
              className="min-h-[42px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              <option value="all">{t.app.all}</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.expenses.categories[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <p className="p-8 text-center text-sm text-secondary-natural">{t.expenses.emptyExpenses}</p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filteredTransactions.map((item) => (
              <li key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-medium text-primary-natural truncate">
                    {item.description}
                  </p>
                  <p className="text-xs text-secondary-natural mt-0.5 tabular-nums">
                    {item.date} · {t.expenses.categories[item.category]} · {t.expenses.payments[item.paymentMethod]}
                    {item.isRecurring ? ` · ${t.tasks.recurrences.monthly}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono-num text-sm sm:text-base font-bold ${
                      item.type === 'income' ? 'text-accent' : 'text-primary-natural'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'}
                    {formatINR(item.amountPaise)}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`${t.app.edit}: ${item.description}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl text-secondary-natural hover:bg-subtle flex items-center justify-center"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`${t.app.delete}: ${item.description}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl text-secondary-natural hover:text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Budget Modal */}
      {budgetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const paise = rupeesToPaise(budgetLimitStr);
              if (paise <= 0) return;
              await saveBudget({
                month: activeMonth,
                category: budgetCat,
                limitPaise: paise,
                isSavingsGoal: false,
              });
              setBudgetModal(false);
              showToast(t.app.saved);
            }}
            className="w-full max-w-sm rounded-2xl bg-surface border border-natural p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-primary-natural">
                {t.expenses.addBudget}
              </h3>
              <button
                type="button"
                onClick={() => setBudgetModal(false)}
                aria-label={t.app.close}
                className="p-2 text-secondary-natural"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block text-sm font-medium text-primary-natural">
              {t.expenses.category}
              <select
                value={budgetCat}
                onChange={(e) => setBudgetCat(e.target.value as ExpenseCategory)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
              >
                {EXPENSE_CATEGORIES.filter((c) => c !== 'salary').map((c) => (
                  <option key={c} value={c}>
                    {t.expenses.categories[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-primary-natural">
              {t.expenses.budgetLimit}
              <input
                type="text"
                inputMode="decimal"
                value={budgetLimitStr}
                onChange={(e) => setBudgetLimitStr(e.target.value)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBudgetModal(false)}
                className="min-h-[42px] px-4 rounded-xl border border-natural text-sm text-primary-natural"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl btn-accent text-sm font-semibold"
              >
                {t.app.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Savings Goal Modal */}
      {savingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const targetPaise = rupeesToPaise(savingsTargetStr);
              const savedPaise = rupeesToPaise(savingsSavedStr);
              if (!savingsTitle.trim() || targetPaise <= 0) return;
              await saveBudget({
                isSavingsGoal: true,
                title: savingsTitle.trim().slice(0, 120),
                targetPaise,
                savedPaise,
              });
              setSavingsTitle('');
              setSavingsTargetStr('');
              setSavingsSavedStr('0');
              setSavingsModal(false);
              showToast(t.app.saved);
            }}
            className="w-full max-w-sm rounded-2xl bg-surface border border-natural p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-primary-natural">
                {t.expenses.addSavingsGoal}
              </h3>
              <button
                type="button"
                onClick={() => setSavingsModal(false)}
                aria-label={t.app.close}
                className="p-2 text-secondary-natural"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block text-sm font-medium text-primary-natural">
              {t.expenses.goalTitle}
              <input
                type="text"
                required
                value={savingsTitle}
                onChange={(e) => setSavingsTitle(e.target.value)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
              />
            </label>
            <label className="block text-sm font-medium text-primary-natural">
              {t.expenses.targetAmount}
              <input
                type="text"
                inputMode="decimal"
                required
                value={savingsTargetStr}
                onChange={(e) => setSavingsTargetStr(e.target.value)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
              />
            </label>
            <label className="block text-sm font-medium text-primary-natural">
              {t.expenses.savedAmount}
              <input
                type="text"
                inputMode="decimal"
                value={savingsSavedStr}
                onChange={(e) => setSavingsSavedStr(e.target.value)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSavingsModal(false)}
                className="min-h-[42px] px-4 rounded-xl border border-natural text-sm text-primary-natural"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl btn-accent text-sm font-semibold"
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
            await deleteExpense(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
