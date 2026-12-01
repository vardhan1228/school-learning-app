-- Marks: a class's exams (like "Unit Test 1"), each exam's subjects with their maximum marks, and
-- each student's marks per subject. A row with absent = 1 means the student missed that paper.
CREATE TABLE exams (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  held_on TEXT, -- YYYY-MM-DD
  created_at TEXT NOT NULL
);
CREATE INDEX exams_class ON exams (class_id);

CREATE TABLE exam_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id TEXT NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  max_marks INTEGER NOT NULL,
  position INTEGER NOT NULL
);
CREATE INDEX exam_subjects_exam ON exam_subjects (exam_id);

CREATE TABLE marks (
  subject_id INTEGER NOT NULL REFERENCES exam_subjects (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  marks REAL,
  absent INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (subject_id, user_id)
);
CREATE INDEX marks_user ON marks (user_id);
