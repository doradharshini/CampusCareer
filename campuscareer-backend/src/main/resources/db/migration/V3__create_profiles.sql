-- Every user (student, alumnus, admin) has one profile row. The user id is also the primary key:
-- one user, at most one profile.
CREATE TABLE user_profiles (
  user_id         BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name       VARCHAR(120) NOT NULL,
  headline        VARCHAR(200),
  bio             TEXT,
  department      VARCHAR(100),
  graduation_year INT CHECK (graduation_year BETWEEN 1950 AND 2100),
  linkedin_url    VARCHAR(255),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Skills live in their own table (one row per user per skill) instead of a comma string,
-- so "who knows Kafka?" is an indexed lookup, not a text scan.
CREATE TABLE profile_skills (
  user_id BIGINT      NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  skill   VARCHAR(60) NOT NULL,
  PRIMARY KEY (user_id, skill)
);
CREATE INDEX idx_profile_skills_skill ON profile_skills (lower(skill));

-- Only alumni have a job. Keeping these columns in a separate table means
-- student rows never carry empty company/job columns.
CREATE TABLE alumni_profiles (
  user_id           BIGINT PRIMARY KEY REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  company           VARCHAR(120),
  job_title         VARCHAR(120),
  location          VARCHAR(120),
  years_experience  INT CHECK (years_experience BETWEEN 0 AND 60),
  open_to_mentoring BOOLEAN NOT NULL DEFAULT TRUE,
  open_to_referrals BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_alumni_profiles_company ON alumni_profiles (lower(company));
