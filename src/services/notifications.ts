/**
 * Daily-reminder service. Wraps expo-notifications and degrades gracefully when
 * permission is denied. The notification copy is split-aware: it reflects the
 * day that is currently scheduled (see `buildReminderContent`).
 *
 * Design note: we schedule a single repeating daily notification and re-arm it
 * whenever app state changes (app open, settings change, workout completed) so
 * the text stays in sync with the active split — see `syncReminder`.
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { buildReminderContent } from '@/lib/notificationText';
import { getScheduledDay } from '@/lib/scheduling';
import type { ReminderSettings } from '@/db/settings';
import type { Split, SplitDay } from '@/types';

const ANDROID_CHANNEL_ID = 'daily-reminder';

// Foreground notifications still surface a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Create the Android notification channel (no-op on iOS). */
export async function configureChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Daily reminder',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Request notification permission, returning whether it was granted. */
export async function requestPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function cancelReminder(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Re-arm the daily reminder to match the current settings and split. Cancels any
 * existing reminder first. Returns false if reminders are enabled but permission
 * was denied (so the caller can surface that).
 */
export async function syncReminder(
  reminder: ReminderSettings,
  split: Split | null,
  days: SplitDay[]
): Promise<boolean> {
  await cancelReminder();
  if (!reminder.enabled) return true;

  const granted = await requestPermission();
  if (!granted) return false;

  await configureChannel();

  const day = split ? getScheduledDay(split, days, new Date()) : null;
  const seed = new Date().getDate();
  const content = buildReminderContent(day, seed);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: reminder.hour,
      minute: reminder.minute,
    },
  });

  return true;
}
