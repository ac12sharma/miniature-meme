/**
 * Database bootstrap. Owns the single SQLite connection and guarantees it is
 * opened, migrated, and seeded exactly once. Everything else in `src/db` calls
 * `getDb()` and gets a ready-to-use connection back.
 */

import * as SQLite from 'expo-sqlite';

import { SCHEMA_SQL, SCHEMA_VERSION } from './schema';
import { seedDatabase } from './seed';

const DB_NAME = 'progresslog.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initialize(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);

  const versionRow = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion < 1) {
    // First run on this device: lay down seed data so the app is usable
    // immediately, then stamp the schema version.
    await seedDatabase(db);
  }

  if (currentVersion !== SCHEMA_VERSION) {
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
  }

  return db;
}

/** Resolve the shared, fully-initialised database connection. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initialize();
  }
  return dbPromise;
}

/**
 * Drop every row (used by the "reset app data" action in Settings) and re-seed.
 * Keeps the same connection so React state can simply refetch afterwards.
 */
export async function resetDatabase(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM sets;
    DELETE FROM workouts;
    DELETE FROM split_day_exercises;
    DELETE FROM split_days;
    DELETE FROM splits;
    DELETE FROM exercises;
    DELETE FROM settings;
  `);
  await seedDatabase(db);
}
