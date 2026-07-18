import { ExecutionContext, DomainEvent } from '@sovr/protocol';
import { CommandHandler } from '@sovr/kernel';
import { FundTreasuryAccountCommand } from '../commands/FundTreasuryAccount';
import { TreasuryAccountFundedEvent } from '../events/TreasuryEvents';

export class FundTreasuryAccountHandler implements CommandHandler<FundTreasuryAccountCommand> {
  async handle(context: ExecutionContext<FundTreasuryAccountCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;

    if (payload.amount <= 0) {
      throw new Error('Fund amount must be positive');
    }

    const stream = await context.eventStore.readStream(`treasury-${payload.accountId}`);
    if (stream.length === 0) {
      throw new Error(`Treasury account ${payload.accountId} does not exist`);
    }
    const nextVersion = Math.max(...stream.map((e: any) => e.aggregateSequence)) + 1;

    const event: TreasuryAccountFundedEvent = {
      eventId: context.causationId,
      eventType: 'treasury.account.funded',
      aggregateId: `treasury-${payload.accountId}`,
      aggregateType: 'treasury_account',
      version: nextVersion,
      payload: {
        accountId: payload.accountId,
        amount: payload.amount,
        currency: payload.currency,
        reference: payload.reference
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
