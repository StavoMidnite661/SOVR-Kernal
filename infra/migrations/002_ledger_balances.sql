CREATE TABLE IF NOT EXISTS account_balances (
  account_id VARCHAR(255) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  balance NUMERIC(24, 6) NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, currency)
);
