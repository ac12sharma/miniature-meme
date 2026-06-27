/**
 * Repository for the exercise library.
 */

import type { Exercise, Unit } from '@/types';

import { getDb } from './database';
import { mapExercise, type ExerciseRow } from './rows';

export interface ExerciseInput {
  name: string;
  muscleGroup: string;
  defaultUnit: Unit;
  increment: number;
  notes?: string | null;
}

export async function listExercises(): Promise<Exercise[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ExerciseRow>(
    'SELECT * FROM exercises ORDER BY muscle_group, name;'
  );
  return rows.map(mapExercise);
}

export async function getExercise(id: number): Promise<Exercise | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ExerciseRow>(
    'SELECT * FROM exercises WHERE id = ?;',
    [id]
  );
  return row ? mapExercise(row) : null;
}

export async function createExercise(input: ExerciseInput): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO exercises (name, muscle_group, default_unit, increment, notes, is_custom)
     VALUES (?, ?, ?, ?, ?, 1);`,
    [input.name, input.muscleGroup, input.defaultUnit, input.increment, input.notes ?? null]
  );
  return result.lastInsertRowId;
}

export async function updateExercise(id: number, input: ExerciseInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE exercises
       SET name = ?, muscle_group = ?, default_unit = ?, increment = ?, notes = ?
     WHERE id = ?;`,
    [input.name, input.muscleGroup, input.defaultUnit, input.increment, input.notes ?? null, id]
  );
}

export async function deleteExercise(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM exercises WHERE id = ?;', [id]);
}
