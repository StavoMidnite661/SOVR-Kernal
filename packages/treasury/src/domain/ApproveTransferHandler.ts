import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { ApproveTransferCommand } from '../commands/ApproveTransfer';
import { TransferApprovedEvent, TreasuryEvent } from '../events/TreasuryEvents';
import { Transfer } from './Transfer';

export class ApproveTransferHandler implements CommandHandler<ApproveTransferCommand> {
  async handle(context: ExecutionContext<ApproveTransferCommand>): Promise<DomainEvent[]> {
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

    if (transfer.status !== 'INITIATED' && transfer.status !== 'POLICY_REVIEW') {
      throw new Error(`Transfer ${payload.transferId} cannot be approved from status ${transfer.status}`);
    }

    const event: TransferApprovedEvent = {
      eventId: context.causationId,
      eventType: 'treasury.transfer.approved',
      aggregateId: payload.transferId,
      aggregateType: 'transfer',
      version: transfer.version + 1,
      payload: {
        transferId: payload.transferId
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
