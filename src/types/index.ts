/**
 * Domain model for ProgressLog.
 *
 * These interfaces mirror the SQLite schema (see `src/db/schema.ts`) but use
 * idiomatic TypeScript types: booleans instead of 0/1 integers, enums instead
 * of free-text columns. The repository layer is responsible for mapping between
 * the raw SQLite rows and these types so the rest of the app never touches a
 * `0 | 1` boolean again.
 */

export type Unit = 'kg' | 'lb';

/** How a split decides which day "today" is. */
export type ScheduleMode = 'fixed' | 'rotating';

export interface Exercise {
  id: number;
  name: string;
  muscleGroup: string;
  defaultUnit: Unit;
  /** Weight step used by the progressive-overload suggestion (e.g. 2.5 kg). */
  increment: number;
  notes: string | null;
  isCustom: boolean;
}

export interface Split {
  id: number;
  name: string;
  isActive: boolean;
  scheduleMode: ScheduleMode;
  /** Pointer into the ordered day list for rotating mode. */
  rotationIndex: number;
  /**
   * Fixed-mode mapping of weekday (0 = Sunday … 6 = Saturday) to a split-day id.
   * A weekday with no entry is treated as a rest day.
   */
  weekdayMap: Record<number, number>;
}

export interface SplitDay {
  id: number;
  splitId: number;
  name: string;
  orderIndex: number;
  restDay: boolean;
}

export interface SplitDayExercise {
  id: number;
  splitDayId: number;
  exerciseId: number;
  orderIndex: number;
  targetSets: number;
  targetRepMin: number;
  targetRepMax: number;
}

/** A planned exercise joined with its exercise record — what a screen renders. */
export interface PlannedExercise extends SplitDayExercise {
  exercise: Exercise;
}

export interface Workout {
  id: number;
  /** ISO date string (yyyy-MM-dd) the workout was performed. */
  date: string;
  splitDayId: number | null;
  notes: string | null;
  completed: boolean;
  createdAt: string;
}

export interface WorkoutSet {
  id: number;
  workoutId: number;
  exerciseId: number;
  setNumber: number;
  reps: number;
  weight: number;
  rpe: number | null;
  isWarmup: boolean;
}

/** A persisted set joined with the date of the workout it belongs to. */
export interface DatedSet extends WorkoutSet {
  date: string;
}

/** A set being edited in the logging UI before it is persisted. */
export interface DraftSet {
  reps: string;
  weight: string;
  rpe: string;
  isWarmup: boolean;
  /** id of the persisted row once saved, undefined while still a draft. */
  savedId?: number;
}

/** Target rep range + working weight for the progression engine. */
export interface RepRange {
  min: number;
  max: number;
}

export type PRKind = 'weight' | 'reps' | 'e1rm';

export interface PersonalRecord {
  kind: PRKind;
  exerciseId: number;
  /** The headline value: heaviest weight, most reps, or best estimated 1RM. */
  value: number;
  /** For a reps PR, the weight it was achieved at. */
  context?: number;
  date: string;
}
