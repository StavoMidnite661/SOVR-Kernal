export interface Command<TPayload = any> {
  id: string;
  name: string;
  domain: string;
  actorId: string;
  payload: TPayload;
  timestamp: Date;
}

export interface CommandResult<T = unknown> {
  success: boolean;
  commandId: string;
  aggregateId?: string;
  events: import('../events/DomainEvent').DomainEvent[];
  result?: T;
  error?: {
    code: string;
    message: string;
  };
  executedAt: Date;
}
