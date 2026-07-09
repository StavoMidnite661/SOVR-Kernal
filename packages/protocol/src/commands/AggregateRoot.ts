import { DomainEvent } from '../events/DomainEvent';

export interface AggregateRoot {
  id: string;
  version: number;
  apply(event: DomainEvent): void;
  getUncommittedEvents(): DomainEvent[];
  markEventsCommitted(): void;
}
