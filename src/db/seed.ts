/**
 * First-run seed data. Operates directly on the passed connection (it runs
 * inside database initialisation, before `getDb()` has resolved) and gives a new
 * user a usable exercise library plus an example Push/Pull/Legs split they can
 * edit or delete.
 */

import type * as SQLite from 'expo-sqlite';

import type { Unit } from '@/types';

interface SeedExercise {
  name: string;
  muscleGroup: string;
  unit: Unit;
  increment: number;
}

const EXERCISES: SeedExercise[] = [
  // Compounds
  { name: 'Barbell Bench Press', muscleGroup: 'Chest', unit: 'kg', increment: 2.5 },
  { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', unit: 'kg', increment: 2.5 },
  { name: 'Overhead Press', muscleGroup: 'Shoulders', unit: 'kg', increment: 2.5 },
  { name: 'Barbell Back Squat', muscleGroup: 'Quads', unit: 'kg', increment: 5 },
  { name: 'Romanian Deadlift', muscleGroup: 'Hamstrings', unit: 'kg', increment: 5 },
  { name: 'Conventional Deadlift', muscleGroup: 'Back', unit: 'kg', increment: 5 },
  { name: 'Barbell Row', muscleGroup: 'Back', unit: 'kg', increment: 2.5 },
  { name: 'Pull-up', muscleGroup: 'Back', unit: 'kg', increment: 2.5 },
  { name: 'Lat Pulldown', muscleGroup: 'Back', unit: 'kg', increment: 2.5 },
  { name: 'Leg Press', muscleGroup: 'Quads', unit: 'kg', increment: 5 },
  // Isolation
  { name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', unit: 'kg', increment: 1 },
  { name: 'Cable Fly', muscleGroup: 'Chest', unit: 'kg', increment: 2.5 },
  { name: 'Face Pull', muscleGroup: 'Rear Delts', unit: 'kg', increment: 2.5 },
  { name: 'Barbell Curl', muscleGroup: 'Biceps', unit: 'kg', increment: 1.25 },
  { name: 'Hammer Curl', muscleGroup: 'Biceps', unit: 'kg', increment: 1.25 },
  { name: 'Triceps Pushdown', muscleGroup: 'Triceps', unit: 'kg', increment: 2.5 },
  { name: 'Leg Curl', muscleGroup: 'Hamstrings', unit: 'kg', increment: 2.5 },
  { name: 'Standing Calf Raise', muscleGroup: 'Calves', unit: 'kg', increment: 2.5 },
];

interface SeedPlannedExercise {
  exercise: string;
  sets: number;
  repMin: number;
  repMax: number;
}

interface SeedDay {
  name: string;
  restDay: boolean;
  exercises: SeedPlannedExercise[];
}

const SPLIT_DAYS: SeedDay[] = [
  {
    name: 'Push',
    restDay: false,
    exercises: [
      { exercise: 'Barbell Bench Press', sets: 3, repMin: 6, repMax: 10 },
      { exercise: 'Overhead Press', sets: 3, repMin: 8, repMax: 12 },
      { exercise: 'Incline Dumbbell Press', sets: 3, repMin: 8, repMax: 12 },
      { exercise: 'Triceps Pushdown', sets: 3, repMin: 10, repMax: 15 },
      { exercise: 'Dumbbell Lateral Raise', sets: 3, repMin: 12, repMax: 20 },
    ],
  },
  {
    name: 'Pull',
    restDay: false,
    exercises: [
      { exercise: 'Barbell Row', sets: 3, repMin: 6, repMax: 10 },
      { exercise: 'Lat Pulldown', sets: 3, repMin: 8, repMax: 12 },
      { exercise: 'Face Pull', sets: 3, repMin: 12, repMax: 20 },
      { exercise: 'Barbell Curl', sets: 3, repMin: 8, repMax: 12 },
      { exercise: 'Hammer Curl', sets: 3, repMin: 10, repMax: 15 },
    ],
  },
  {
    name: 'Legs',
    restDay: false,
    exercises: [
      { exercise: 'Barbell Back Squat', sets: 3, repMin: 5, repMax: 8 },
      { exercise: 'Romanian Deadlift', sets: 3, repMin: 8, repMax: 12 },
      { exercise: 'Leg Press', sets: 3, repMin: 10, repMax: 15 },
      { exercise: 'Leg Curl', sets: 3, repMin: 10, repMax: 15 },
      { exercise: 'Standing Calf Raise', sets: 4, repMin: 10, repMax: 15 },
    ],
  },
  { name: 'Rest', restDay: true, exercises: [] },
];

export async function seedDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM exercises;'
  );
  if ((existing?.n ?? 0) > 0) return; // already seeded

  await db.withTransactionAsync(async () => {
    // Exercise library (is_custom = 0 marks them as built-in).
    const exerciseIds = new Map<string, number>();
    for (const e of EXERCISES) {
      const res = await db.runAsync(
        `INSERT INTO exercises (name, muscle_group, default_unit, increment, is_custom)
         VALUES (?, ?, ?, ?, 0);`,
        [e.name, e.muscleGroup, e.unit, e.increment]
      );
      exerciseIds.set(e.name, res.lastInsertRowId);
    }

    // Example split — rotating, and active out of the box.
    const splitRes = await db.runAsync(
      `INSERT INTO splits (name, is_active, schedule_mode, rotation_index, weekday_map)
       VALUES ('Push / Pull / Legs', 1, 'rotating', 0, '{}');`
    );
    const splitId = splitRes.lastInsertRowId;

    for (let i = 0; i < SPLIT_DAYS.length; i += 1) {
      const day = SPLIT_DAYS[i];
      const dayRes = await db.runAsync(
        `INSERT INTO split_days (split_id, name, order_index, rest_day)
         VALUES (?, ?, ?, ?);`,
        [splitId, day.name, i, day.restDay ? 1 : 0]
      );
      const dayId = dayRes.lastInsertRowId;

      for (let j = 0; j < day.exercises.length; j += 1) {
        const pe = day.exercises[j];
        const exerciseId = exerciseIds.get(pe.exercise);
        if (exerciseId === undefined) continue;
        await db.runAsync(
          `INSERT INTO split_day_exercises
             (split_day_id, exercise_id, order_index, target_sets, target_rep_min, target_rep_max)
           VALUES (?, ?, ?, ?, ?, ?);`,
          [dayId, exerciseId, j, pe.sets, pe.repMin, pe.repMax]
        );
      }
    }
  });
}
