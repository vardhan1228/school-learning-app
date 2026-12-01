-- Storybook: each page's picture, painted by AI the first time the page is opened (JPEG).
CREATE TABLE story_pages (
  game_id TEXT NOT NULL REFERENCES ai_games (id) ON DELETE CASCADE,
  page INTEGER NOT NULL,
  image BLOB NOT NULL,
  PRIMARY KEY (game_id, page)
);
