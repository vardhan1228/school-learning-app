-- The parent's mobile number, which the teacher gives when they add a student. Only teachers see
-- it. Students added before this have an empty one until their teacher fills it in.
ALTER TABLE users ADD COLUMN parent_phone TEXT NOT NULL DEFAULT '';
