import { useEffect, useState } from 'react';
import { DEFAULT_TIMEZONE, getDayOfWeek, getTodayInTimezone } from '../lib/dates/dateUtils';
import type { ReminderItem } from '../types/lifeos';

const FIRED_STORAGE_KEY = 'lifeos_fired_reminders_v1';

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

function isReminderDueToday(rem: ReminderItem, todayStr: string): boolean {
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

export async function dispatchDeviceNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `lifeos-${Date.now()}`,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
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
    const trimmed = Array.from(set).slice(-80);
    window.sessionStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

/**
 * Watches enabled reminders in the user's configured timezone and dispatches real
 * Service Worker / Browser notifications + in-app alert banner when due.
 */
export function useReminderNotifications(
  reminders: ReminderItem[],
  timezone: string,
  enabled: boolean,
) {
  const [dueReminder, setDueReminder] = useState<ReminderItem | null>(null);

  useEffect(() => {
    if (!enabled || reminders.length === 0) return;

    const checkDue = () => {
      const tz = timezone || DEFAULT_TIMEZONE;
      const today = getTodayInTimezone(tz);
      const currentHHMM = getCurrentTimeHHMM(tz);
      const fired = getFiredSet();

      for (const rem of reminders) {
        if (!rem.enabled || rem.time !== currentHHMM) continue;
        if (!isReminderDueToday(rem, today)) continue;

        const key = `${rem.id}_${today}_${rem.time}`;
        if (fired.has(key)) continue;

        markFired(key);
        setDueReminder(rem);

        const bodyParts = [rem.medicineDosage, rem.notes].filter(Boolean);
        const body = bodyParts.length > 0 ? bodyParts.join(' · ') : `Scheduled for ${rem.time}`;
        dispatchDeviceNotification(`LIFEOS · ${rem.title}`, body).catch(() => {});
        break;
      }
    };

    checkDue();
    const timer = window.setInterval(checkDue, 20_000);
    return () => window.clearInterval(timer);
  }, [reminders, timezone, enabled]);

  return {
    dueReminder,
    dismissDueReminder: () => setDueReminder(null),
  };
}
