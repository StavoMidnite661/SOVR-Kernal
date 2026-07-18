import { EventEnvelope, CommandBus } from '@sovr/kernel';
import { PostJournalCommand, BalanceProjection } from '@sovr/ledger';
import { SettleTransferCommand } from '../commands/SettleTransfer';
import { CancelTransferCommand } from '../commands/CancelTransfer';
import { TreasuryProjection } from '../projections/TreasuryProjection';
import { TransferApprovedEvent, TreasuryEvent } from '../events/TreasuryEvents';
import { Transfer } from '../domain/Transfer';

export class TransferSettlementSaga {
  constructor(
    private commandBus: CommandBus,
    private balanceProjection: BalanceProjection,
    private eventStore: any, // Any or EventStore
    private treasuryProjection?: TreasuryProjection
  ) {}

  async onEvent(envelope: EventEnvelope): Promise<void> {
    if (envelope.eventType === 'treasury.transfer.approved') {
      const payload = envelope.payload as TransferApprovedEvent['payload'];
      
      try {
        const stream = await this.eventStore.readStream(payload.transferId);
        const events = stream.map((e: any) => ({
          ...e,
          version: e.aggregateSequence,
          metadata: {}
        })) as unknown as TreasuryEvent[];

        const transfer = new Transfer(events);

        // Reserve Check / Liquidity Check (treasury liquid balances)
        const treasuryProj = this.treasuryProjection;
        const balance = treasuryProj
          ? await treasuryProj.getTreasuryBalance(transfer.sourceAccountId, transfer.currency)
          : await this.balanceProjection.getBalance(transfer.sourceAccountId, transfer.currency);
        if (balance < transfer.amount) {
          // Insufficient liquidity
          const cancelCmd: CancelTransferCommand = {
            id: `cmd-cancel-${payload.transferId}`,
            name: 'treasury.transfer.cancel',
            domain: 'treasury',
            actorId: 'system.saga',
            timestamp: new Date(),
            payload: {
              transferId: payload.transferId,
              reason: 'Insufficient liquidity'
            }
          };
          await this.commandBus.execute(cancelCmd);
          return;
        }

        // Ledger Posting
        const journalCmd: PostJournalCommand = {
          id: `cmd-journal-${payload.transferId}`,
          name: 'ledger.journal.post',
          domain: 'ledger',
          actorId: 'system.saga',
          timestamp: new Date(),
          payload: {
            journalId: `jnl-${payload.transferId}`,
            postings: [
              { accountId: transfer.sourceAccountId, amount: transfer.amount, direction: 'CREDIT' }, // Credit source
              { accountId: transfer.destinationAccountId, amount: transfer.amount, direction: 'DEBIT' } // Debit dest
            ],
            currency: transfer.currency
          }
        };

        const result = await this.commandBus.execute(journalCmd);
        
        if (!result.success) {
          const cancelCmd: CancelTransferCommand = {
            id: `cmd-cancel-fail-${payload.transferId}`,
            name: 'treasury.transfer.cancel',
            domain: 'treasury',
            actorId: 'system.saga',
            timestamp: new Date(),
            payload: {
              transferId: payload.transferId,
              reason: `Ledger posting failed: ${result.error?.message}`
            }
          };
          await this.commandBus.execute(cancelCmd);
          return;
        }

        // Settlement Event
        const settleCmd: SettleTransferCommand = {
          id: `cmd-settle-${payload.transferId}`,
          name: 'treasury.transfer.settle',
          domain: 'treasury',
          actorId: 'system.saga',
          timestamp: new Date(),
          payload: {
            transferId: payload.transferId,
            settlementType: 'INTERNAL_LEDGER'
          }
        };
        await this.commandBus.execute(settleCmd);

      } catch (err) {
        console.error('Saga error:', err);
      }
    }
  }

  async handleEvent(envelope: EventEnvelope): Promise<void> {
    await this.onEvent(envelope);
  }
}
