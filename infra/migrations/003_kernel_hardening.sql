CREATE TABLE IF NOT EXISTS command_results (
  command_id VARCHAR(255) PRIMARY KEY,
  actor_id VARCHAR(255) NOT NULL,
  correlation_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  result_hash VARCHAR(255),
  execution_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  error_code VARCHAR(255),
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS projection_checkpoints (
  projection_name VARCHAR(255) NOT NULL,
  partition_key VARCHAR(255) NOT NULL,
  last_event_sequence BIGINT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (projection_name, partition_key)
);
