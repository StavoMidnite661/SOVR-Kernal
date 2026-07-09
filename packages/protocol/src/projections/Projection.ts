import { EventEnvelope } from '../events/EventEnvelope';

export interface Projection {
  name: string;
  handleEvent(envelope: EventEnvelope): Promise<void>;
}
