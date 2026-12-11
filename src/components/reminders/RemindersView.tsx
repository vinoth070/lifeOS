import React, { useState } from 'react';
import { Bell, BellRing, Edit3, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../i18n/language-context';
import { useLifeOS } from '../../contexts/LifeOSContext';
import { dispatchDeviceNotification } from '../../hooks/useReminderNotifications';
import type { ReminderItem, ReminderRecurrence, ReminderType } from '../../types/lifeos';
import { ConfirmDialog } from '../common/ConfirmDialog';

const REMINDER_TYPES: ReminderType[] = [
  'task',
  'medicine',
  'water',
  'expense',
  'meal',
  'habit',
  'planning',
  'reflection',
];

export const RemindersView: React.FC = () => {
  const { t } = useLanguage();
  const { todayStr, reminders, saveReminder, updateReminder, deleteReminder, showToast } = useLifeOS();

  const [editId, setEditId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ReminderType>('task');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('08:00');
  const [recurring, setRecurring] = useState<ReminderRecurrence>('daily');
  const [dosage, setDosage] = useState('');
  const [notes, setNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);

  const [notifPermission, setNotifPermission] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        await dispatchDeviceNotification('LIFEOS', t.reminders.notifGranted);
      }
    } catch {
      // ignore
    }
  };

  const handleTestNotification = async () => {
    const ok = await dispatchDeviceNotification('LIFEOS', t.reminders.testNotifSent);
    showToast(ok ? t.reminders.testNotifSent : t.reminders.notifDenied);
  };

  const resetForm = () => {
    setEditId('');
    setTitle('');
    setType('task');
    setDate('');
    setTime('08:00');
    setRecurring('daily');
    setDosage('');
    setNotes('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await saveReminder({
      id: editId || undefined,
      title: title.trim().slice(0, 160),
      type,
      date: date || undefined,
      time,
      recurring,
      enabled: true,
      medicineDosage: type === 'medicine' ? dosage.trim().slice(0, 120) || undefined : undefined,
      notes: notes.trim().slice(0, 400) || undefined,
    });
    resetForm();
    showToast(t.app.saved);
  };

  const startEdit = (rem: ReminderItem) => {
    setEditId(rem.id);
    setTitle(rem.title);
    setType(rem.type);
    setDate(rem.date || '');
    setTime(rem.time);
    setRecurring(rem.recurring);
    setDosage(rem.medicineDosage || '');
    setNotes(rem.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const permLabel =
    notifPermission === 'granted'
      ? t.reminders.notifGranted
      : notifPermission === 'denied'
        ? t.reminders.notifDenied
        : notifPermission === 'unsupported'
          ? t.reminders.notifUnsupported
          : t.reminders.notifDefault;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary-natural">
          {t.reminders.title}
        </h1>
        <p className="mt-1 text-sm sm:text-base text-secondary-natural">{t.reminders.subtitle}</p>
      </div>

      {/* Clear Device Notification Permission & Test Card */}
      <section className="rounded-2xl border border-natural bg-surface p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <BellRing className="w-5 h-5 text-streak shrink-0" />
              <h2 className="font-display text-base font-bold text-primary-natural">
                {t.reminders.browserNotifStatus}
              </h2>
              <span className="text-xs font-medium text-secondary-natural">· {permLabel}</span>
            </div>
            <p className="text-xs sm:text-sm text-secondary-natural max-w-2xl leading-relaxed">
              {t.reminders.notifExplanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={requestNotifications}
                className="min-h-[46px] px-4 rounded-xl btn-accent text-sm font-semibold whitespace-nowrap"
              >
                {t.reminders.enableNotif}
              </button>
            )}
            {notifPermission === 'granted' && (
              <button
                type="button"
                onClick={handleTestNotification}
                className="min-h-[46px] px-4 rounded-xl border border-natural bg-subtle hover:opacity-90 text-sm font-semibold text-primary-natural whitespace-nowrap"
              >
                {t.reminders.testNotifBtn}
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-secondary-natural border-t border-natural pt-2.5">
          {t.reminders.iosNotifNote}
        </p>
      </section>

      {/* Add / Edit Reminder Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-natural bg-surface p-5 shadow-xs space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-primary-natural">
          {editId ? t.reminders.editReminder : t.reminders.addReminder}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="sm:col-span-6 block text-sm font-medium text-primary-natural">
            {t.reminders.reminderTitle}
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.reminders.reminderTitleExample}
              className="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-natural bg-canvas text-base text-primary-natural"
            />
          </label>

          <label className="sm:col-span-3 block text-sm font-medium text-primary-natural">
            {t.reminders.reminderType}
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ReminderType)}
              className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              {REMINDER_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {t.reminders.types[rt]}
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-3 block text-sm font-medium text-primary-natural">
            {t.reminders.time}
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full min-h-[48px] px-3 rounded-xl border border-natural bg-canvas text-base font-mono-num text-primary-natural"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="sm:col-span-4 block text-sm font-medium text-primary-natural">
            {t.reminders.dateLabel}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={todayStr}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-natural bg-canvas text-sm font-mono-num text-primary-natural"
            />
          </label>

          <label className="sm:col-span-4 block text-sm font-medium text-primary-natural">
            {t.reminders.recurring}
            <select
              value={recurring}
              onChange={(e) => setRecurring(e.target.value as ReminderRecurrence)}
              className="mt-1 w-full min-h-[46px] px-3 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            >
              <option value="daily">{t.habits.frequencies.daily}</option>
              <option value="weekdays">{t.habits.frequencies.weekdays}</option>
              <option value="weekly">{t.habits.frequencies.weekly}</option>
              <option value="none">{t.tasks.recurrences.none}</option>
            </select>
          </label>

          <label className="sm:col-span-4 block text-sm font-medium text-primary-natural">
            {type === 'medicine' ? t.reminders.medicineDosage : t.reminders.notesLabel}
            <input
              type="text"
              value={type === 'medicine' ? dosage : notes}
              onChange={(e) => (type === 'medicine' ? setDosage(e.target.value) : setNotes(e.target.value))}
              placeholder={type === 'medicine' ? t.reminders.medicineDosage : t.reminders.notesPlaceholder}
              className="mt-1 w-full min-h-[46px] px-3.5 rounded-xl border border-natural bg-canvas text-sm text-primary-natural"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{editId ? t.app.update : t.app.save}</span>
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

      {/* Reminder List */}
      <section className="rounded-2xl border border-natural bg-surface shadow-xs overflow-hidden">
        {reminders.length === 0 ? (
          <p className="p-8 text-center text-sm text-secondary-natural">{t.reminders.emptyReminders}</p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {[...reminders]
              .sort((a, b) => a.time.localeCompare(b.time))
              .map((rem) => (
                <li key={rem.id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        rem.enabled ? 'bg-streak-soft text-streak' : 'bg-subtle text-secondary-natural'
                      }`}
                    >
                      <Bell className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-base font-semibold ${
                          rem.enabled ? 'text-primary-natural' : 'text-secondary-natural line-through'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <p className="text-xs sm:text-sm text-secondary-natural mt-0.5 tabular-nums">
                        <span className="font-mono-num font-semibold">{rem.time}</span>
                        {' · '}
                        {t.reminders.types[rem.type]}
                        {rem.date ? ` · ${rem.date}` : ''}
                        {rem.medicineDosage ? ` · ${rem.medicineDosage}` : ''}
                        {rem.notes ? ` · ${rem.notes}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateReminder(rem.id, { enabled: !rem.enabled })}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                        rem.enabled
                          ? 'bg-accent-soft text-accent'
                          : 'bg-subtle text-secondary-natural'
                      }`}
                    >
                      {rem.enabled ? t.habits.activeLabel : t.habits.pausedLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(rem)}
                      aria-label={`${t.app.edit}: ${rem.title}`}
                      className="min-h-[42px] min-w-[42px] rounded-xl text-secondary-natural hover:bg-subtle flex items-center justify-center"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rem)}
                      aria-label={`${t.app.delete}: ${rem.title}`}
                      className="min-h-[42px] min-w-[42px] rounded-xl text-secondary-natural hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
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
            await deleteReminder(deleteTarget.id);
            setDeleteTarget(null);
            showToast(t.app.saved);
          }
        }}
      />
    </div>
  );
};
