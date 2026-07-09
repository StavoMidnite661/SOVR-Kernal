import { CommandHandler, ExecutionContext, DomainEvent } from '@sovr/kernel';
import { ApproveWithdrawalCommand } from '../commands/ApproveWithdrawal';
import { VaultWithdrawalApprovedEvent, VaultWithdrawalCompletedEvent, VaultAssetReleasedEvent } from '../events/VaultEvents';
import { WithdrawalRequest, VaultAccount } from './VaultAccount';

export class ApproveWithdrawalHandler implements CommandHandler<ApproveWithdrawalCommand> {
  async handle(context: ExecutionContext<ApproveWithdrawalCommand>): Promise<DomainEvent[]> {
    const { payload } = context.command;
    const reqStreamId = `vault-withdrawal-${payload.withdrawalId}`;
    const reqStream = await context.eventStore.readStream(reqStreamId);
    
    if (reqStream.length === 0) {
      throw new Error(`Withdrawal request ${payload.withdrawalId} does not exist`);
    }

    const request = new WithdrawalRequest(reqStream as any);
    if (request.status !== 'REQUESTED') {
      throw new Error(`Withdrawal ${payload.withdrawalId} cannot be approved from status ${request.status}`);
    }

    // In a real system, checking permissions or roles would happen here via context.identity

    const approvedEvent: VaultWithdrawalApprovedEvent = {
      eventId: `${context.causationId}-app`,
      eventType: 'vault.withdrawal.approved',
      aggregateId: reqStreamId,
      aggregateType: 'vault_withdrawal',
      version: request.version + 1,
      payload: {
        withdrawalId: payload.withdrawalId,
        accountId: request.accountId,
        asset: request.asset,
        amount: request.amount
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    // Fast-forward to completed to simulate the out-bound transfer occurring successfully.
    // In reality this might be driven by a saga that listens to "approved", tells a connector to move funds,
    // and then the connector replies with "completed". For this scope, we'll execute it atomically.

    const completedEvent: VaultWithdrawalCompletedEvent = {
      eventId: `${context.causationId}-comp`,
      eventType: 'vault.withdrawal.completed',
      aggregateId: reqStreamId,
      aggregateType: 'vault_withdrawal',
      version: request.version + 2,
      payload: {
        withdrawalId: payload.withdrawalId,
        accountId: request.accountId,
        asset: request.asset,
        amount: request.amount
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    // We also need to release the lock and deduct the balance from the vault account.
    // Actually `vault.withdrawal.completed` on the account reduces the balance, we just need to emit it to the account aggregate too.
    // Or we emit `vault.asset.released` and `vault.withdrawal.completed` on the account stream.
    const accountStreamId = `vault-${request.accountId}`;
    const accStream = await context.eventStore.readStream(accountStreamId);
    const account = new VaultAccount(accStream as any);
    
    const releaseEvent: VaultAssetReleasedEvent = {
      eventId: `${context.causationId}-rel`,
      eventType: 'vault.asset.released',
      aggregateId: accountStreamId,
      aggregateType: 'vault_account',
      version: account.version + 1,
      payload: {
        lockId: `lock-${payload.withdrawalId}`,
        accountId: request.accountId,
        asset: request.asset,
        amount: request.amount
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    const accountCompletedEvent: VaultWithdrawalCompletedEvent = {
      eventId: `${context.causationId}-acc-comp`,
      eventType: 'vault.withdrawal.completed',
      aggregateId: accountStreamId,
      aggregateType: 'vault_account',
      version: account.version + 2,
      payload: {
        withdrawalId: payload.withdrawalId,
        accountId: request.accountId,
        asset: request.asset,
        amount: request.amount
      },
      metadata: {
        actorId: context.identity.actorId,
        correlationId: context.correlationId,
        causationId: context.causationId
      },
      occurredAt: new Date()
    };

    return [approvedEvent, completedEvent, releaseEvent, accountCompletedEvent];
  }
}
