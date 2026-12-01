-- Daily attendance, marked by the class teacher: one row per student per day.
CREATE TABLE attendance (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day TEXT NOT NULL, -- YYYY-MM-DD, the teacher's date
  class_id TEXT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent')),
  marked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX attendance_class_day ON attendance (class_id, day);
