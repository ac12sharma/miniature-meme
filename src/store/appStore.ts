/**
 * Global, cross-cutting app state: the active split (with its days), the dates
 * of completed workouts (for streak/consistency), and the reminder settings.
 *
 * Screen-local data (history lists, the split builder, per-exercise progress) is
 * fetched directly from the repositories with local component state — only state
 * that several screens share lives here, which keeps the store small and the
 * re-render surface tight.
 */

import { create } from 'zustand';

import { getActiveSplit, listDays } from '@/db/splits';
import { getReminder, saveReminder, type ReminderSettings } from '@/db/settings';
import { listCompletedWorkoutDates } from '@/db/workouts';
import type { Split, SplitDay } from '@/types';

interface AppState {
  hydrated: boolean;
  activeSplit: Split | null;
  activeDays: SplitDay[];
  workoutDates: string[];
  reminder: ReminderSettings;

  /** Load everything this store owns from the database. */
  refresh: () => Promise<void>;
  /** Persist and update reminder settings. */
  setReminder: (settings: ReminderSettings) => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  hydrated: false,
  activeSplit: null,
  activeDays: [],
  workoutDates: [],
  reminder: { enabled: false, hour: 18, minute: 0 },

  refresh: async () => {
    const activeSplit = await getActiveSplit();
    const activeDays = activeSplit ? await listDays(activeSplit.id) : [];
    const workoutDates = await listCompletedWorkoutDates();
    const reminder = await getReminder();
    set({ hydrated: true, activeSplit, activeDays, workoutDates, reminder });
  },

  setReminder: async (settings) => {
    await saveReminder(settings);
    set({ reminder: settings });
  },
}));
