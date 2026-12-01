-- school-learning-db: everything the app keeps.
-- Apply with: npm run db:migrate   (or db:migrate:local for wrangler dev)
-- List columns (materials, sections, resources, plan, homework, data) hold JSON.

-- Students sign in with a username, teachers with their email; both are kept in `login`.
-- password_hash is "pbkdf2-sha256$<iterations>$<salt>$<hash>" (base64).
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
  name TEXT NOT NULL,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE,
  avatar TEXT NOT NULL DEFAULT '🦁',
  password_hash TEXT NOT NULL,
  class_id TEXT REFERENCES classes (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX users_class ON users (class_id);

-- A teacher's class. Students join it with its code.
CREATE TABLE classes (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX classes_teacher ON classes (teacher_id);

-- Signed-in sessions. id is the SHA-256 of the cookie, so a copy of this table can't sign anyone in.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- Daily allowances: sign-in attempts, sign-ups, voice and tutor calls.
CREATE TABLE rate_limits (
  day TEXT NOT NULL,
  key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, key)
);

-- A course unit, e.g. Level B, Unit 1 "A Day at School".
CREATE TABLE lesson_units (
  id INTEGER PRIMARY KEY,
  level TEXT NOT NULL,
  unit_no INTEGER NOT NULL,
  title TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  covers TEXT NOT NULL DEFAULT '',
  materials TEXT NOT NULL DEFAULT '[]',
  total_periods INTEGER NOT NULL DEFAULT 0,
  UNIQUE (level, unit_no)
);

CREATE TABLE lesson_weeks (
  id INTEGER PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES lesson_units (id) ON DELETE CASCADE,
  week_no INTEGER NOT NULL,
  title TEXT NOT NULL,
  goal TEXT NOT NULL DEFAULT '',
  UNIQUE (unit_id, week_no)
);

-- One class period. sections_covered is its line in the unit's period allocation table; the
-- rest is the teacher's lesson plan (plan = [{ "heading": "...", "points": ["..."] }]).
CREATE TABLE lesson_periods (
  id INTEGER PRIMARY KEY,
  week_id INTEGER NOT NULL REFERENCES lesson_weeks (id) ON DELETE CASCADE,
  period_no INTEGER NOT NULL,
  sections_covered TEXT NOT NULL,
  pages TEXT NOT NULL DEFAULT '',
  sections TEXT NOT NULL DEFAULT '[]',
  resources TEXT NOT NULL DEFAULT '[]',
  plan TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  homework TEXT NOT NULL DEFAULT '[]',
  lab INTEGER NOT NULL DEFAULT 0,
  UNIQUE (week_id, period_no)
);

-- What a student does in a period. kind: quiz, listen, words, repeat, speak, roleplay, present,
-- checklist; data holds that kind's content.
CREATE TABLE learning_activities (
  id INTEGER PRIMARY KEY,
  period_id INTEGER NOT NULL REFERENCES lesson_periods (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}',
  UNIQUE (period_id, position)
);

-- A student's best result per activity (stars 0 to 3).
CREATE TABLE learning_progress (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  activity_id INTEGER NOT NULL REFERENCES learning_activities (id) ON DELETE CASCADE,
  best_score INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_done_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, activity_id)
);

-- Every try: for streaks, and so teachers can see what a student said or chose.
CREATE TABLE learning_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  activity_id INTEGER NOT NULL REFERENCES learning_activities (id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX learning_attempts_user ON learning_attempts (user_id, created_at);

-- The tutor's spoken lines (MP3), so each sentence is only turned into speech once.
CREATE TABLE speech_cache (
  key TEXT PRIMARY KEY,
  audio BLOB NOT NULL,
  created_at TEXT NOT NULL
);
