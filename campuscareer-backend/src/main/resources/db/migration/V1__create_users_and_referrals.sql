CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  role          VARCHAR(20)  NOT NULL
                CHECK (role IN ('STUDENT', 'ALUMNI', 'ADMIN')),
  status        VARCHAR(20)  NOT NULL DEFAULT 'INVITED'
                CHECK (status IN ('INVITED', 'ACTIVE', 'DISABLED')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE referral_requests (
  id         BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id),
  alumni_id  BIGINT NOT NULL REFERENCES users(id),
  message    TEXT,
  status     VARCHAR(20) NOT NULL DEFAULT 'REQUESTED'
             CHECK (status IN ('REQUESTED','ACCEPTED','REFERRED','DECLINED','EXPIRED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_referral_not_self CHECK (student_id <> alumni_id)
);

-- Alumnus inbox: "requests sent to me with status REQUESTED"
CREATE INDEX idx_referral_alumni_status
  ON referral_requests (alumni_id, status);

-- Student page: "requests I sent". Postgres does not index foreign keys by itself.
CREATE INDEX idx_referral_student_status
  ON referral_requests (student_id, status);
