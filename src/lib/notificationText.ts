/**
 * Split-aware copy for the daily reminder. Pure so it can be unit-tested and
 * reused both when scheduling the notification and when previewing it in
 * Settings.
 */

import type { SplitDay } from '@/types';

export interface ReminderContent {
  title: string;
  body: string;
}

const TRAINING_BODIES = [
  "Last session's numbers are waiting to be beaten. Let's go! 💪",
  'Show up, add a rep, log it. One step closer.',
  'Your future self is watching. Make it count.',
];

const REST_BODIES = [
  'Rest day — recovery is where the gains happen. 😌',
  'Take it easy today. Muscles grow on rest days.',
  'No lifting today. Hydrate, stretch, and refuel.',
];

/**
 * Build reminder copy for the day. `day` is the scheduled SplitDay, or null for
 * a rest day. `seed` lets callers vary the body deterministically (e.g. by day
 * of month) and keeps the function pure for testing.
 */
export function buildReminderContent(day: SplitDay | null, seed = 0): ReminderContent {
  if (day === null) {
    return {
      title: 'Rest day 🛌',
      body: REST_BODIES[Math.abs(seed) % REST_BODIES.length],
    };
  }
  return {
    title: `Today is ${day.name} day 💪`,
    body: TRAINING_BODIES[Math.abs(seed) % TRAINING_BODIES.length],
  };
}
