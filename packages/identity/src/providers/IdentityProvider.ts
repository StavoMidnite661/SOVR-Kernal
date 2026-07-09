import { AuthorizationContext } from '@sovr/protocol';
import { EventStore } from '@sovr/kernel';
import { IdentityAggregate } from '../domain/IdentityAggregate';

export interface IIdentityProvider {
  getIdentity(actorId: string): Promise<AuthorizationContext | null>;
}

export class IdentityProvider implements IIdentityProvider {
  constructor(private eventStore: EventStore) {}

  async getIdentity(actorId: string): Promise<AuthorizationContext | null> {
    const streamId = `identity-${actorId}`;
    const stream = await this.eventStore.readStream(streamId);
    
    if (stream.length === 0) {
      return null;
    }
    
    const aggregate = new IdentityAggregate(stream);
    
    return {
      actorId: aggregate.id,
      trustTier: aggregate.trustTier,
      capabilities: Array.from(aggregate.capabilities)
    };
  }
}
