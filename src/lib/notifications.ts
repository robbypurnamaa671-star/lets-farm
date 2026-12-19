import { LocalNotifications } from '@capacitor/local-notifications';
import { db } from '../db/db';
import type { FarmingTask } from '../db/types';
import { parseISODate } from './dates';
import { getSettings } from './settings';
import { isNative } from './platform';

/**
 * Local reminders for farming tasks. Uses Android's notification system via
 * Capacitor; nothing leaves the device. Exact alarms are not requested (no
 * extra permission), so Android may deliver a reminder a few minutes late.
 */

const CHANNEL_ID = 'farm-reminders';
let channelReady = false;

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function notificationPermission(): Promise<PermissionState> {
  if (!isNative()) return 'unsupported';
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display === 'granted') return 'granted';
    if (p.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

/** Asks for permission only when the user turns a reminder on. */
export async function ensureNotificationPermission(): Promise<PermissionState> {
  const current = await notificationPermission();
  if (current !== 'prompt') return current;
  try {
    const p = await LocalNotifications.requestPermissions();
    return p.display === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

async function ensureChannel() {
  if (channelReady || !isNative()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Farming reminders',
      description: 'Reminders for your scheduled farming tasks',
      importance: 4,
      visibility: 1,
    });
  } catch {
    /* channels are optional on older Android versions */
  }
  channelReady = true;
}

export function reminderDate(task: Pick<FarmingTask, 'dueDate' | 'reminderTime'>): Date {
  const d = parseISODate(task.dueDate);
  const [h, m] = (task.reminderTime || getSettings().defaultReminderTime || '07:00').split(':').map(Number);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

export function shouldSchedule(task: FarmingTask, now = Date.now()): boolean {
  return getSettings().notificationsEnabled && task.reminder && !task.completedAt && reminderDate(task).getTime() > now;
}

export async function cancelTaskReminder(task: Pick<FarmingTask, 'notificationId'>): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: task.notificationId }] });
  } catch {
    /* nothing scheduled */
  }
}

export async function syncTaskReminder(task: FarmingTask): Promise<void> {
  if (!isNative()) return;
  await cancelTaskReminder(task);
  if (!shouldSchedule(task)) return;
  if ((await notificationPermission()) !== 'granted') return;
  await ensureChannel();
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: task.notificationId,
          title: `🌱 ${task.title}`,
          body: task.description || 'Time for a little farm care.',
          schedule: { at: reminderDate(task), allowWhileIdle: true },
          channelId: CHANNEL_ID,
          extra: { taskId: task.id },
          isExactNotification: false,
        } as Parameters<typeof LocalNotifications.schedule>[0]['notifications'][number],
      ],
    });
  } catch (e) {
    console.warn('Could not schedule reminder', e);
  }
}

/** Re-creates every pending reminder, e.g. after settings change or a restore. */
export async function rescheduleAllReminders(): Promise<number> {
  if (!isNative()) return 0;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    }
  } catch {
    /* ignore */
  }
  if (!getSettings().notificationsEnabled) return 0;
  if ((await notificationPermission()) !== 'granted') return 0;
  const tasks = await db.tasks.toArray();
  let n = 0;
  for (const t of tasks) {
    if (shouldSchedule(t)) {
      await syncTaskReminder(t);
      n++;
    }
  }
  return n;
}

export async function onNotificationTap(handler: (taskId: string | undefined) => void): Promise<() => void> {
  if (!isNative()) return () => undefined;
  const h = await LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    handler(e.notification.extra?.taskId as string | undefined);
  });
  return () => void h.remove();
}
