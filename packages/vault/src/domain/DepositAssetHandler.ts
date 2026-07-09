import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { DepositAssetCommand } from '../commands/DepositAsset';
import { VaultAssetDepositedEvent } from '../events/VaultEvents';
import { VaultAccount } from './VaultAccount';

export class DepositAssetHandler implements CommandHandler<DepositAssetCommand> {
  async handle(context: ExecutionContext<DepositAssetCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `vault-${payload.accountId}`;
    const stream = await context.eventStore.readStream(streamId);
    
    if (stream.length === 0) {
      throw new Error(`Vault account ${payload.accountId} does not exist`);
    }

    if (payload.amount <= 0) {
      throw new Error('Deposit amount must be positive');
    }

    const account = new VaultAccount(stream as any);

    return [{
      eventId: context.causationId,
      eventType: 'vault.asset.deposited',
      aggregateId: streamId,
      aggregateType: 'vault_account',
      version: account.version + 1,
      payload: {
        accountId: payload.accountId,
        asset: payload.asset,
        amount: payload.amount,
        reference: payload.reference
      },
      metadata: {}
    } as VaultAssetDepositedEvent];
  }
}
