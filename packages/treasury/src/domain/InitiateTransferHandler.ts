import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { InitiateTransferCommand } from '../commands/InitiateTransfer';
import { TransferInitiatedEvent } from '../events/TreasuryEvents';
import { Transfer } from './Transfer';

export class InitiateTransferHandler implements CommandHandler<InitiateTransferCommand> {
  async handle(context: ExecutionContext<InitiateTransferCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;

    if (payload.amount <= 0) {
      throw new Error('Transfer amount must be positive');
    }

    // Verify source and dest accounts exist
    const sourceStream = await context.eventStore.readStream(`treasury-${payload.sourceAccountId}`);
    if (sourceStream.length === 0) {
      throw new Error(`Source account ${payload.sourceAccountId} does not exist`);
    }
    
    const destStream = await context.eventStore.readStream(`treasury-${payload.destinationAccountId}`);
    if (destStream.length === 0) {
      throw new Error(`Destination account ${payload.destinationAccountId} does not exist`);
    }

    const stream = await context.eventStore.readStream(payload.transferId);
    if (stream.length > 0) {
      throw new Error(`Transfer ${payload.transferId} already exists`);
    }

    const event: TransferInitiatedEvent = {
      eventId: context.causationId,
      eventType: 'treasury.transfer.initiated',
      aggregateId: payload.transferId,
      aggregateType: 'transfer',
      version: 1,
      payload: {
        transferId: payload.transferId,
        sourceAccountId: payload.sourceAccountId,
        destinationAccountId: payload.destinationAccountId,
        amount: payload.amount,
        currency: payload.currency,
        createdBy: context.identity.actorId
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
