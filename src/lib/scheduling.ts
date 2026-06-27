/**
 * Split-scheduling logic — pure functions, no I/O.
 *
 * Answers the two questions the home screen needs: "what split day is it today?"
 * and "how consistent have I been?". Supports both scheduling modes:
 *  - fixed:    weekday → split-day mapping (Mon = Push, …).
 *  - rotating: cycle through the days in order, advancing only when a workout is
 *              completed. The pointer (rotationIndex) is persisted on the split.
 */

import { format, getDay, parseISO, subDays } from 'date-fns';

import type { Split, SplitDay } from '@/types';

/** Sort days by their explicit order so callers never depend on insertion order. */
export function orderedDays(days: SplitDay[]): SplitDay[] {
  return [...days].sort((a, b) => a.orderIndex - b.orderIndex);
}

/**
 * Resolve which SplitDay is scheduled for `date`. Returns `null` for a rest day
 * (either an explicit rest day or, in fixed mode, a weekday with no mapping).
 */
export function getScheduledDay(
  split: Split,
  days: SplitDay[],
  date: Date
): SplitDay | null {
  const ordered = orderedDays(days);
  if (ordered.length === 0) return null;

  let day: SplitDay | undefined;
  if (split.scheduleMode === 'fixed') {
    const weekday = getDay(date); // 0 = Sunday … 6 = Saturday
    const dayId = split.weekdayMap[weekday];
    if (dayId === undefined) return null;
    day = ordered.find((d) => d.id === dayId);
  } else {
    const index = ((split.rotationIndex % ordered.length) + ordered.length) % ordered.length;
    day = ordered[index];
  }

  if (!day) return null;
  return day.restDay ? null : day;
}

/** True when `date` is a rest day under the split's schedule. */
export function isRestDay(split: Split, days: SplitDay[], date: Date): boolean {
  return getScheduledDay(split, days, date) === null;
}

/**
 * Next rotationIndex after completing a workout. Wraps around the day list.
 * No-op (returns the same index) if the split has no days.
 */
export function nextRotationIndex(currentIndex: number, dayCount: number): number {
  if (dayCount <= 0) return currentIndex;
  return (currentIndex + 1) % dayCount;
}

/** The day that will come up next in rotating mode — used for a preview hint. */
export function peekNextRotatingDay(split: Split, days: SplitDay[]): SplitDay | null {
  const ordered = orderedDays(days);
  if (ordered.length === 0) return null;
  const next = nextRotationIndex(split.rotationIndex, ordered.length);
  return ordered[next] ?? null;
}

/**
 * Current streak: consecutive calendar days with a completed workout, ending
 * today (or yesterday — today is given grace until you train). Dates are
 * `yyyy-MM-dd` strings.
 */
export function currentStreak(workoutDates: string[], today: Date = new Date()): number {
  const done = new Set(workoutDates);
  const has = (d: Date) => done.has(format(d, 'yyyy-MM-dd'));

  let cursor = today;
  if (!has(cursor)) {
    // Today not trained yet — don't break a streak that's still alive.
    cursor = subDays(cursor, 1);
    if (!has(cursor)) return 0;
  }

  let streak = 0;
  while (has(cursor)) {
    streak += 1;
    cursor = subDays(cursor, 1);
  }
  return streak;
}

/** Distinct days with a completed workout in the trailing `n`-day window. */
export function workoutsInLastNDays(
  workoutDates: string[],
  n: number,
  today: Date = new Date()
): number {
  const done = new Set(workoutDates);
  let count = 0;
  for (let i = 0; i < n; i += 1) {
    if (done.has(format(subDays(today, i), 'yyyy-MM-dd'))) count += 1;
  }
  return count;
}

export interface DayActivity {
  date: string;
  weekdayLabel: string;
  trained: boolean;
  isToday: boolean;
}

/**
 * Last 7 days of activity, oldest → newest, for the consistency dot-strip on the
 * home screen.
 */
export function last7DaysActivity(
  workoutDates: string[],
  today: Date = new Date()
): DayActivity[] {
  const done = new Set(workoutDates);
  const out: DayActivity[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = subDays(today, i);
    const iso = format(d, 'yyyy-MM-dd');
    out.push({
      date: iso,
      weekdayLabel: format(d, 'EEEEE'), // single-letter weekday
      trained: done.has(iso),
      isToday: i === 0,
    });
  }
  return out;
}

/** Parse a `yyyy-MM-dd` date string into a Date at local midnight. */
export function parseDate(iso: string): Date {
  return parseISO(iso);
}
