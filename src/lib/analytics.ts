/**
 * Pure analytics helpers that turn a flat list of dated sets into the
 * per-session series the progress charts render. Kept out of the screens so the
 * charting code stays a thin presentation layer.
 */

import type { DatedSet, PersonalRecord } from '@/types';

import { bestEstimated1RM, estimate1RM, heaviestWeight, totalVolume } from './progression';

export interface SessionPoint {
  date: string;
  /** Best estimated 1RM achieved in the session. */
  e1rm: number;
  /** Total working-set volume (Σ weight × reps) for the session. */
  volume: number;
  /** Heaviest single working set in the session. */
  topWeight: number;
}

/**
 * Collapse dated sets into one point per session (workout), ordered oldest →
 * newest. Warmups are ignored so the charts reflect working effort only.
 */
export function buildSessionSeries(sets: DatedSet[]): SessionPoint[] {
  const byWorkout = new Map<number, DatedSet[]>();
  for (const s of sets) {
    if (s.isWarmup) continue;
    const bucket = byWorkout.get(s.workoutId);
    if (bucket) bucket.push(s);
    else byWorkout.set(s.workoutId, [s]);
  }

  const points: SessionPoint[] = [];
  for (const group of byWorkout.values()) {
    const performed = group.map((s) => ({ weight: s.weight, reps: s.reps }));
    points.push({
      date: group[0].date,
      e1rm: Math.round(bestEstimated1RM(performed) * 10) / 10,
      volume: totalVolume(performed),
      topWeight: heaviestWeight(performed),
    });
  }

  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** All-time PRs for an exercise, derived from its complete dated-set history. */
export function allTimePRs(exerciseId: number, sets: DatedSet[]): PersonalRecord[] {
  const working = sets.filter((s) => !s.isWarmup && s.reps > 0 && s.weight > 0);
  if (working.length === 0) return [];

  let bestWeight: DatedSet | null = null;
  let bestE1rm = 0;
  let bestE1rmSet: DatedSet | null = null;
  let bestReps: DatedSet | null = null;

  for (const s of working) {
    if (!bestWeight || s.weight > bestWeight.weight) bestWeight = s;
    const e = estimate1RM(s.weight, s.reps);
    if (e > bestE1rm) {
      bestE1rm = e;
      bestE1rmSet = s;
    }
    if (!bestReps || s.reps > bestReps.reps) bestReps = s;
  }

  const prs: PersonalRecord[] = [];
  if (bestWeight) {
    prs.push({ kind: 'weight', exerciseId, value: bestWeight.weight, date: bestWeight.date });
  }
  if (bestE1rmSet) {
    prs.push({
      kind: 'e1rm',
      exerciseId,
      value: Math.round(bestE1rm * 10) / 10,
      date: bestE1rmSet.date,
    });
  }
  if (bestReps) {
    prs.push({
      kind: 'reps',
      exerciseId,
      value: bestReps.reps,
      context: bestReps.weight,
      date: bestReps.date,
    });
  }
  return prs;
}
