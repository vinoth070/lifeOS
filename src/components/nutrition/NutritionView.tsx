import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { calculateNutritionTotals } from '../../lib/calculations/coreMath';
import {
  HOUSEHOLD_MEAL_IDEAS,
  VERIFIED_FOOD_DATABASE,
  type HouseholdMealIdea,
} from '../../lib/nutrition/foodDatabase';
import type { FoodLogEntry, MealType } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

const MEAL_ORDER: MealType[] = ['breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner'];

export const NutritionView: React.FC = () => {
  const { language, t } = useLanguage();
  const { todayStr, foodLogs, saveFoodLog, deleteFoodLog, showToast } = useLifeOS();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [mode, setMode] = useState<'verified' | 'custom'>('verified');
  const [selectedFoodId, setSelectedFoodId] = useState(VERIFIED_FOOD_DATABASE[0].id);
  const [quantity, setQuantity] = useState('2');

  // Custom entry fields
  const [customName, setCustomName] = useState('');
  const [customUnit, setCustomUnit] = useState('serving');
  const [customCal, setCustomCal] = useState('150');
  const [customProtein, setCustomProtein] = useState('5');
  const [customCarbs, setCustomCarbs] = useState('22');
  const [customFat, setCustomFat] = useState('4');
  const [customFibre, setCustomFibre] = useState('2');
  const [deleteTarget, setDeleteTarget] = useState<FoodLogEntry | null>(null);

  const dayLogs = useMemo(
    () => foodLogs.filter((f) => f.date === selectedDate),
    [foodLogs, selectedDate],
  );
  const totals = useMemo(() => calculateNutritionTotals(dayLogs), [dayLogs]);

  const selectedFood = useMemo(
    () => VERIFIED_FOOD_DATABASE.find((f) => f.id === selectedFoodId) || VERIFIED_FOOD_DATABASE[0],
    [selectedFoodId],
  );

  const qtyNum = Math.max(0.25, Number(quantity) || 1);

  const handleAddFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'verified') {
      const r1 = (v: number) => Math.round(v * qtyNum * 10) / 10;
      await saveFoodLog({
        date: selectedDate,
        mealType,
        foodName: language === 'ta' ? selectedFood.nameTa : selectedFood.nameEn,
        foodId: selectedFood.id,
        quantity: qtyNum,
        unit: language === 'ta' ? selectedFood.unitTa : selectedFood.unitEn,
        servingSize: selectedFood.servingSize,
        calories: Math.round(selectedFood.calories * qtyNum),
        protein: r1(selectedFood.protein),
        carbs: r1(selectedFood.carbs),
        fat: r1(selectedFood.fat),
        fibre: r1(selectedFood.fibre),
        calcium: Math.round(selectedFood.calcium * qtyNum),
        iron: r1(selectedFood.iron),
        isVerified: true,
        preparation: language === 'ta' ? selectedFood.preparationTa : selectedFood.preparationEn,
      });
    } else {
      if (!customName.trim()) return;
      await saveFoodLog({
        date: selectedDate,
        mealType,
        foodName: customName.trim().slice(0, 160),
        quantity: qtyNum,
        unit: customUnit.trim().slice(0, 40) || 'serving',
        calories: Math.max(0, Math.round((Number(customCal) || 0) * qtyNum)),
        protein: Math.max(0, Math.round((Number(customProtein) || 0) * qtyNum * 10) / 10),
        carbs: Math.max(0, Math.round((Number(customCarbs) || 0) * qtyNum * 10) / 10),
        fat: Math.max(0, Math.round((Number(customFat) || 0) * qtyNum * 10) / 10),
        fibre: Math.max(0, Math.round((Number(customFibre) || 0) * qtyNum * 10) / 10),
        isVerified: false,
      });
      setCustomName('');
    }
    showToast(t.app.saved);
  };

  const handleLogMealIdea = async (idea: HouseholdMealIdea) => {
    for (const fid of idea.foodIds) {
      const item = VERIFIED_FOOD_DATABASE.find((f) => f.id === fid);
      if (!item) continue;
      await saveFoodLog({
        date: selectedDate,
        mealType: idea.mealType,
        foodName: language === 'ta' ? item.nameTa : item.nameEn,
        foodId: item.id,
        quantity: 1,
        unit: language === 'ta' ? item.unitTa : item.unitEn,
        servingSize: item.servingSize,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        fibre: item.fibre,
        calcium: item.calcium,
        iron: item.iron,
        isVerified: true,
        preparation: language === 'ta' ? item.preparationTa : item.preparationEn,
      });
    }
    showToast(t.app.saved);
  };

  const alternativeItems = useMemo(
    () =>
      selectedFood.alternatives
        .map((altId) => VERIFIED_FOOD_DATABASE.find((f) => f.id === altId))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [selectedFood],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.nutrition.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.nutrition.subtitle}</p>
        </div>
        <input
          type="date"
          aria-label={t.expenses.date}
          value={selectedDate}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-mono-num self-start sm:self-auto"
        />
      </div>

      {/* Accuracy & Safety Disclaimer */}
      <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 px-4 py-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {t.nutrition.accuracyNotice}
      </p>

      {/* Daily Nutrition Totals Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-4 tabular-nums">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.calories}</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              {totals.calories} <span className="text-xs font-normal text-slate-500">{t.nutrition.kcal}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.protein}</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-accent">
              {totals.protein}{t.nutrition.grams}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.fibre}</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {totals.fibre}{t.nutrition.grams}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.carbs}</p>
            <p className="mt-1 font-mono-num text-xl font-bold">{totals.carbs}{t.nutrition.grams}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.fat}</p>
            <p className="mt-1 font-mono-num text-xl font-bold">{totals.fat}{t.nutrition.grams}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.calcium}</p>
            <p className="mt-1 font-mono-num text-xl font-bold">{totals.calcium}{t.nutrition.mg}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.nutrition.iron}</p>
            <p className="mt-1 font-mono-num text-xl font-bold">{totals.iron}{t.nutrition.mg}</p>
          </div>
        </div>
      </section>

      {/* Add Food Item Form */}
      <form
        onSubmit={handleAddFood}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold">{t.nutrition.logFood}</h2>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setMode('verified')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium ${
                mode === 'verified'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t.nutrition.verifiedTag}
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium ${
                mode === 'custom'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t.nutrition.customFood}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="sm:col-span-4 block text-sm font-medium">
            {t.nutrition.mealType}
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {MEAL_ORDER.map((m) => (
                <option key={m} value={m}>
                  {t.nutrition.meals[m]}
                </option>
              ))}
            </select>
          </label>

          {mode === 'verified' ? (
            <label className="sm:col-span-6 block text-sm font-medium">
              {t.nutrition.chooseVerifiedFood}
              <select
                value={selectedFoodId}
                onChange={(e) => setSelectedFoodId(e.target.value)}
                className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {VERIFIED_FOOD_DATABASE.map((f) => (
                  <option key={f.id} value={f.id}>
                    {language === 'ta' ? f.nameTa : f.nameEn} ({f.servingSize})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="sm:col-span-6 block text-sm font-medium">
              {t.nutrition.foodName}
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="mt-1 w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>
          )}

          <label className="sm:col-span-2 block text-sm font-medium">
            {t.nutrition.quantity}
            <input
              type="number"
              step="0.5"
              min="0.25"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
            />
          </label>
        </div>

        {mode === 'verified' ? (
          <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 tabular-nums">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {selectedFood.source}
            </span>
            <span aria-hidden="true">·</span>
            <span>{Math.round(selectedFood.calories * qtyNum)} {t.nutrition.kcal}</span>
            <span aria-hidden="true">·</span>
            <span>{t.nutrition.protein}: {(selectedFood.protein * qtyNum).toFixed(1)}{t.nutrition.grams}</span>
            <span aria-hidden="true">·</span>
            <span>{t.nutrition.fibre}: {(selectedFood.fibre * qtyNum).toFixed(1)}{t.nutrition.grams}</span>
            {alternativeItems.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {t.nutrition.alternativesTitle}:{' '}
                  {alternativeItems.map((a) => (language === 'ta' ? a.nameTa : a.nameEn)).join(', ')}
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <label className="text-xs font-medium">
              {t.nutrition.unit}
              <input value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            </label>
            <label className="text-xs font-medium">
              {t.nutrition.calories}
              <input type="number" value={customCal} onChange={(e) => setCustomCal(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num" />
            </label>
            <label className="text-xs font-medium">
              {t.nutrition.protein}
              <input type="number" step="0.1" value={customProtein} onChange={(e) => setCustomProtein(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num" />
            </label>
            <label className="text-xs font-medium">
              {t.nutrition.carbs}
              <input type="number" step="0.1" value={customCarbs} onChange={(e) => setCustomCarbs(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num" />
            </label>
            <label className="text-xs font-medium">
              {t.nutrition.fat}
              <input type="number" step="0.1" value={customFat} onChange={(e) => setCustomFat(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num" />
            </label>
            <label className="text-xs font-medium">
              {t.nutrition.fibre}
              <input type="number" step="0.1" value={customFibre} onChange={(e) => setCustomFibre(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num" />
            </label>
          </div>
        )}

        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>{t.nutrition.logFood}</span>
        </button>
      </form>

      {/* Logged Meals Grouped by Meal Category */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {dayLogs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.nutrition.emptyMeals}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {MEAL_ORDER.map((mType) => {
              const items = dayLogs.filter((l) => l.mealType === mType);
              if (items.length === 0) return null;
              return (
                <div key={mType} className="p-4 sm:p-5">
                  <h3 className="font-display text-sm font-bold text-accent mb-2.5">
                    {t.nutrition.meals[mType]}
                  </h3>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((item) => (
                      <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {item.foodName} ({item.quantity} {item.unit})
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {item.calories} {t.nutrition.kcal} · {t.nutrition.protein} {item.protein}{t.nutrition.grams} · {t.nutrition.fibre} {item.fibre}{t.nutrition.grams} ·{' '}
                            {item.isVerified ? t.nutrition.verifiedTag : t.nutrition.approxTag}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`${t.app.delete}: ${item.foodName}`}
                          className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Household Meal Ideas */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t.nutrition.mealIdeasTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.nutrition.mealIdeasSubtitle}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOUSEHOLD_MEAL_IDEAS.map((idea) => (
            <div
              key={idea.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs font-medium text-accent">{t.nutrition.meals[idea.mealType]}</p>
                <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                  {language === 'ta' ? idea.titleTa : idea.titleEn}
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                  {(language === 'ta' ? idea.itemsTa : idea.itemsEn).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {language === 'ta' ? idea.noteTa : idea.noteEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLogMealIdea(idea)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
              >
                {t.nutrition.addIdeaBtn}
              </button>
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteFoodLog(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
