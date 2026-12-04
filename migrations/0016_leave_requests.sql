-- A parent's request for their child to be away from school for some days, sent to the class
-- teacher, who approves or rejects it (with an optional note back). The parent can take back one
-- that's still waiting, which deletes it.
CREATE TABLE leave_requests (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  from_day TEXT NOT NULL, -- YYYY-MM-DD
  to_day TEXT NOT NULL, -- YYYY-MM-DD, the same day or after
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note TEXT, -- the teacher's note back
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX leave_requests_student ON leave_requests (student_id, created_at);
CREATE INDEX leave_requests_class ON leave_requests (class_id, status, created_at);
