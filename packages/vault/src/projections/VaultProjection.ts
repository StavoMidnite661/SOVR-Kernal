import { Projection, EventEnvelope, EventStore } from '@sovr/kernel';
import { Pool } from 'pg';
import { VaultEvent } from '../events/VaultEvents';

export class VaultProjection implements Projection {
  name = 'vault_projection';

  constructor(private pool: Pool) {}

  async handleEvent(envelope: EventEnvelope): Promise<void> {
    

    switch (envelope.eventType) {
      case 'vault.account.created':
        await this.pool.query(
          `INSERT INTO vault_accounts (id, owner_id, status) VALUES ($1, $2, $3)`,
          [envelope.payload.accountId, envelope.payload.ownerId, 'ACTIVE']
        );
        break;

      case 'vault.asset.deposited':
        await this.pool.query(
          `INSERT INTO vault_balances (account_id, asset, balance)
           VALUES ($1, $2, $3)
           ON CONFLICT (account_id, asset)
           DO UPDATE SET balance = vault_balances.balance + $3`,
          [envelope.payload.accountId, envelope.payload.asset, envelope.payload.amount]
        );
        break;

      case 'vault.asset.locked':
        await this.pool.query(
          `INSERT INTO vault_locked_assets (id, account_id, asset, amount, reason)
           VALUES ($1, $2, $3, $4, $5)`,
          [envelope.payload.lockId, envelope.payload.accountId, envelope.payload.asset, envelope.payload.amount, envelope.payload.reason]
        );
        break;

      case 'vault.asset.released':
        await this.pool.query(
          `DELETE FROM vault_locked_assets WHERE id = $1`,
          [envelope.payload.lockId]
        );
        break;

      case 'vault.withdrawal.requested':
        await this.pool.query(
          `INSERT INTO vault_withdrawal_requests (id, account_id, asset, amount, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [envelope.payload.withdrawalId, envelope.payload.accountId, envelope.payload.asset, envelope.payload.amount, 'REQUESTED', envelope.payload.createdBy]
        );
        break;

      case 'vault.withdrawal.approved':
        await this.pool.query(
          `UPDATE vault_withdrawal_requests SET status = 'APPROVED' WHERE id = $1`,
          [envelope.payload.withdrawalId]
        );
        break;

      case 'vault.withdrawal.completed':
        if (envelope.aggregateType === 'vault_account') {
          // Adjust balance
          await this.pool.query(
            `UPDATE vault_balances SET balance = balance - $1 WHERE account_id = $2 AND asset = $3`,
            [envelope.payload.amount, envelope.payload.accountId, envelope.payload.asset]
          );
        } else {
          // Update request status
          await this.pool.query(
            `UPDATE vault_withdrawal_requests SET status = 'COMPLETED' WHERE id = $1`,
            [envelope.payload.withdrawalId]
          );
        }
        break;
    }
  }

  async catchUp(eventStore: EventStore): Promise<void> {
    const events = await eventStore.readAllEvents();
    for (const env of events) {
      if (env.eventType.startsWith('vault.')) {
        await this.handleEvent(env);
      }
    }
  }
}
