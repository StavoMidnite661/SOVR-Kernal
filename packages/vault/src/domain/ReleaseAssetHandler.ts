import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { ReleaseAssetCommand } from '../commands/ReleaseAsset';
import { VaultAssetReleasedEvent } from '../events/VaultEvents';
import { VaultAccount } from './VaultAccount';

export class ReleaseAssetHandler implements CommandHandler<ReleaseAssetCommand> {
  async handle(context: ExecutionContext<ReleaseAssetCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `vault-${payload.accountId}`;
    const stream = await context.eventStore.readStream(streamId);
    
    if (stream.length === 0) {
      throw new Error(`Vault account ${payload.accountId} does not exist`);
    }

    const account = new VaultAccount(stream as any);
    const lock = account.locked[payload.lockId];
    
    if (!lock) {
      throw new Error(`Lock ${payload.lockId} does not exist`);
    }

    return [{
      eventId: context.causationId,
      eventType: 'vault.asset.released',
      aggregateId: streamId,
      aggregateType: 'vault_account',
      version: account.version + 1,
      payload: {
        lockId: payload.lockId,
        accountId: payload.accountId,
        asset: lock.asset,
        amount: lock.amount
      },
      metadata: {}
    } as VaultAssetReleasedEvent];
  }
}
