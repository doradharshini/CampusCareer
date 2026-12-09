-- Transactional outbox: events wait here until the relay has sent them to Kafka.
-- The event row is written in the SAME transaction as the change it describes
-- (lesson saved <=> event saved), so we never lose an event or send one for a change that rolled back.

CREATE TABLE outbox_events (
  id           BIGSERIAL PRIMARY KEY,           -- also the sending order
  event_id     UUID         NOT NULL UNIQUE,    -- consumers use it to skip duplicates
  event_type   VARCHAR(40)  NOT NULL,
  message_key  VARCHAR(64)  NOT NULL,           -- Kafka key: same key -> same partition -> kept in order
  payload      TEXT         NOT NULL,           -- the JSON that goes to Kafka
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ,                     -- NULL = not sent yet
  attempts     INT          NOT NULL DEFAULT 0,
  last_error   VARCHAR(500)
);

-- The relay only ever asks for unsent rows: a partial index stays tiny as sent rows pile up.
CREATE INDEX idx_outbox_unpublished ON outbox_events (id) WHERE published_at IS NULL;
