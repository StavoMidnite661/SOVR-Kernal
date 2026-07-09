import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { LockAssetCommand } from '../commands/LockAsset';
import { VaultAssetLockedEvent } from '../events/VaultEvents';
import { VaultAccount } from './VaultAccount';

export class LockAssetHandler implements CommandHandler<LockAssetCommand> {
  async handle(context: ExecutionContext<LockAssetCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `vault-${payload.accountId}`;
    const stream = await context.eventStore.readStream(streamId);
    
    if (stream.length === 0) {
      throw new Error(`Vault account ${payload.accountId} does not exist`);
    }

    if (payload.amount <= 0) {
      throw new Error('Lock amount must be positive');
    }

    const account = new VaultAccount(stream as any);
    if (account.locked[payload.lockId]) {
      throw new Error(`Lock ${payload.lockId} already exists`);
    }

    const available = account.getAvailableBalance(payload.asset);
    if (available < payload.amount) {
      throw new Error('Insufficient available balance to lock');
    }

    return [{
      eventId: context.causationId,
      eventType: 'vault.asset.locked',
      aggregateId: streamId,
      aggregateType: 'vault_account',
      version: account.version + 1,
      payload: {
        lockId: payload.lockId,
        accountId: payload.accountId,
        asset: payload.asset,
        amount: payload.amount,
        reason: payload.reason
      },
      metadata: {}
    } as VaultAssetLockedEvent];
  }
}
