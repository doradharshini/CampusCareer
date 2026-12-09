-- Classroom: classes, who joined them, lessons, announcements, assignments and submissions.
-- User ids come from campuscareer-backend's JWT ("sub" claim). They are plain numbers here,
-- NOT foreign keys: the users table belongs to the other service.

CREATE TABLE classes (
  id            BIGSERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  subject       VARCHAR(80),
  description   TEXT,
  join_code     VARCHAR(12)  NOT NULL UNIQUE,
  teacher_id    BIGINT       NOT NULL,
  teacher_email VARCHAR(255) NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_classes_teacher ON classes (teacher_id);

CREATE TABLE enrollments (
  id            BIGSERIAL PRIMARY KEY,
  class_id      BIGINT       NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_id    BIGINT       NOT NULL,
  student_email VARCHAR(255) NOT NULL,
  joined_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_enrollment UNIQUE (class_id, student_id)   -- join twice = still one row
);
-- "Which classes am I in?" (the unique index above already serves class_id lookups)
CREATE INDEX idx_enrollments_student ON enrollments (student_id);

CREATE TABLE lessons (
  id         BIGSERIAL PRIMARY KEY,
  class_id   BIGINT       NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title      VARCHAR(200) NOT NULL,
  body       TEXT,
  link_url   VARCHAR(500),
  file_key   VARCHAR(80),          -- name on disk (random UUID), never the user's file name
  file_name  VARCHAR(200),         -- original name, only shown to people
  file_size  BIGINT,
  author_id  BIGINT       NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_lessons_class ON lessons (class_id, created_at DESC);

CREATE TABLE announcements (
  id           BIGSERIAL PRIMARY KEY,
  class_id     BIGINT       NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id    BIGINT       NOT NULL,
  author_email VARCHAR(255) NOT NULL,
  message      TEXT         NOT NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_announcements_class ON announcements (class_id, created_at DESC);

CREATE TABLE assignments (
  id           BIGSERIAL PRIMARY KEY,
  class_id     BIGINT       NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title        VARCHAR(200) NOT NULL,
  instructions TEXT,
  due_at       TIMESTAMPTZ,
  max_points   INT          NOT NULL DEFAULT 100 CHECK (max_points BETWEEN 1 AND 1000),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_assignments_class ON assignments (class_id, created_at DESC);

CREATE TABLE submissions (
  id            BIGSERIAL PRIMARY KEY,
  assignment_id BIGINT       NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    BIGINT       NOT NULL,
  student_email VARCHAR(255) NOT NULL,
  text_answer   TEXT,
  file_key      VARCHAR(80),
  file_name     VARCHAR(200),
  file_size     BIGINT,
  submitted_at  TIMESTAMPTZ  NOT NULL,
  points        INT CHECK (points >= 0),
  feedback      TEXT,
  graded_at     TIMESTAMPTZ,
  CONSTRAINT uq_submission UNIQUE (assignment_id, student_id)  -- one submission per student; resubmit = update
);
CREATE INDEX idx_submissions_student ON submissions (student_id);
