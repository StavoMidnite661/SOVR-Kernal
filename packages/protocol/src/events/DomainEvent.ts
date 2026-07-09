export interface DomainEvent<TPayload = any> {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  version: number;
  payload: TPayload;
  metadata: {
    actorId: string;
    correlationId: string;
    causationId: string;
  };
  occurredAt: Date;
}
