import { IdentityEvent } from '../events/IdentityEvents';

export class IdentityAggregate {
  public id: string = '';
  public alias: string = '';
  public trustTier: number = 0;
  public capabilities: Set<string> = new Set();
  public version: number = 0;

  constructor(events: any[]) {
    for (const event of events) {
      this.apply(event);
    }
  }

  private apply(envelope: any) {
    const event = envelope.payload ? envelope.payload : envelope;
    const type = envelope.eventType || event.eventType;
    
    switch (type) {
      case 'identity.created':
        this.id = event.identityId;
        this.alias = event.alias;
        this.trustTier = 1; // Default
        break;
      case 'identity.trust_tier.upgraded':
        this.trustTier = event.newTier;
        break;
      case 'identity.capability.granted':
        this.capabilities.add(event.capability);
        break;
      case 'identity.capability.revoked':
        this.capabilities.delete(event.capability);
        break;
    }
    this.version = envelope.aggregateSequence || envelope.version || 0;
  }
}
