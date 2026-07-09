import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { CancelTransferCommand } from '../commands/CancelTransfer';
import { TransferCancelledEvent, TreasuryEvent } from '../events/TreasuryEvents';
import { Transfer } from './Transfer';

export class CancelTransferHandler implements CommandHandler<CancelTransferCommand> {
  async handle(context: ExecutionContext<CancelTransferCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;

    const stream = await context.eventStore.readStream(payload.transferId);
    if (stream.length === 0) {
      throw new Error(`Transfer ${payload.transferId} does not exist`);
    }

    const events = stream.map(e => ({
      ...e,
      version: e.aggregateSequence,
      metadata: {}
    })) as unknown as TreasuryEvent[];

    const transfer = new Transfer(events);

    if (transfer.status === 'SETTLED' || transfer.status === 'CANCELLED' || transfer.status === 'FAILED') {
      throw new Error(`Transfer ${payload.transferId} cannot be cancelled from status ${transfer.status}`);
    }

    const event: TransferCancelledEvent = {
      eventId: context.causationId,
      eventType: 'treasury.transfer.cancelled',
      aggregateId: payload.transferId,
      aggregateType: 'transfer',
      version: transfer.version + 1,
      payload: {
        transferId: payload.transferId,
        reason: payload.reason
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
