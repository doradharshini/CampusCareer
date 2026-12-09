-- In-app messages such as "Ravi accepted your referral request".
CREATE TABLE notifications (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(40)  NOT NULL,
  message    VARCHAR(500) NOT NULL,
  link       VARCHAR(255),
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);

-- Who did what, for admins. Rows are only ever added, never changed.
CREATE TABLE audit_log (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(60) NOT NULL,
  target_type VARCHAR(40),
  target_id   BIGINT,
  details     VARCHAR(1000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_log_created ON audit_log (created_at DESC);

-- One row per call to the AI service: which feature, how long, did it work.
-- This is how we watch AI cost, speed and failures.
CREATE TABLE ai_call_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  feature    VARCHAR(40) NOT NULL,
  mode       VARCHAR(20),
  success    BOOLEAN     NOT NULL,
  latency_ms INT         NOT NULL,
  error      VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ai_call_log_created ON ai_call_log (created_at DESC);
