import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { UpgradeTrustTierCommand } from '../commands/UpgradeTrustTier';
import { TrustTierUpgradedEvent } from '../events/IdentityEvents';

export class UpgradeTrustTierHandler implements CommandHandler<UpgradeTrustTierCommand> {
  async handle(context: ExecutionContext<UpgradeTrustTierCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `identity-${payload.identityId}`;

    const stream = await context.eventStore.readStream(streamId);
    const nextVersion = stream.length > 0
      ? Math.max(...stream.map((e: any) => e.aggregateSequence)) + 1
      : 1;

    const event: TrustTierUpgradedEvent = {
      eventId: context.causationId,
      eventType: 'identity.trust_tier.upgraded',
      aggregateId: streamId,
      aggregateType: 'identity',
      version: nextVersion,
      payload: { identityId: payload.identityId, newTier: payload.newTier, reason: payload.reason },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    return [event];
  }
}
