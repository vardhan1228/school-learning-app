-- AI Studio: talking with Tara, sentence typing, and drawing.

-- Each turn of a free chat with Tara: what the child said (or typed) and her reply. Kept so
-- teachers can see what their students talk about.
CREATE TABLE ai_talks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  said TEXT NOT NULL,
  reply TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX ai_talks_user ON ai_talks (user_id, created_at);

-- One typed sentence: speed (words per minute) and accuracy (percent of characters right).
CREATE TABLE typing_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  wpm INTEGER NOT NULL,
  accuracy INTEGER NOT NULL,
  seconds REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX typing_results_user ON typing_results (user_id, created_at);

-- Pictures drawn with the mouse or a finger (PNG), with what Tara thought they show.
CREATE TABLE drawings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  prompt TEXT NOT NULL DEFAULT '',
  image BLOB NOT NULL,
  guess TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  matched INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX drawings_user ON drawings (user_id, created_at);
