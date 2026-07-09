CREATE TABLE IF NOT EXISTS kernel_events (
  event_id UUID PRIMARY KEY,
  event_type VARCHAR(255) NOT NULL,
  aggregate_id UUID NOT NULL,
  aggregate_type VARCHAR(255) NOT NULL,
  domain VARCHAR(255) NOT NULL,
  partition_key VARCHAR(255) NOT NULL,
  global_sequence BIGSERIAL,
  aggregate_sequence BIGINT NOT NULL,
  causation_id UUID NOT NULL,
  correlation_id UUID NOT NULL,
  actor_id UUID NOT NULL,
  actor_trust_tier INT NOT NULL,
  capability VARCHAR(255) NOT NULL,
  scope VARCHAR(255) NOT NULL,
  policy_decision UUID NOT NULL,
  previous_hash VARCHAR(255) NOT NULL,
  payload_hash VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  signature VARCHAR(512) NOT NULL,

  UNIQUE(aggregate_id, aggregate_sequence)
);

CREATE INDEX IF NOT EXISTS idx_kernel_events_aggregate ON kernel_events (aggregate_id, aggregate_sequence);
CREATE INDEX IF NOT EXISTS idx_kernel_events_global_seq ON kernel_events (global_sequence);
