-- Production schema for SOVR Financial OS RC1

CREATE TABLE IF NOT EXISTS commands_log (
  command_id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  domain VARCHAR(255) NOT NULL,
  actor_id VARCHAR(255),
  payload JSONB NOT NULL,
  status VARCHAR(50) NOT NULL,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS snapshots (
  aggregate_id VARCHAR(255) NOT NULL,
  aggregate_type VARCHAR(255) NOT NULL,
  version INT NOT NULL,
  state JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (aggregate_id, version)
);

CREATE TABLE IF NOT EXISTS saga_state (
  saga_id VARCHAR(255) PRIMARY KEY,
  saga_type VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  state JSONB NOT NULL,
  current_step INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
  audit_id VARCHAR(255) PRIMARY KEY,
  action VARCHAR(255) NOT NULL,
  actor_id VARCHAR(255) NOT NULL,
  target_id VARCHAR(255),
  details JSONB,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS policies (
  policy_id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  rules JSONB NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projection_offsets (
  projection_name VARCHAR(255) PRIMARY KEY,
  last_global_sequence BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ensure indexes for performance
CREATE INDEX IF NOT EXISTS idx_kernel_events_aggregate ON kernel_events(aggregate_id, aggregate_sequence);
CREATE INDEX IF NOT EXISTS idx_kernel_events_domain ON kernel_events(domain);
CREATE INDEX IF NOT EXISTS idx_saga_state_status ON saga_state(status);
CREATE INDEX IF NOT EXISTS idx_commands_log_actor ON commands_log(actor_id);
