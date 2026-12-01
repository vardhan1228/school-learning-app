-- AI games with Tara: Riddle Time, Guess My Secret and Story Together. The secret stays on the
-- server; data holds the game's clues, questions or story so far.
CREATE TABLE ai_games (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  game TEXT NOT NULL, -- riddle | secret | story
  secret TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}',
  turns INTEGER NOT NULL DEFAULT 0,
  won INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX ai_games_user ON ai_games (user_id, created_at);
