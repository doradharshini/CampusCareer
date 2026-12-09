-- Prep: question bank, quizzes, attempts (with answers), interview practice.

CREATE TABLE questions (
  id            BIGSERIAL PRIMARY KEY,
  subject       VARCHAR(80) NOT NULL,
  topic         VARCHAR(80) NOT NULL,
  difficulty    VARCHAR(10) NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
  text          TEXT        NOT NULL,
  options       TEXT[]      NOT NULL,           -- the choices, in order
  correct_index INT         NOT NULL,           -- 0-based position of the right choice
  explanation   TEXT,
  created_by    BIGINT,                         -- NULL = seeded by the system
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_question_options CHECK (cardinality(options) BETWEEN 2 AND 6),
  CONSTRAINT chk_question_correct CHECK (correct_index >= 0 AND correct_index < cardinality(options))
);
CREATE INDEX idx_questions_subject_topic ON questions (subject, topic);

CREATE TABLE quizzes (
  id                 BIGSERIAL PRIMARY KEY,
  title              VARCHAR(200) NOT NULL,
  subject            VARCHAR(80),
  class_id           BIGINT REFERENCES classes(id) ON DELETE CASCADE,  -- NULL = open to every student
  time_limit_minutes INT          NOT NULL CHECK (time_limit_minutes BETWEEN 1 AND 180),
  published          BOOLEAN      NOT NULL DEFAULT false,
  created_by         BIGINT,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_quizzes_class ON quizzes (class_id);

-- Which questions are in a quiz, and in which order (many-to-many with a position).
CREATE TABLE quiz_questions (
  quiz_id     BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_id BIGINT NOT NULL REFERENCES questions(id),   -- blocks deleting a question that a quiz uses
  position    INT    NOT NULL,
  PRIMARY KEY (quiz_id, position),
  CONSTRAINT uq_quiz_question UNIQUE (quiz_id, question_id)
);

CREATE TABLE attempts (
  id            BIGSERIAL PRIMARY KEY,
  quiz_id       BIGINT       NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id    BIGINT       NOT NULL,
  student_email VARCHAR(255) NOT NULL,
  status        VARCHAR(12)  NOT NULL CHECK (status IN ('IN_PROGRESS', 'SUBMITTED')),
  started_at    TIMESTAMPTZ  NOT NULL,
  submitted_at  TIMESTAMPTZ,
  score         INT,
  total         INT,
  late          BOOLEAN      NOT NULL DEFAULT false,
  version       BIGINT       NOT NULL DEFAULT 0       -- optimistic locking: two submits at once, one wins
);
-- At most ONE open attempt per student per quiz (a partial unique index: only rows WHERE ... count).
CREATE UNIQUE INDEX uq_attempt_open ON attempts (quiz_id, student_id) WHERE status = 'IN_PROGRESS';
CREATE INDEX idx_attempts_student ON attempts (student_id, status);

CREATE TABLE attempt_answers (
  id           BIGSERIAL PRIMARY KEY,
  attempt_id   BIGINT  NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id  BIGINT  NOT NULL REFERENCES questions(id),
  chosen_index INT,                    -- NULL = skipped
  correct      BOOLEAN NOT NULL,
  CONSTRAINT uq_attempt_answer UNIQUE (attempt_id, question_id)
);

CREATE TABLE interview_questions (
  id           BIGSERIAL PRIMARY KEY,
  category     VARCHAR(60) NOT NULL,
  difficulty   VARCHAR(10) NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
  question     TEXT        NOT NULL,
  model_answer TEXT,
  created_by   BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_interview_category ON interview_questions (category);

-- A student's self-rating per interview question. No row = not started.
CREATE TABLE interview_progress (
  id          BIGSERIAL PRIMARY KEY,
  student_id  BIGINT      NOT NULL,
  question_id BIGINT      NOT NULL REFERENCES interview_questions(id) ON DELETE CASCADE,
  status      VARCHAR(12) NOT NULL CHECK (status IN ('PRACTICING', 'CONFIDENT')),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_interview_progress UNIQUE (student_id, question_id)
);
