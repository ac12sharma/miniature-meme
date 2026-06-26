/**
 * Repository for workouts and their sets — including the queries that power
 * progressive overload (last session lookup) and the progress charts (full
 * dated-set history).
 */

import type { DatedSet, Workout, WorkoutSet } from '@/types';

import { getDb } from './database';
import { mapSet, mapWorkout, type SetRow, type WorkoutRow } from './rows';

/* -------------------------------------------------------------------------- */
/* Workouts                                                                    */
/* -------------------------------------------------------------------------- */

export async function createWorkout(
  date: string,
  splitDayId: number | null
): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    'INSERT INTO workouts (date, split_day_id, completed, created_at) VALUES (?, ?, 0, ?);',
    [date, splitDayId, new Date().toISOString()]
  );
  return result.lastInsertRowId;
}

export async function getWorkout(id: number): Promise<Workout | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?;', [
    id,
  ]);
  return row ? mapWorkout(row) : null;
}

/** Completed workouts, newest first — the history list. */
export async function listCompletedWorkouts(limit = 100): Promise<Workout[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<WorkoutRow>(
    'SELECT * FROM workouts WHERE completed = 1 ORDER BY date DESC, created_at DESC LIMIT ?;',
    [limit]
  );
  return rows.map(mapWorkout);
}

export async function completeWorkout(id: string | number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE workouts SET completed = 1 WHERE id = ?;', [id]);
}

export async function updateWorkoutNotes(id: number, notes: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE workouts SET notes = ? WHERE id = ?;', [notes, id]);
}

export async function deleteWorkout(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM workouts WHERE id = ?;', [id]);
}

/** Dates (yyyy-MM-dd) of every completed workout — feeds streak/consistency. */
export async function listCompletedWorkoutDates(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>(
    'SELECT DISTINCT date FROM workouts WHERE completed = 1 ORDER BY date DESC;'
  );
  return rows.map((r) => r.date);
}

export async function countCompletedSince(dateISO: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM workouts WHERE completed = 1 AND date >= ?;',
    [dateISO]
  );
  return row?.n ?? 0;
}

/* -------------------------------------------------------------------------- */
/* Sets                                                                        */
/* -------------------------------------------------------------------------- */

export interface SetInput {
  workoutId: number;
  exerciseId: number;
  setNumber: number;
  reps: number;
  weight: number;
  rpe: number | null;
  isWarmup: boolean;
}

export async function listSets(workoutId: number): Promise<WorkoutSet[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SetRow>(
    'SELECT * FROM sets WHERE workout_id = ? ORDER BY exercise_id, set_number;',
    [workoutId]
  );
  return rows.map(mapSet);
}

export async function addSet(input: SetInput): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO sets (workout_id, exercise_id, set_number, reps, weight, rpe, is_warmup)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      input.workoutId,
      input.exerciseId,
      input.setNumber,
      input.reps,
      input.weight,
      input.rpe,
      input.isWarmup ? 1 : 0,
    ]
  );
  return result.lastInsertRowId;
}

export async function updateSet(
  id: number,
  fields: Pick<SetInput, 'reps' | 'weight' | 'rpe' | 'isWarmup'>
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE sets SET reps = ?, weight = ?, rpe = ?, is_warmup = ? WHERE id = ?;',
    [fields.reps, fields.weight, fields.rpe, fields.isWarmup ? 1 : 0, id]
  );
}

export async function deleteSet(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM sets WHERE id = ?;', [id]);
}

/* -------------------------------------------------------------------------- */
/* Progressive-overload + analytics queries                                    */
/* -------------------------------------------------------------------------- */

/**
 * Sets from the most recent completed workout (other than `excludeWorkoutId`)
 * that included `exerciseId`. This is the "last time" reference shown inline
 * while logging.
 */
export async function lastSessionSets(
  exerciseId: number,
  excludeWorkoutId = 0
): Promise<WorkoutSet[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SetRow>(
    `SELECT s.* FROM sets s
      WHERE s.exercise_id = ?
        AND s.workout_id = (
          SELECT w.id FROM workouts w
          JOIN sets s2 ON s2.workout_id = w.id AND s2.exercise_id = ?
          WHERE w.completed = 1 AND w.id != ?
          ORDER BY w.date DESC, w.created_at DESC
          LIMIT 1
        )
      ORDER BY s.set_number;`,
    [exerciseId, exerciseId, excludeWorkoutId]
  );
  return rows.map(mapSet);
}

/**
 * Every set ever logged for an exercise in a completed workout, tagged with the
 * workout date. Powers PR detection and the progress charts.
 */
export async function datedHistoryForExercise(
  exerciseId: number,
  excludeWorkoutId = 0
): Promise<DatedSet[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SetRow & { date: string }>(
    `SELECT s.*, w.date AS date
       FROM sets s
       JOIN workouts w ON w.id = s.workout_id
      WHERE s.exercise_id = ? AND w.completed = 1 AND w.id != ?
      ORDER BY w.date ASC, s.set_number ASC;`,
    [exerciseId, excludeWorkoutId]
  );
  return rows.map((r) => ({ ...mapSet(r), date: r.date }));
}

/** Distinct exercise ids that have ever been logged — the progress menu. */
export async function listLoggedExerciseIds(): Promise<number[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ exercise_id: number }>(
    `SELECT DISTINCT s.exercise_id
       FROM sets s JOIN workouts w ON w.id = s.workout_id
      WHERE w.completed = 1;`
  );
  return rows.map((r) => r.exercise_id);
}

export interface HistoryEntry {
  id: number;
  date: string;
  dayName: string | null;
  setCount: number;
  volume: number;
}

/** Completed workouts with day name, set count, and volume — the history list. */
export async function listHistoryEntries(limit = 100): Promise<HistoryEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    date: string;
    day_name: string | null;
    set_count: number;
    volume: number;
  }>(
    `SELECT w.id, w.date, sd.name AS day_name,
            COUNT(CASE WHEN s.is_warmup = 0 THEN s.id END) AS set_count,
            COALESCE(SUM(CASE WHEN s.is_warmup = 0 THEN s.weight * s.reps ELSE 0 END), 0) AS volume
       FROM workouts w
       LEFT JOIN split_days sd ON sd.id = w.split_day_id
       LEFT JOIN sets s ON s.workout_id = w.id
      WHERE w.completed = 1
      GROUP BY w.id
      ORDER BY w.date DESC, w.created_at DESC
      LIMIT ?;`,
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    dayName: r.day_name,
    setCount: r.set_count,
    volume: r.volume,
  }));
}

export interface SessionVolume {
  date: string;
  volume: number;
}

/** Total volume per completed session, oldest → newest, for the dashboard trend. */
export async function recentSessionVolumes(limit = 12): Promise<SessionVolume[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SessionVolume>(
    `SELECT w.date AS date, COALESCE(SUM(s.weight * s.reps), 0) AS volume
       FROM workouts w
       LEFT JOIN sets s ON s.workout_id = w.id AND s.is_warmup = 0
      WHERE w.completed = 1
      GROUP BY w.id
      ORDER BY w.date DESC, w.created_at DESC
      LIMIT ?;`,
    [limit]
  );
  return rows.reverse();
}
