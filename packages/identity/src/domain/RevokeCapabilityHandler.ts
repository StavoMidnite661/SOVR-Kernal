import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { RevokeCapabilityCommand } from '../commands/RevokeCapability';
import { CapabilityRevokedEvent } from '../events/IdentityEvents';

export class RevokeCapabilityHandler implements CommandHandler<RevokeCapabilityCommand> {
  async handle(context: ExecutionContext<RevokeCapabilityCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `identity-${payload.identityId}`;

    const stream = await context.eventStore.readStream(streamId);
    const nextVersion = stream.length > 0
      ? Math.max(...stream.map((e: any) => e.aggregateSequence)) + 1
      : 1;

    const event: CapabilityRevokedEvent = {
      eventId: context.causationId,
      eventType: 'identity.capability.revoked',
      aggregateId: streamId,
      aggregateType: 'identity',
      version: nextVersion,
      payload: { identityId: payload.identityId, capability: payload.capability },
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
