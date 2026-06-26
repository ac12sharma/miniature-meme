/**
 * SQLite schema for ProgressLog.
 *
 * The DDL is kept as a single idempotent script (CREATE TABLE IF NOT EXISTS) and
 * versioned via SQLite's `user_version` pragma so future migrations can be added
 * without losing local data. Foreign keys cascade deletes so removing a split or
 * workout tidies up its children automatically.
 */

export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS exercises (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  muscle_group  TEXT    NOT NULL,
  default_unit  TEXT    NOT NULL DEFAULT 'kg',
  increment     REAL    NOT NULL DEFAULT 2.5,
  notes         TEXT,
  is_custom     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS splits (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  is_active      INTEGER NOT NULL DEFAULT 0,
  schedule_mode  TEXT    NOT NULL DEFAULT 'rotating',
  rotation_index INTEGER NOT NULL DEFAULT 0,
  weekday_map    TEXT    NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS split_days (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  split_id    INTEGER NOT NULL,
  name        TEXT    NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  rest_day    INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (split_id) REFERENCES splits (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS split_day_exercises (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  split_day_id   INTEGER NOT NULL,
  exercise_id    INTEGER NOT NULL,
  order_index    INTEGER NOT NULL DEFAULT 0,
  target_sets    INTEGER NOT NULL DEFAULT 3,
  target_rep_min INTEGER NOT NULL DEFAULT 8,
  target_rep_max INTEGER NOT NULL DEFAULT 12,
  FOREIGN KEY (split_day_id) REFERENCES split_days (id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id)  REFERENCES exercises (id)  ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workouts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  date         TEXT    NOT NULL,
  split_day_id INTEGER,
  notes        TEXT,
  completed    INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL,
  FOREIGN KEY (split_day_id) REFERENCES split_days (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_id  INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  set_number  INTEGER NOT NULL,
  reps        INTEGER NOT NULL,
  weight      REAL    NOT NULL,
  rpe         REAL,
  is_warmup   INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (workout_id)  REFERENCES workouts (id)  ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE INDEX IF NOT EXISTS idx_sets_workout    ON sets (workout_id);
CREATE INDEX IF NOT EXISTS idx_sets_exercise   ON sets (exercise_id);
CREATE INDEX IF NOT EXISTS idx_workouts_date   ON workouts (date);
CREATE INDEX IF NOT EXISTS idx_day_ex_day      ON split_day_exercises (split_day_id);
`;
