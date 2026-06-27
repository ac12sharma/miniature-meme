/**
 * Presentation helpers — pure string/number formatting used across screens.
 */

import { format, parseISO } from 'date-fns';

import type { Unit, WorkoutSet } from '@/types';

/** Trim a meaningless trailing ".0" (60.0 → "60", 2.5 → "2.5"). */
export function trimNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function formatWeight(weight: number, unit: Unit): string {
  return `${trimNumber(weight)} ${unit}`;
}

/** "60 × 8" or, with a unit, "60 kg × 8". */
export function formatSet(set: Pick<WorkoutSet, 'weight' | 'reps'>, unit?: Unit): string {
  const w = unit ? formatWeight(set.weight, unit) : trimNumber(set.weight);
  return `${w} × ${set.reps}`;
}

/** Today's date as a `yyyy-MM-dd` string at local time. */
export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/** "Thursday, 26 Jun" — the home-screen header date. */
export function formatLongDate(date: Date = new Date()): string {
  return format(date, 'EEEE, d MMM');
}

/** "26 Jun 2026" — compact date for history rows. */
export function formatShortDate(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy');
}

/** Human-friendly volume, e.g. 12,450 → "12.5k". */
export function formatVolume(volume: number): string {
  if (volume >= 1000) return `${trimNumber(Math.round(volume / 100) / 10)}k`;
  return trimNumber(Math.round(volume));
}
