import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TIMEZONE, getTodayInTimezone } from '../lib/dates/dateUtils';
import {
  buildPendingTasksDigest,
  findDueAlerts,
  type DueAlert,
} from '../lib/notifications/notificationLogic';
import type { Language, ReminderItem, TaskItem } from '../types/lifeos';

const FIRED_STORAGE_KEY = 'lifeos_fired_reminders_v2';

function getCurrentTimeHHMM(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || DEFAULT_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${h}:${m}`;
  } catch {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
}

export async function dispatchDeviceNotification(
  title: string,
  body: string,
  options?: { tag?: string; url?: string },
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const tag = options?.tag || `lifeos-${Date.now()}`;
  const url = options?.url || '/';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          data: { url },
        });
        return true;
      }
    }
    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

function getFiredSet(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(FIRED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markFired(key: string): void {
  try {
    const set = getFiredSet();
    set.add(key);
    const trimmed = Array.from(set).slice(-120);
    window.sessionStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

/**
 * Watches enabled scheduled reminders AND today's pending tasks with scheduled times
 * in the user's configured timezone, dispatching Service Worker / Browser notifications
 * plus a compact in-app alert card when due.
 */
export function useReminderNotifications(
  reminders: ReminderItem[],
  tasks: TaskItem[],
  timezone: string,
  enabled: boolean,
  includePendingTasks = true,
  language: Language = 'en',
) {
  const [dueAlert, setDueAlert] = useState<DueAlert | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (reminders.length === 0 && (!includePendingTasks || tasks.length === 0)) return;

    const checkDue = () => {
      const tz = timezone || DEFAULT_TIMEZONE;
      const today = getTodayInTimezone(tz);
      const currentHHMM = getCurrentTimeHHMM(tz);
      const fired = getFiredSet();

      const dueList = findDueAlerts({
        reminders,
        tasks,
        todayStr: today,
        currentHHMM,
        firedKeys: fired,
        includePendingTasks,
        language,
      });

      if (dueList.length > 0) {
        const first = dueList[0];
        markFired(first.fireKey);
        setDueAlert(first);
        dispatchDeviceNotification(`LIFEOS · ${first.title}`, first.body, {
          tag: first.fireKey,
          url: '/',
        }).catch(() => {});
      }
    };

    checkDue();
    const timer = window.setInterval(checkDue, 20_000);
    return () => window.clearInterval(timer);
  }, [reminders, tasks, timezone, enabled, includePendingTasks, language]);

  const sendPendingTasksDigestNow = useCallback(async (): Promise<{
    sent: boolean;
    count: number;
  }> => {
    const tz = timezone || DEFAULT_TIMEZONE;
    const today = getTodayInTimezone(tz);
    const digest = buildPendingTasksDigest(tasks, today, language);
    if (!digest) {
      return { sent: false, count: 0 };
    }
    const ok = await dispatchDeviceNotification(digest.title, digest.body, {
      tag: `lifeos-pending-digest-${today}`,
      url: '/',
    });
    return { sent: ok, count: digest.count };
  }, [tasks, timezone, language]);

  return {
    dueAlert,
    dismissDueAlert: () => setDueAlert(null),
    sendPendingTasksDigestNow,
  };
}
