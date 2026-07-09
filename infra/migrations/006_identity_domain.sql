CREATE TABLE IF NOT EXISTS identity_accounts (
  id VARCHAR(255) PRIMARY KEY,
  alias VARCHAR(255) NOT NULL,
  trust_tier INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS identity_capabilities (
  identity_id VARCHAR(255) NOT NULL,
  capability VARCHAR(255) NOT NULL,
  granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (identity_id, capability)
);
