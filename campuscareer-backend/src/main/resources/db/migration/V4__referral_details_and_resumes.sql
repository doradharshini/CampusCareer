-- Referral requests need the job they are about, the alumnus's reply, and a WITHDRAWN status.
ALTER TABLE referral_requests
  ADD COLUMN company       VARCHAR(120),
  ADD COLUMN job_title     VARCHAR(120),
  ADD COLUMN job_url       VARCHAR(500),
  ADD COLUMN response_note VARCHAR(1000);

ALTER TABLE referral_requests DROP CONSTRAINT referral_requests_status_check;
ALTER TABLE referral_requests ADD CONSTRAINT referral_requests_status_check
  CHECK (status IN ('REQUESTED','ACCEPTED','REFERRED','DECLINED','WITHDRAWN','EXPIRED'));

-- A student may have only ONE open request (REQUESTED or ACCEPTED) to the same alumnus.
-- A partial unique index: the rule only applies to rows matching the WHERE.
-- Even a double-click that sends two requests at once cannot break it.
CREATE UNIQUE INDEX uq_referral_open_pair
  ON referral_requests (student_id, alumni_id)
  WHERE status IN ('REQUESTED','ACCEPTED');

-- The file itself is stored on disk (later: Cloud Storage); the database keeps facts about it
-- and the parsed result as JSONB (JSON that Postgres can index and query).
CREATE TABLE resumes (
  id                BIGSERIAL PRIMARY KEY,
  user_id           BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename VARCHAR(255) NOT NULL,
  content_type      VARCHAR(100) NOT NULL,
  size_bytes        BIGINT       NOT NULL CHECK (size_bytes > 0),
  storage_key       VARCHAR(255) NOT NULL UNIQUE,
  status            VARCHAR(20)  NOT NULL CHECK (status IN ('UPLOADED','PARSED','FAILED')),
  parsed_json       JSONB,
  error_message     VARCHAR(500),
  uploaded_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  parsed_at         TIMESTAMPTZ
);
CREATE INDEX idx_resumes_user_uploaded ON resumes (user_id, uploaded_at DESC);
