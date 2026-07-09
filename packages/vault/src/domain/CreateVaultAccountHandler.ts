import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { CreateVaultAccountCommand } from '../commands/CreateVaultAccount';
import { VaultAccountCreatedEvent } from '../events/VaultEvents';

export class CreateVaultAccountHandler implements CommandHandler<CreateVaultAccountCommand> {
  async handle(context: ExecutionContext<CreateVaultAccountCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const streamId = `vault-${payload.accountId}`;
    const stream = await context.eventStore.readStream(streamId);
    
    if (stream.length > 0) {
      throw new Error(`Vault account ${payload.accountId} already exists`);
    }

    return [{
      eventId: context.causationId,
      eventType: 'vault.account.created',
      aggregateId: streamId,
      aggregateType: 'vault_account',
      version: 1,
      payload: {
        accountId: payload.accountId,
        ownerId: payload.ownerId
      },
      metadata: {}
    } as VaultAccountCreatedEvent];
  }
}
