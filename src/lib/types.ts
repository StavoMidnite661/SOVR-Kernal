export interface HealthResponse {
  status: string;
  subsystem: string;
  auth: "enabled" | "disabled";
}

export interface CommandResponse {
  success: boolean;
  commandId?: string;
  aggregateId?: string;
  events?: DomainEvent[];
  error?: { code?: string; message?: string };
  executedAt?: string;
}

export interface DomainEvent {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  version: number;
  payload: any;
  metadata?: {
    actorId?: string;
    correlationId?: string;
    causationId?: string;
  };
  occurredAt?: string;
}

export interface EventEnvelope {
  event_id: string;
  event_type: string;
  aggregate_id: string;
  aggregate_type: string;
  domain: string;
  global_sequence: number;
  aggregate_sequence: number;
  actor_id: string;
  actor_trust_tier: number;
  capability: string;
  previous_hash: string;
  payload_hash: string;
  payload: any;
  created_at: string;
  signature: string;
}

export interface TransferRow {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  currency: string;
  status: string;
  created_by: string;
  created_at: string;
}

export interface BalanceRow {
  [key: string]: any;
}

export interface HistoryEntry {
  id: string;
  ts: string;
  name: string;
  domain: string;
  success: boolean;
  status?: number;
  error?: string;
  events: DomainEvent[];
  raw?: any;
}

export type ToastTone = "info" | "success" | "error";
