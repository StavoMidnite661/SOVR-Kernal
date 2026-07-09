import { EventEnvelope } from '@sovr/protocol';
import { Pool } from 'pg';

export class BalanceProjection {
  private projectionName = 'account_balance_projection';

  constructor(private pool: Pool) {}

  async apply(envelope: EventEnvelope): Promise<void> {
    await this.pool.query('BEGIN');
    try {
      // Checkpoint idempotency: only apply if sequence is greater than last checkpoint
      const cpQuery = `SELECT last_event_sequence FROM projection_checkpoints WHERE projection_name = $1 AND partition_key = $2 FOR UPDATE`;
      const cpRes = await this.pool.query(cpQuery, [this.projectionName, envelope.aggregateId]);
      
      let lastSeq = 0;
      if (cpRes.rows.length > 0) {
        lastSeq = Number(cpRes.rows[0].last_event_sequence);
      }

      if (envelope.aggregateSequence <= lastSeq) {
        // Already processed, skip
        await this.pool.query('COMMIT');
        return;
      }

      if (envelope.eventType === 'ledger.journal.posted') {
        const payload = envelope.payload as any;

        for (const posting of payload.postings) {
          const change = posting.direction === 'DEBIT' ? posting.amount : -posting.amount;
          await this.updateBalance(posting.accountId, payload.currency, change);
        }
      }

      // Update checkpoint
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

  private async updateBalance(accountId: string, currency: string, amountChange: number) {
    const query = `
      INSERT INTO account_balances (account_id, currency, balance)
      VALUES ($1, $2, $3)
      ON CONFLICT (account_id, currency)
      DO UPDATE SET balance = account_balances.balance + $3
    `;
    await this.pool.query(query, [accountId, currency, amountChange]);
  }

  async getBalance(accountId: string, currency: string): Promise<number> {
    const result = await this.pool.query(
      'SELECT balance FROM account_balances WHERE account_id = $1 AND currency = $2',
      [accountId, currency]
    );
    if (result.rows.length === 0) return 0;
    return parseFloat(result.rows[0].balance);
  }

  async handleEvent(envelope: EventEnvelope): Promise<void> {
    await this.apply(envelope);
  }

  async catchUp(eventStore: any): Promise<void> {
    const events = await eventStore.readAllEvents();
    
    const balanceChanges = new Map<string, number>();
    const latestSequences = new Map<string, number>();

    for (const env of events) {
      if (env.eventType.startsWith('ledger.')) {
        const currentMax = latestSequences.get(env.aggregateId) || 0;
        if (env.aggregateSequence > currentMax) {
          latestSequences.set(env.aggregateId, env.aggregateSequence);
        }

        if (env.eventType === 'ledger.journal.posted') {
          const payload = env.payload as any;
          for (const posting of payload.postings) {
            const key = `${posting.accountId}:${payload.currency}`;
            const change = posting.direction === 'DEBIT' ? posting.amount : -posting.amount;
            balanceChanges.set(key, (balanceChanges.get(key) || 0) + change);
          }
        }
      }
    }

    if (balanceChanges.size > 0 || latestSequences.size > 0) {
      await this.pool.query('BEGIN');
      try {
        for (const [key, change] of balanceChanges.entries()) {
          const [accountId, currency] = key.split(':');
          await this.updateBalance(accountId, currency, change);
        }
        for (const [partitionKey, sequence] of latestSequences.entries()) {
          await this.pool.query(`
            INSERT INTO projection_checkpoints (projection_name, partition_key, last_event_sequence)
            VALUES ($1, $2, $3)
            ON CONFLICT (projection_name, partition_key) DO UPDATE SET last_event_sequence = $3, updated_at = CURRENT_TIMESTAMP
          `, [this.projectionName, partitionKey, sequence]);
        }
        await this.pool.query('COMMIT');
      } catch (err) {
        await this.pool.query('ROLLBACK');
        throw err;
      }
    }
  }
}
