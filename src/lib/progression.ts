/**
 * Progressive-overload engine — pure functions, no I/O.
 *
 * This is the core "intelligence" of ProgressLog and is deliberately isolated
 * from React, the database, and the navigation layer so it can be unit-tested
 * in plain Node (see progression.test.ts).
 */

import type { PersonalRecord, RepRange, WorkoutSet } from '@/types';

/** A single performed set, reduced to the two numbers progression cares about. */
export interface PerformedSet {
  reps: number;
  weight: number;
}

export type SuggestionKind =
  | 'first-time'
  | 'increase-weight'
  | 'add-reps'
  | 'rebuild';

export interface ProgressionSuggestion {
  kind: SuggestionKind;
  /** Suggested working weight for the next session. 0 means "pick a weight". */
  weight: number;
  /** Suggested rep target per working set. */
  targetReps: number;
  targetSets: number;
  /** Short human-readable rationale shown in the UI. */
  reason: string;
}

/**
 * Epley formula for estimated one-rep max.
 *   e1RM = weight * (1 + reps / 30)
 * A single rep returns the weight itself.
 */
export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Best estimated 1RM across a collection of sets (0 for an empty list). */
export function bestEstimated1RM(sets: PerformedSet[]): number {
  return sets.reduce((best, s) => Math.max(best, estimate1RM(s.weight, s.reps)), 0);
}

/** Heaviest weight lifted for at least one rep across a collection of sets. */
export function heaviestWeight(sets: PerformedSet[]): number {
  return sets.reduce((best, s) => (s.reps > 0 ? Math.max(best, s.weight) : best), 0);
}

/** The weight most sets were performed at; ties resolve to the heavier weight. */
function modalWeight(sets: PerformedSet[]): number {
  const counts = new Map<number, number>();
  for (const s of sets) counts.set(s.weight, (counts.get(s.weight) ?? 0) + 1);
  let bestWeight = 0;
  let bestCount = 0;
  for (const [weight, count] of counts) {
    if (count > bestCount || (count === bestCount && weight > bestWeight)) {
      bestWeight = weight;
      bestCount = count;
    }
  }
  return bestWeight;
}

/**
 * Double-progression suggestion.
 *
 * Rules (all relative to the configured rep range and per-exercise increment):
 *  - No history          → "first-time": establish a baseline at the bottom of
 *    the range.
 *  - Hit the TOP of the range on all working sets → "increase-weight": add the
 *    increment and drop back to the bottom of the range.
 *  - Inside the range     → "add-reps": keep the weight, chase one more rep.
 *  - Below the bottom of the range → "rebuild": keep the weight, work back up to
 *    the bottom of the range.
 */
export function suggestNextTarget(
  lastSession: PerformedSet[],
  range: RepRange,
  targetSets: number,
  increment: number
): ProgressionSuggestion {
  const working = lastSession.filter((s) => s.reps > 0 && s.weight > 0);

  if (working.length === 0) {
    return {
      kind: 'first-time',
      weight: 0,
      targetReps: range.min,
      targetSets,
      reason: `First time — pick a weight you can do for ${range.min}–${range.max} reps.`,
    };
  }

  const workingWeight = modalWeight(working);
  const setsAtWeight = working.filter((s) => s.weight >= workingWeight);
  const minRepsAtWeight = setsAtWeight.reduce(
    (min, s) => Math.min(min, s.reps),
    Infinity
  );
  const enoughSets = setsAtWeight.length >= targetSets;

  if (minRepsAtWeight >= range.max && enoughSets) {
    return {
      kind: 'increase-weight',
      weight: workingWeight + increment,
      targetReps: range.min,
      targetSets,
      reason: `You hit ${range.max} reps on every set — go up to ${formatNumber(
        workingWeight + increment
      )} and reset to ${range.min} reps.`,
    };
  }

  if (minRepsAtWeight >= range.min) {
    const targetReps = Math.min(range.max, minRepsAtWeight + 1);
    return {
      kind: 'add-reps',
      weight: workingWeight,
      targetReps,
      targetSets,
      reason: `Stay at ${formatNumber(workingWeight)} and chase ${targetReps} reps on each set.`,
    };
  }

  return {
    kind: 'rebuild',
    weight: workingWeight,
    targetReps: range.min,
    targetSets,
    reason: `Build back up to ${range.min} reps at ${formatNumber(workingWeight)}.`,
  };
}

/**
 * Detect personal records set in `current` relative to everything in `history`.
 *
 * To avoid celebrating the very first time an exercise is logged (when every
 * number is trivially a "record"), weight and e1RM PRs only fire when there is
 * prior history, and a reps PR only fires for a weight that has been used
 * before.
 */
export function detectPRs(
  exerciseId: number,
  current: PerformedSet[],
  history: PerformedSet[],
  date: string
): PersonalRecord[] {
  const working = current.filter((s) => s.reps > 0 && s.weight > 0);
  if (working.length === 0 || history.length === 0) return [];

  const records: PersonalRecord[] = [];

  const prevHeaviest = heaviestWeight(history);
  const newHeaviest = heaviestWeight(working);
  if (newHeaviest > prevHeaviest) {
    records.push({ kind: 'weight', exerciseId, value: newHeaviest, date });
  }

  const prevBest1RM = bestEstimated1RM(history);
  const newBest1RM = bestEstimated1RM(working);
  if (newBest1RM > prevBest1RM + 1e-6) {
    records.push({
      kind: 'e1rm',
      exerciseId,
      value: Math.round(newBest1RM * 10) / 10,
      date,
    });
  }

  // Most reps at a previously-used weight.
  const prevRepsAtWeight = new Map<number, number>();
  for (const s of history) {
    prevRepsAtWeight.set(s.weight, Math.max(prevRepsAtWeight.get(s.weight) ?? 0, s.reps));
  }
  let bestRepsPR: PersonalRecord | null = null;
  for (const s of working) {
    const prev = prevRepsAtWeight.get(s.weight);
    if (prev !== undefined && s.reps > prev) {
      if (!bestRepsPR || s.reps > bestRepsPR.value) {
        bestRepsPR = { kind: 'reps', exerciseId, value: s.reps, context: s.weight, date };
      }
    }
  }
  if (bestRepsPR) records.push(bestRepsPR);

  return records;
}

/** Total training volume (Σ weight × reps) across working sets. */
export function totalVolume(sets: PerformedSet[]): number {
  return sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
}

/** Map persisted WorkoutSets (excluding warmups) to PerformedSets. */
export function toPerformedSets(sets: WorkoutSet[]): PerformedSet[] {
  return sets.filter((s) => !s.isWarmup).map((s) => ({ reps: s.reps, weight: s.weight }));
}

/** Trim a trailing ".0" so 2.5 stays 2.5 but 60.0 renders as 60. */
function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}
