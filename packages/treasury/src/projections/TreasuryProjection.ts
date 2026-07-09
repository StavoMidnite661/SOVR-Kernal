import { EventEnvelope } from '@sovr/kernel';
import { Pool } from 'pg';

export class TreasuryProjection {
  private projectionName = 'treasury_projection';

  constructor(private pool: Pool) {}

  async apply(envelope: EventEnvelope): Promise<void> {
    await this.pool.query('BEGIN');
    try {
      const cpQuery = `SELECT last_event_sequence FROM projection_checkpoints WHERE projection_name = $1 AND partition_key = $2 FOR UPDATE`;
      const cpRes = await this.pool.query(cpQuery, [this.projectionName, envelope.aggregateId]);
      
      let lastSeq = 0;
      if (cpRes.rows.length > 0) {
        lastSeq = Number(cpRes.rows[0].last_event_sequence);
      }

      if (envelope.aggregateSequence <= lastSeq) {
        await this.pool.query('COMMIT');
        return;
      }

      if (envelope.eventType === 'treasury.account.created') {
        const payload = envelope.payload as any;
        await this.pool.query(`
          INSERT INTO treasury_accounts (id, owner_id, currency, status)
          VALUES ($1, $2, $3, $4)
        `, [payload.accountId, payload.ownerId, payload.currency, 'ACTIVE']);
      }

      if (envelope.eventType === 'treasury.transfer.initiated') {
        const payload = envelope.payload as any;
        await this.pool.query(`
          INSERT INTO transfer_orders (id, from_account_id, to_account_id, amount, currency, status, created_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [payload.transferId, payload.sourceAccountId, payload.destinationAccountId, payload.amount, payload.currency, 'INITIATED', payload.createdBy]);
      }

      if (envelope.eventType === 'treasury.transfer.approved') {
        const payload = envelope.payload as any;
        await this.pool.query(`
          UPDATE transfer_orders SET status = 'APPROVED' WHERE id = $1
        `, [payload.transferId]);
      }

      if (envelope.eventType === 'treasury.transfer.settled') {
        const payload = envelope.payload as any;
        await this.pool.query(`
          UPDATE transfer_orders SET status = 'SETTLED' WHERE id = $1
        `, [payload.transferId]);
        await this.pool.query(`
          INSERT INTO settlement_records (id, transfer_id, settlement_type, status, settled_at)
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        `, [envelope.eventId, payload.transferId, payload.settlementType, 'COMPLETED']);
      }

      if (envelope.eventType === 'treasury.transfer.cancelled') {
        const payload = envelope.payload as any;
        await this.pool.query(`
          UPDATE transfer_orders SET status = 'CANCELLED' WHERE id = $1
        `, [payload.transferId]);
      }

      await this.pool.query(`
        INSERT INTO projection_checkpoints (projection_name, partition_key, last_event_sequence)
        VALUES ($1, $2, $3)
        ON CONFLICT (projection_name, partition_key) DO UPDATE SET last_event_sequence = $3, updated_at = CURRENT_TIMESTAMP
      `, [this.projectionName, envelope.aggregateId, envelope.aggregateSequence]);
      
      await this.pool.query('COMMIT');
    } catch (err) {
      await this.pool.query('ROLLBACK');
      throw err;
    }
  }

  async handleEvent(envelope: EventEnvelope): Promise<void> {
    await this.apply(envelope);
  }

  async catchUp(eventStore: any): Promise<void> {
    const events = await eventStore.readAllEvents();
    for (const env of events) {
      if (env.eventType.startsWith('treasury.')) {
        await this.apply(env);
      }
    }
  }
}
