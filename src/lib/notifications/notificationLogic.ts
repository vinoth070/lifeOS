import { getDayOfWeek } from '../dates/dateUtils';
import type { Language, ReminderItem, TaskItem } from '../../types/lifeos';

export interface DueAlert {
  id: string;
  fireKey: string;
  kind: 'reminder' | 'task';
  title: string;
  time: string;
  body: string;
  sourceId: string;
}

export function isReminderDueOnDate(rem: ReminderItem, todayStr: string): boolean {
  if (!rem.enabled) return false;
  if (rem.date) {
    if (rem.recurring === 'none') {
      return rem.date === todayStr;
    }
    if (todayStr < rem.date) return false;
  }
  const dow = getDayOfWeek(todayStr); // 0=Sun..6=Sat
  if (rem.recurring === 'weekdays') return dow >= 1 && dow <= 5;
  if (rem.recurring === 'weekly' && rem.date) {
    return dow === getDayOfWeek(rem.date);
  }
  return true;
}

export function isTaskPendingForAlert(task: TaskItem, todayStr: string): boolean {
  if (task.plannedDate !== todayStr) return false;
  return task.status === 'pending' || task.status === 'in_progress';
}

export function getTaskAlertTime(task: TaskItem): string | null {
  const candidate = (task.reminderTime || task.startTime || '').trim();
  if (/^\d{2}:\d{2}$/.test(candidate)) {
    return candidate;
  }
  return null;
}

export function findDueAlerts(params: {
  reminders: ReminderItem[];
  tasks: TaskItem[];
  todayStr: string;
  currentHHMM: string;
  firedKeys: Set<string>;
  includePendingTasks: boolean;
  language?: Language;
}): DueAlert[] {
  const {
    reminders,
    tasks,
    todayStr,
    currentHHMM,
    firedKeys,
    includePendingTasks,
    language = 'en',
  } = params;

  const due: DueAlert[] = [];

  for (const rem of reminders) {
    if (!rem.enabled || rem.time !== currentHHMM) continue;
    if (!isReminderDueOnDate(rem, todayStr)) continue;
    const fireKey = `rem_${rem.id}_${todayStr}_${rem.time}`;
    if (firedKeys.has(fireKey)) continue;

    const bodyParts = [rem.medicineDosage, rem.notes].filter(Boolean);
    const fallbackBody =
      language === 'ta'
        ? `நினைவூட்டல் நேரம்: ${rem.time}`
        : `Scheduled reminder · ${rem.time}`;

    due.push({
      id: rem.id,
      fireKey,
      kind: 'reminder',
      title: rem.title,
      time: rem.time,
      body: bodyParts.length > 0 ? bodyParts.join(' · ') : fallbackBody,
      sourceId: rem.id,
    });
  }

  if (includePendingTasks) {
    for (const task of tasks) {
      if (!isTaskPendingForAlert(task, todayStr)) continue;
      const alertTime = getTaskAlertTime(task);
      if (!alertTime || alertTime !== currentHHMM) continue;

      const fireKey = `task_${task.id}_${todayStr}_${alertTime}`;
      if (firedKeys.has(fireKey)) continue;

      const body =
        language === 'ta'
          ? `இன்றைய நிலுவைப் பணி · ${alertTime}`
          : `Pending task due at ${alertTime}`;

      due.push({
        id: task.id,
        fireKey,
        kind: 'task',
        title: task.title,
        time: alertTime,
        body,
        sourceId: task.id,
      });
    }
  }

  return due;
}

export function buildPendingTasksDigest(
  tasks: TaskItem[],
  todayStr: string,
  language: Language = 'en',
): { count: number; title: string; body: string } | null {
  const pending = tasks
    .filter((t) => isTaskPendingForAlert(t, todayStr))
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));

  if (pending.length === 0) return null;

  const previewNames = pending
    .slice(0, 3)
    .map((t) => (t.startTime ? `${t.startTime} ${t.title}` : t.title))
    .join(', ');

  const extraCount = pending.length - Math.min(3, pending.length);

  if (language === 'ta') {
    const title = `LIFEOS · இன்று ${pending.length} நிலுவைப் பணிகள் உள்ளன`;
    const body = extraCount > 0 ? `${previewNames} (+${extraCount})` : previewNames;
    return { count: pending.length, title, body };
  }

  const title =
    pending.length === 1
      ? 'LIFEOS · 1 pending task today'
      : `LIFEOS · ${pending.length} pending tasks today`;
  const body = extraCount > 0 ? `${previewNames} (+${extraCount} more)` : previewNames;
  return { count: pending.length, title, body };
}
