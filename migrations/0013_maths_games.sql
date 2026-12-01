-- Maths games: one row per round played (Balloon Pop, Beat the Clock or Maths Race), with the
-- grade and topic, how many were right, and how long it took.
CREATE TABLE maths_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  grade TEXT NOT NULL,
  topic TEXT NOT NULL,
  game TEXT NOT NULL,
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  seconds REAL NOT NULL,
  won INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX maths_results_user ON maths_results (user_id, created_at);
