import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { GrantCapabilityCommand } from '../commands/GrantCapability';
import { CapabilityGrantedEvent } from '../events/IdentityEvents';

export class GrantCapabilityHandler implements CommandHandler<GrantCapabilityCommand> {
  async handle(context: ExecutionContext<GrantCapabilityCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `identity-${payload.identityId}`;

    const stream = await context.eventStore.readStream(streamId);
    const nextVersion = stream.length > 0
      ? Math.max(...stream.map((e: any) => e.aggregateSequence)) + 1
      : 1;

    const event: CapabilityGrantedEvent = {
      eventId: context.causationId,
      eventType: 'identity.capability.granted',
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
