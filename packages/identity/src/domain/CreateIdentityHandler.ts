import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { CreateIdentityCommand } from '../commands/CreateIdentity';
import { IdentityCreatedEvent } from '../events/IdentityEvents';

export class CreateIdentityHandler implements CommandHandler<CreateIdentityCommand> {
  async handle(context: ExecutionContext<CreateIdentityCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `identity-${payload.identityId}`;

    const stream = await context.eventStore.readStream(streamId);
    if (stream.length > 0) {
      throw new Error(`Identity ${payload.identityId} already exists`);
    }

    const event: IdentityCreatedEvent = {
      eventId: context.causationId,
      eventType: 'identity.created',
      aggregateId: streamId,
      aggregateType: 'identity',
      version: 1,
      payload: { identityId: payload.identityId, alias: payload.alias },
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
