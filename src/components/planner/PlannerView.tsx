import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Mic,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { addDays, formatReadableDate } from '../../lib/dates/dateUtils';
import type {
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface PlannerViewProps {
  onOpenVoiceModal: () => void;
}

const EMPTY_FORM = (date: string) => ({
  id: '' as string,
  title: '',
  description: '',
  category: 'personal' as TaskCategory,
  priority: 'medium' as TaskPriority,
  plannedDate: date,
  startTime: '',
  endTime: '',
  estimatedMinutes: 30,
  reminderTime: '',
  status: 'pending' as TaskStatus,
  recurrence: 'none' as TaskRecurrence,
  notes: '',
  isExtra: false,
});

export const PlannerView: React.FC<PlannerViewProps> = ({ onOpenVoiceModal }) => {
  const { language, t } = useLanguage();
  const { todayStr, tasks, saveTask, updateTask, deleteTask, showToast } = useLifeOS();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(() => EMPTY_FORM(todayStr));
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((item) => item.plannedDate === selectedDate)
      .filter((item) => filterCategory === 'all' || item.category === filterCategory)
      .sort((a, b) => {
        const orderA = a.sortOrder ?? 9999;
        const orderB = b.sortOrder ?? 9999;
        if (orderA !== orderB) return orderA - orderB;
        return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });
  }, [tasks, selectedDate, filterCategory]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM(selectedDate));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setForm({
      id: task.id,
      title: task.title,
      description: task.description || '',
      category: task.category,
      priority: task.priority,
      plannedDate: task.plannedDate,
      startTime: task.startTime || '',
      endTime: task.endTime || '',
      estimatedMinutes: task.estimatedMinutes ?? 30,
      reminderTime: task.reminderTime || '',
      status: task.status,
      recurrence: task.recurrence || 'none',
      notes: task.notes || '',
      isExtra: task.isExtra,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError(t.tasks.validationTitleRequired);
      return;
    }
    await saveTask({
      id: form.id || undefined,
      title: form.title.trim().slice(0, 200),
      description: form.description.trim().slice(0, 1000) || undefined,
      category: form.category,
      priority: form.priority,
      plannedDate: form.plannedDate,
      startTime: form.startTime || undefined,
      endTime: form.endTime || undefined,
      estimatedMinutes: Number(form.estimatedMinutes) || 0,
      reminderTime: form.reminderTime || undefined,
      status: form.status,
      recurrence: form.recurrence,
      notes: form.notes.trim().slice(0, 1000) || undefined,
      isExtra: form.isExtra,
      sortOrder: form.id ? undefined : filteredTasks.length + 1,
    });
    setModalOpen(false);
    showToast(t.app.saved);
  };

  const handleDuplicate = async (task: TaskItem) => {
    await saveTask({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      plannedDate: addDays(task.plannedDate, 1),
      startTime: task.startTime,
      endTime: task.endTime,
      estimatedMinutes: task.estimatedMinutes,
      reminderTime: task.reminderTime,
      status: 'pending',
      isExtra: false,
      recurrence: task.recurrence || 'none',
      notes: task.notes,
    });
    showToast(t.app.saved);
  };

  const handleSwapOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredTasks.length) return;
    const a = filteredTasks[index];
    const b = filteredTasks[targetIdx];
    await Promise.all([
      updateTask(a.id, { sortOrder: targetIdx + 1 }),
      updateTask(b.id, { sortOrder: index + 1 }),
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.tasks.plannerTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {formatReadableDate(selectedDate, language)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenVoiceModal}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-accent inline-flex items-center gap-2"
          >
            <Mic className="w-4 h-4" />
            <span>{t.app.voiceShortcut}</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.tasks.addNewTask}</span>
          </button>
        </div>
      </div>

      {/* Quick Date Strip: Today / Tomorrow / +2 Days / Specific Date */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { label: t.app.yesterday, date: addDays(todayStr, -1) },
          { label: t.app.today, date: todayStr },
          { label: t.app.tomorrow, date: addDays(todayStr, 1) },
        ].map((item) => (
          <button
            key={item.date}
            type="button"
            onClick={() => setSelectedDate(item.date)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors ${
              selectedDate === item.date
                ? 'btn-accent'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}

        <input
          type="date"
          aria-label={t.tasks.plannedDate}
          value={selectedDate}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-mono-num"
        />

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          aria-label={t.tasks.category}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="all">{t.app.all}</option>
          {(Object.keys(t.tasks.categories) as TaskCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {t.tasks.categories[cat]}
            </option>
          ))}
        </select>
      </div>

      {/* Task Schedule List */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <p className="text-base text-slate-600 dark:text-slate-300">{t.tasks.emptyToday}</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{t.tasks.addNewTask}</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTasks.map((task, idx) => (
              <li
                key={task.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-accent min-w-[44px]">
                      {task.startTime || '--:--'}
                    </span>
                    <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                      {task.title}
                    </p>
                  </div>
                  {task.description && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 pl-[52px]">
                      {task.description}
                    </p>
                  )}
                  <div className="mt-1.5 pl-[52px] flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{t.tasks.categories[task.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.tasks.priorities[task.priority]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.tasks.statuses[task.status]}</span>
                    {task.recurrence && task.recurrence !== 'none' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t.tasks.recurrences[task.recurrence]}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-[52px] sm:pl-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleSwapOrder(idx, -1)}
                    aria-label={t.tasks.moveUp}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === filteredTasks.length - 1}
                    onClick={() => handleSwapOrder(idx, 1)}
                    aria-label={t.tasks.moveDown}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(task)}
                    aria-label={`${t.tasks.duplicate}: ${task.title}`}
                    title={t.tasks.duplicate}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    aria-label={`${t.app.edit}: ${task.title}`}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    aria-label={`${t.app.delete}: ${task.title}`}
                    className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? t.tasks.editTask : t.tasks.addNewTask}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {form.id ? t.tasks.editTask : t.tasks.addNewTask}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t.app.close}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block text-sm font-medium">
              {t.tasks.taskTitle}
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t.tasks.taskTitlePlaceholder}
                className="mt-1 w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>

            <label className="block text-sm font-medium">
              {t.tasks.description}
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={t.tasks.descriptionPlaceholder}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                {t.tasks.category}
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as TaskCategory })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  {(Object.keys(t.tasks.categories) as TaskCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {t.tasks.categories[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                {t.tasks.priority}
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {t.tasks.priorities[p]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="block text-sm font-medium">
                {t.tasks.plannedDate}
                <input
                  type="date"
                  value={form.plannedDate}
                  onChange={(e) => setForm({ ...form, plannedDate: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
              <label className="block text-sm font-medium">
                {t.tasks.startTime}
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
              <label className="block text-sm font-medium">
                {t.tasks.endTime}
                <input
                  type="time"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                {t.tasks.recurrence}
                <select
                  value={form.recurrence}
                  onChange={(e) => setForm({ ...form, recurrence: e.target.value as TaskRecurrence })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  {(['none', 'daily', 'weekly', 'monthly'] as TaskRecurrence[]).map((r) => (
                    <option key={r} value={r}>
                      {t.tasks.recurrences[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                {t.tasks.reminderTime}
                <input
                  type="time"
                  value={form.reminderTime}
                  onChange={(e) => setForm({ ...form, reminderTime: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-num"
                />
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl btn-accent text-sm font-semibold"
              >
                {form.id ? t.app.update : t.app.save}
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
            await deleteTask(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
