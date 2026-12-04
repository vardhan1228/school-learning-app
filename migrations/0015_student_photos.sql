-- Students' photos (2026-12-04: the user asked for a real photo of every child, compulsory, and no
-- cartoon pictures). One small square JPEG per child; users.avatar points at it as
-- "photo:<user id>:<version>".
CREATE TABLE photos (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  image BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

-- No more cartoon pictures for students: until a photo is added they show a plain outline.
UPDATE users SET avatar = '' WHERE role = 'student' AND avatar NOT LIKE 'photo:%';
