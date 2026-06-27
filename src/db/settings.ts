/**
 * Repository for the key/value settings table. Exposes a generic accessor plus
 * typed helpers for the reminder, so callers never parse raw strings.
 */

import { getDb } from './database';

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM settings WHERE key = ?;',
    [key]
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    [key, value]
  );
}

export interface ReminderSettings {
  enabled: boolean;
  /** 0–23 */
  hour: number;
  /** 0–59 */
  minute: number;
}

const REMINDER_KEY = 'reminder';
const DEFAULT_REMINDER: ReminderSettings = { enabled: false, hour: 18, minute: 0 };

export async function getReminder(): Promise<ReminderSettings> {
  const raw = await getSetting(REMINDER_KEY);
  if (!raw) return DEFAULT_REMINDER;
  try {
    return { ...DEFAULT_REMINDER, ...(JSON.parse(raw) as Partial<ReminderSettings>) };
  } catch {
    return DEFAULT_REMINDER;
  }
}

export async function saveReminder(settings: ReminderSettings): Promise<void> {
  await setSetting(REMINDER_KEY, JSON.stringify(settings));
}
