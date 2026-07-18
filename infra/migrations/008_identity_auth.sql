-- Identity authentication: API-key / secret storage for signed-token auth.
CREATE TABLE IF NOT EXISTS identity_secrets (
  identity_id VARCHAR(255) PRIMARY KEY,
  secret_hash VARCHAR(512) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_identity_secrets_id ON identity_secrets (identity_id);
