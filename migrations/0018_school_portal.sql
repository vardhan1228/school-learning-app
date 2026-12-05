-- The school portal (public/*.html: parent, teacher, admin, student and hub pages) keeps its data
-- in D1 too (worker/school.ts).
--
-- Students, leave requests and absences are the same rows the React app uses (users,
-- leave_requests, attendance), with the extra details the portal shows. Notices, exam dates,
-- notes to parents and the subjects' syllabus progress are the portal's own records
-- (school_items), one JSON row each.

-- An admin is a teacher account that also runs the portal's admin pages.
ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
-- The other parent's mobile: a parent signs in with either number (auth.ts parentLogin).
ALTER TABLE users ADD COLUMN parent_phone2 TEXT NOT NULL DEFAULT '';

-- The portal's class keys: grade (nursery, lkg, ukg, g1 … g4) and section (A, B, …).
ALTER TABLE classes ADD COLUMN grade TEXT;
ALTER TABLE classes ADD COLUMN section TEXT;
CREATE INDEX classes_grade ON classes (grade, section);

-- The admission record of a student (admission no., date of birth, parents, address, documents…),
-- as the admin's Register Student form fills it in.
CREATE TABLE student_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);

-- A parent's own words with a leave request, who answered it, and whether the parent has seen
-- the answer.
ALTER TABLE leave_requests ADD COLUMN details TEXT NOT NULL DEFAULT '';
ALTER TABLE leave_requests ADD COLUMN parent_name TEXT NOT NULL DEFAULT '';
ALTER TABLE leave_requests ADD COLUMN decided_by TEXT NOT NULL DEFAULT '';
ALTER TABLE leave_requests ADD COLUMN parent_seen INTEGER NOT NULL DEFAULT 0;

-- Who marked an absence, and whether the parent has seen it.
ALTER TABLE attendance ADD COLUMN marked_by TEXT NOT NULL DEFAULT '';
ALTER TABLE attendance ADD COLUMN parent_seen INTEGER NOT NULL DEFAULT 0;

-- The portal's other records: collection is alerts (notices), exams (exam dates), notes (a
-- teacher's note on a student to the parents), subjects (a class's subject and its chapters) or
-- acks (notices a user has seen; id is "<user id>:<notice id>").
CREATE TABLE school_items (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
