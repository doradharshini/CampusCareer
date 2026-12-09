-- An invited user proves they own the email by using a one-time token.
-- We store only the SHA-256 hash of the token, never the token itself,
-- so a leaked database cannot be used to activate accounts.
ALTER TABLE users
  ADD COLUMN activation_token_hash VARCHAR(64),
  ADD COLUMN activation_expires_at TIMESTAMPTZ;

-- Lookup by token hash must be fast and unique. Partial index: only rows that have a token.
CREATE UNIQUE INDEX uq_users_activation_token_hash
  ON users (activation_token_hash)
  WHERE activation_token_hash IS NOT NULL;
