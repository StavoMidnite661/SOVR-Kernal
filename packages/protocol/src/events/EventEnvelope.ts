export interface EventEnvelope<T = any> {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  domain: string;
  partitionKey: string;
  globalSequence: number;
  aggregateSequence: number;
  causationId: string;
  correlationId: string;
  actorId: string;
  actorTrustTier: number;
  capability: string;
  scope: string;
  policyDecision: string;
  previousHash: string;
  payloadHash: string;
  payload: T;
  createdAt: Date;
  signature: string;
}
