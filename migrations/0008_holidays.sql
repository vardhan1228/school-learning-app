-- Days a class has off (festivals, events). No attendance is marked on them, and they show as H.
CREATE TABLE holidays (
  class_id TEXT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  day TEXT NOT NULL, -- YYYY-MM-DD
  name TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (class_id, day)
);
