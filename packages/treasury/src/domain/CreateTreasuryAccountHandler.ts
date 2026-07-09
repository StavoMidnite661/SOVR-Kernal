import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { CreateTreasuryAccountCommand } from '../commands/CreateTreasuryAccount';
import { TreasuryAccountCreatedEvent } from '../events/TreasuryEvents';
import { TreasuryAccount } from './TreasuryAccount';

export class CreateTreasuryAccountHandler implements CommandHandler<CreateTreasuryAccountCommand> {
  async handle(context: ExecutionContext<CreateTreasuryAccountCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    
    const stream = await context.eventStore.readStream(`treasury-${payload.accountId}`);
    if (stream.length > 0) {
      throw new Error(`Account ${`treasury-${payload.accountId}`} already exists`);
    }

    const event: TreasuryAccountCreatedEvent = {
      eventId: context.causationId, // Typically use a new ID generator, but causationId used as temp
      eventType: 'treasury.account.created',
      aggregateId: `treasury-${payload.accountId}`,
      aggregateType: 'treasury_account',
      version: 1,
      payload: {
        accountId: `treasury-${payload.accountId}`,
        ownerId: payload.ownerId,
        currency: payload.currency
      },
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
