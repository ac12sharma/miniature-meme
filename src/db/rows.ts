/**
 * Raw SQLite row shapes and the mappers that convert them into the idiomatic
 * domain types. Keeping the snake_case / 0|1 representation quarantined here
 * means no screen ever has to remember that `is_active` is an integer.
 */

import type {
  Exercise,
  ScheduleMode,
  Split,
  SplitDay,
  SplitDayExercise,
  Unit,
  Workout,
  WorkoutSet,
} from '@/types';

const toBool = (n: number): boolean => n === 1;

export interface ExerciseRow {
  id: number;
  name: string;
  muscle_group: string;
  default_unit: string;
  increment: number;
  notes: string | null;
  is_custom: number;
}

export function mapExercise(r: ExerciseRow): Exercise {
  return {
    id: r.id,
    name: r.name,
    muscleGroup: r.muscle_group,
    defaultUnit: r.default_unit as Unit,
    increment: r.increment,
    notes: r.notes,
    isCustom: toBool(r.is_custom),
  };
}

export interface SplitRow {
  id: number;
  name: string;
  is_active: number;
  schedule_mode: string;
  rotation_index: number;
  weekday_map: string;
}

export function mapSplit(r: SplitRow): Split {
  let weekdayMap: Record<number, number> = {};
  try {
    weekdayMap = JSON.parse(r.weekday_map) as Record<number, number>;
  } catch {
    weekdayMap = {};
  }
  return {
    id: r.id,
    name: r.name,
    isActive: toBool(r.is_active),
    scheduleMode: r.schedule_mode as ScheduleMode,
    rotationIndex: r.rotation_index,
    weekdayMap,
  };
}

export interface SplitDayRow {
  id: number;
  split_id: number;
  name: string;
  order_index: number;
  rest_day: number;
}

export function mapSplitDay(r: SplitDayRow): SplitDay {
  return {
    id: r.id,
    splitId: r.split_id,
    name: r.name,
    orderIndex: r.order_index,
    restDay: toBool(r.rest_day),
  };
}

export interface SplitDayExerciseRow {
  id: number;
  split_day_id: number;
  exercise_id: number;
  order_index: number;
  target_sets: number;
  target_rep_min: number;
  target_rep_max: number;
}

export function mapSplitDayExercise(r: SplitDayExerciseRow): SplitDayExercise {
  return {
    id: r.id,
    splitDayId: r.split_day_id,
    exerciseId: r.exercise_id,
    orderIndex: r.order_index,
    targetSets: r.target_sets,
    targetRepMin: r.target_rep_min,
    targetRepMax: r.target_rep_max,
  };
}

export interface WorkoutRow {
  id: number;
  date: string;
  split_day_id: number | null;
  notes: string | null;
  completed: number;
  created_at: string;
}

export function mapWorkout(r: WorkoutRow): Workout {
  return {
    id: r.id,
    date: r.date,
    splitDayId: r.split_day_id,
    notes: r.notes,
    completed: toBool(r.completed),
    createdAt: r.created_at,
  };
}

export interface SetRow {
  id: number;
  workout_id: number;
  exercise_id: number;
  set_number: number;
  reps: number;
  weight: number;
  rpe: number | null;
  is_warmup: number;
}

export function mapSet(r: SetRow): WorkoutSet {
  return {
    id: r.id,
    workoutId: r.workout_id,
    exerciseId: r.exercise_id,
    setNumber: r.set_number,
    reps: r.reps,
    weight: r.weight,
    rpe: r.rpe,
    isWarmup: toBool(r.is_warmup),
  };
}
