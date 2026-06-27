/**
 * Repository for splits, their days, and the exercises planned on each day.
 */

import type {
  Exercise,
  PlannedExercise,
  ScheduleMode,
  Split,
  SplitDay,
} from '@/types';

import { getDb } from './database';
import {
  mapExercise,
  mapSplit,
  mapSplitDay,
  mapSplitDayExercise,
  type ExerciseRow,
  type SplitDayExerciseRow,
  type SplitDayRow,
  type SplitRow,
} from './rows';

/* -------------------------------------------------------------------------- */
/* Splits                                                                      */
/* -------------------------------------------------------------------------- */

export async function listSplits(): Promise<Split[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SplitRow>('SELECT * FROM splits ORDER BY name;');
  return rows.map(mapSplit);
}

export async function getSplit(id: number): Promise<Split | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SplitRow>('SELECT * FROM splits WHERE id = ?;', [id]);
  return row ? mapSplit(row) : null;
}

export async function getActiveSplit(): Promise<Split | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SplitRow>(
    'SELECT * FROM splits WHERE is_active = 1 LIMIT 1;'
  );
  return row ? mapSplit(row) : null;
}

export async function createSplit(
  name: string,
  scheduleMode: ScheduleMode
): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    'INSERT INTO splits (name, schedule_mode, is_active) VALUES (?, ?, 0);',
    [name, scheduleMode]
  );
  return result.lastInsertRowId;
}

export async function renameSplit(id: number, name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET name = ? WHERE id = ?;', [name, id]);
}

export async function setScheduleMode(id: number, mode: ScheduleMode): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET schedule_mode = ? WHERE id = ?;', [mode, id]);
}

export async function setWeekdayMap(
  id: number,
  weekdayMap: Record<number, number>
): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET weekday_map = ? WHERE id = ?;', [
    JSON.stringify(weekdayMap),
    id,
  ]);
}

export async function setRotationIndex(id: number, index: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE splits SET rotation_index = ? WHERE id = ?;', [index, id]);
}

/** Mark exactly one split active (clears the flag on all others). */
export async function activateSplit(id: number): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE splits SET is_active = 0;');
    await db.runAsync('UPDATE splits SET is_active = 1 WHERE id = ?;', [id]);
  });
}

export async function deleteSplit(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM splits WHERE id = ?;', [id]);
}

/* -------------------------------------------------------------------------- */
/* Split days                                                                  */
/* -------------------------------------------------------------------------- */

export async function listDays(splitId: number): Promise<SplitDay[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SplitDayRow>(
    'SELECT * FROM split_days WHERE split_id = ? ORDER BY order_index;',
    [splitId]
  );
  return rows.map(mapSplitDay);
}

export async function getDay(id: number): Promise<SplitDay | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SplitDayRow>(
    'SELECT * FROM split_days WHERE id = ?;',
    [id]
  );
  return row ? mapSplitDay(row) : null;
}

export async function addDay(
  splitId: number,
  name: string,
  restDay: boolean
): Promise<number> {
  const db = await getDb();
  const next = await db.getFirstAsync<{ n: number }>(
    'SELECT COALESCE(MAX(order_index) + 1, 0) AS n FROM split_days WHERE split_id = ?;',
    [splitId]
  );
  const result = await db.runAsync(
    'INSERT INTO split_days (split_id, name, order_index, rest_day) VALUES (?, ?, ?, ?);',
    [splitId, name, next?.n ?? 0, restDay ? 1 : 0]
  );
  return result.lastInsertRowId;
}

export async function updateDay(
  id: number,
  name: string,
  restDay: boolean
): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE split_days SET name = ?, rest_day = ? WHERE id = ?;', [
    name,
    restDay ? 1 : 0,
    id,
  ]);
}

export async function deleteDay(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM split_days WHERE id = ?;', [id]);
}

/** Persist a new ordering by writing each day's index in one transaction. */
export async function reorderDays(orderedIds: number[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await db.runAsync('UPDATE split_days SET order_index = ? WHERE id = ?;', [
        i,
        orderedIds[i],
      ]);
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Planned exercises on a day                                                  */
/* -------------------------------------------------------------------------- */

interface PlannedRow extends SplitDayExerciseRow {
  ex_id: number;
  ex_name: string;
  ex_muscle_group: string;
  ex_default_unit: string;
  ex_increment: number;
  ex_notes: string | null;
  ex_is_custom: number;
}

export async function listPlannedExercises(
  splitDayId: number
): Promise<PlannedExercise[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<PlannedRow>(
    `SELECT sde.*,
            e.id            AS ex_id,
            e.name          AS ex_name,
            e.muscle_group  AS ex_muscle_group,
            e.default_unit  AS ex_default_unit,
            e.increment     AS ex_increment,
            e.notes         AS ex_notes,
            e.is_custom     AS ex_is_custom
       FROM split_day_exercises sde
       JOIN exercises e ON e.id = sde.exercise_id
      WHERE sde.split_day_id = ?
      ORDER BY sde.order_index;`,
    [splitDayId]
  );

  return rows.map((r) => {
    const exerciseRow: ExerciseRow = {
      id: r.ex_id,
      name: r.ex_name,
      muscle_group: r.ex_muscle_group,
      default_unit: r.ex_default_unit,
      increment: r.ex_increment,
      notes: r.ex_notes,
      is_custom: r.ex_is_custom,
    };
    const exercise: Exercise = mapExercise(exerciseRow);
    return { ...mapSplitDayExercise(r), exercise };
  });
}

export interface PlannedExerciseInput {
  targetSets: number;
  targetRepMin: number;
  targetRepMax: number;
}

export async function addExerciseToDay(
  splitDayId: number,
  exerciseId: number,
  input: PlannedExerciseInput
): Promise<number> {
  const db = await getDb();
  const next = await db.getFirstAsync<{ n: number }>(
    'SELECT COALESCE(MAX(order_index) + 1, 0) AS n FROM split_day_exercises WHERE split_day_id = ?;',
    [splitDayId]
  );
  const result = await db.runAsync(
    `INSERT INTO split_day_exercises
       (split_day_id, exercise_id, order_index, target_sets, target_rep_min, target_rep_max)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      splitDayId,
      exerciseId,
      next?.n ?? 0,
      input.targetSets,
      input.targetRepMin,
      input.targetRepMax,
    ]
  );
  return result.lastInsertRowId;
}

export async function updatePlannedExercise(
  id: number,
  input: PlannedExerciseInput
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE split_day_exercises
        SET target_sets = ?, target_rep_min = ?, target_rep_max = ?
      WHERE id = ?;`,
    [input.targetSets, input.targetRepMin, input.targetRepMax, id]
  );
}

export async function removePlannedExercise(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM split_day_exercises WHERE id = ?;', [id]);
}
