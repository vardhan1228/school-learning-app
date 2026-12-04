-- The class teacher's name, as parents and the teacher panel show it (the user asked on 2026-12-04
-- for each class's own teacher instead of the account's name, which can be a shared "admin"
-- login). Existing classes take their account's name, except a shared admin account.
ALTER TABLE classes ADD COLUMN teacher_name TEXT;
UPDATE classes SET teacher_name = (SELECT name FROM users WHERE users.id = classes.teacher_id)
WHERE (SELECT lower(trim(name)) FROM users WHERE users.id = classes.teacher_id) NOT IN ('admin', 'administrator');
