-- Parents sign in with their child's username and their own mobile number. Their session is on
-- the child's account but marked 'parent', which only lets them look, never do or change things.
ALTER TABLE sessions ADD COLUMN kind TEXT NOT NULL DEFAULT 'user';
