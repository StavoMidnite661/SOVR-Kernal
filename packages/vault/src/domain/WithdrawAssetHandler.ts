import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { WithdrawAssetCommand } from '../commands/WithdrawAsset';
import { VaultWithdrawalRequestedEvent, VaultAssetLockedEvent } from '../events/VaultEvents';
import { VaultAccount } from './VaultAccount';

export class WithdrawAssetHandler implements CommandHandler<WithdrawAssetCommand> {
  async handle(context: ExecutionContext<WithdrawAssetCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `vault-${payload.accountId}`;
    const stream = await context.eventStore.readStream(streamId);
    
    if (stream.length === 0) {
      throw new Error(`Vault account ${payload.accountId} does not exist`);
    }

    const account = new VaultAccount(stream as any);
    const available = account.getAvailableBalance(payload.asset);
    
    if (available < payload.amount) {
      throw new Error('Insufficient available balance for withdrawal');
    }

    const withdrawalStream = await context.eventStore.readStream(`vault-withdrawal-${payload.withdrawalId}`);
    if (withdrawalStream.length > 0) {
      throw new Error(`Withdrawal request ${payload.withdrawalId} already exists`);
    }

    // We must lock the assets and create the withdrawal request
    const lockEvent: VaultAssetLockedEvent = {
      eventId: `${context.causationId}-lock`,
      eventType: 'vault.asset.locked',
      aggregateId: streamId,
      aggregateType: 'vault_account',
      version: account.version + 1,
      payload: {
        lockId: `lock-${payload.withdrawalId}`,
        accountId: payload.accountId,
        asset: payload.asset,
        amount: payload.amount,
        reason: `Pending withdrawal ${payload.withdrawalId}`
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    const reqEvent: VaultWithdrawalRequestedEvent = {
      eventId: context.causationId,
      eventType: 'vault.withdrawal.requested',
      aggregateId: `vault-withdrawal-${payload.withdrawalId}`,
      aggregateType: 'vault_withdrawal',
      version: 1,
      payload: {
        withdrawalId: payload.withdrawalId,
        accountId: payload.accountId,
        asset: payload.asset,
        amount: payload.amount,
        destinationAddress: payload.destinationAddress,
        createdBy: context.identity.actorId
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    return [lockEvent, reqEvent];
  }
}
