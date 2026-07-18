import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { SettleTransferCommand } from '../commands/SettleTransfer';
import { TransferSettledEvent, TreasuryEvent } from '../events/TreasuryEvents';
import { Transfer } from './Transfer';

export class SettleTransferHandler implements CommandHandler<SettleTransferCommand> {
  async handle(context: ExecutionContext<SettleTransferCommand>): Promise<DomainEvent[]> {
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

    // INV-T001: No settlement without approval
    if (transfer.status !== 'APPROVED') {
      throw new Error(`Transfer ${payload.transferId} must be APPROVED before settlement. Current status: ${transfer.status}`);
    }

    const event: TransferSettledEvent = {
      eventId: context.causationId,
      eventType: 'treasury.transfer.settled',
      aggregateId: payload.transferId,
      aggregateType: 'transfer',
      version: transfer.version + 1,
      payload: {
        transferId: payload.transferId,
        settlementType: payload.settlementType,
        sourceAccountId: transfer.sourceAccountId,
        destinationAccountId: transfer.destinationAccountId,
        amount: transfer.amount,
        currency: transfer.currency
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
