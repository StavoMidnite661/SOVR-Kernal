import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { CreateAccountCommand } from '../commands/CreateAccountCommand';
import { AccountCreatedEvent } from '../events/LedgerEvents';
import { v4 as uuidv4 } from 'uuid';

export class CreateAccountHandler implements CommandHandler<CreateAccountCommand> {
  async handle(context: ExecutionContext<CreateAccountCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    
    const event: AccountCreatedEvent = {
      eventId: uuidv4(),
      eventType: 'ledger.account.created',
      aggregateId: payload.accountId,
      aggregateType: 'account',
      version: 1,
      payload: {
        accountId: payload.accountId,
        accountType: payload.accountType,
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
