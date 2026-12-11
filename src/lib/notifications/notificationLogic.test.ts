import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPendingTasksDigest,
  findDueAlerts,
  isReminderDueOnDate,
} from './notificationLogic';
import type { ReminderItem, TaskItem } from '../../types/lifeos';

const baseReminder: ReminderItem = {
  id: 'rem_1',
  ownerUid: 'u1',
  title: 'Morning Tablet',
  type: 'medicine',
  time: '08:15',
  recurring: 'daily',
  enabled: true,
  medicineDosage: '1 tablet',
};

const baseTask: TaskItem = {
  id: 'task_1',
  ownerUid: 'u1',
  title: 'Pay Electricity Bill',
  category: 'finance',
  priority: 'high',
  plannedDate: '2026-05-11',
  startTime: '10:30',
  status: 'pending',
  isExtra: false,
};

test('isReminderDueOnDate respects enabled flag, weekdays, and one-time dates', () => {
  assert.equal(isReminderDueOnDate(baseReminder, '2026-05-11'), true);
  assert.equal(isReminderDueOnDate({ ...baseReminder, enabled: false }, '2026-05-11'), false);
  // 2026-05-10 is Sunday
  assert.equal(
    isReminderDueOnDate({ ...baseReminder, recurring: 'weekdays' }, '2026-05-10'),
    false,
  );
  // 2026-05-11 is Monday
  assert.equal(
    isReminderDueOnDate({ ...baseReminder, recurring: 'weekdays' }, '2026-05-11'),
    true,
  );
  assert.equal(
    isReminderDueOnDate({ ...baseReminder, recurring: 'none', date: '2026-05-12' }, '2026-05-11'),
    false,
  );
});

test('findDueAlerts matches both scheduled reminders and pending tasks at current HH:MM', () => {
  const fired = new Set<string>();
  const dueAt0815 = findDueAlerts({
    reminders: [baseReminder],
    tasks: [baseTask],
    todayStr: '2026-05-11',
    currentHHMM: '08:15',
    firedKeys: fired,
    includePendingTasks: true,
  });
  assert.equal(dueAt0815.length, 1);
  assert.equal(dueAt0815[0].kind, 'reminder');
  assert.equal(dueAt0815[0].body, '1 tablet');

  const dueAt1030 = findDueAlerts({
    reminders: [baseReminder],
    tasks: [
      baseTask,
      { ...baseTask, id: 'task_done', status: 'completed' },
    ],
    todayStr: '2026-05-11',
    currentHHMM: '10:30',
    firedKeys: fired,
    includePendingTasks: true,
  });
  assert.equal(dueAt1030.length, 1);
  assert.equal(dueAt1030[0].kind, 'task');
  assert.equal(dueAt1030[0].title, 'Pay Electricity Bill');

  // Already fired key is not duplicated
  fired.add(dueAt1030[0].fireKey);
  const secondCheck = findDueAlerts({
    reminders: [baseReminder],
    tasks: [baseTask],
    todayStr: '2026-05-11',
    currentHHMM: '10:30',
    firedKeys: fired,
    includePendingTasks: true,
  });
  assert.equal(secondCheck.length, 0);
});

test('findDueAlerts skips pending tasks when includePendingTasks is false', () => {
  const due = findDueAlerts({
    reminders: [],
    tasks: [baseTask],
    todayStr: '2026-05-11',
    currentHHMM: '10:30',
    firedKeys: new Set(),
    includePendingTasks: false,
  });
  assert.equal(due.length, 0);
});

test('buildPendingTasksDigest builds clean English and Tamil summaries', () => {
  const enDigest = buildPendingTasksDigest([baseTask], '2026-05-11', 'en');
  assert.ok(enDigest);
  assert.equal(enDigest.count, 1);
  assert.match(enDigest.title, /1 pending task/i);
  assert.match(enDigest.body, /Pay Electricity Bill/);

  const taDigest = buildPendingTasksDigest([baseTask], '2026-05-11', 'ta');
  assert.ok(taDigest);
  assert.match(taDigest.title, /நிலுவைப் பணிகள்/);

  const emptyDigest = buildPendingTasksDigest(
    [{ ...baseTask, status: 'completed' }],
    '2026-05-11',
    'en',
  );
  assert.equal(emptyDigest, null);
});
