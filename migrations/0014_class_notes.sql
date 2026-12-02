-- The teacher's note to parents for a day ("Today's update"): one per class per day. Parents see
-- the latest ones on their child's page.
CREATE TABLE class_notes (
  class_id TEXT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  day TEXT NOT NULL, -- YYYY-MM-DD, the teacher's date
  text TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (class_id, day)
);
