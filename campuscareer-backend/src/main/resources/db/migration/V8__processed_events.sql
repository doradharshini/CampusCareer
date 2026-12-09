-- Kafka delivers "at least once": the same event can arrive twice (producer resent it, or we crashed
-- after creating notifications but before Kafka saved our position). We remember every event id we
-- handled; a second copy finds its id here and is skipped. This makes the consumer IDEMPOTENT.
CREATE TABLE processed_events (
  event_id     UUID        PRIMARY KEY,
  event_type   VARCHAR(40) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
