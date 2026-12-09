-- Classroom and Prep (classroom-prep-service) need teachers.
-- A CHECK constraint cannot be edited in place: drop it and add the wider one in the same migration.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('STUDENT', 'ALUMNI', 'ADMIN', 'TEACHER'));
