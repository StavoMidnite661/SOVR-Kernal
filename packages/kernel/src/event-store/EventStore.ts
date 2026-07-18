import { Pool } from 'pg';
import { EventEnvelope } from '@sovr/protocol';
import { verifyEventSignature } from '../crypto/signature';

export class EventStore {
  async saveSnapshot(aggregateId: string, aggregateType: string, version: number, state: any): Promise<void> {
    const query = `
      INSERT INTO snapshots (aggregate_id, aggregate_type, version, state)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (aggregate_id, version) DO NOTHING
    `;
    await this.pool.query(query, [aggregateId, aggregateType, version, JSON.stringify(state)]);
  }

  async getLatestSnapshot(aggregateId: string): Promise<{ version: number; state: any } | null> {
    const query = `
      SELECT version, state FROM snapshots
      WHERE aggregate_id = $1
      ORDER BY version DESC LIMIT 1
    `;
    const res = await this.pool.query(query, [aggregateId]);
    if (res.rows.length === 0) return null;
    return { version: res.rows[0].version, state: res.rows[0].state };
  }

  constructor(private readonly pool: Pool) {}

  async appendEvent(envelope: EventEnvelope): Promise<void> {
    await this.pool.query('BEGIN');
    try {
      // Optimistic Concurrency & Hash Verification
      if (envelope.aggregateSequence > 1) {
        const prevQuery = `
          SELECT payload_hash FROM kernel_events 
          WHERE aggregate_id = $1 AND aggregate_sequence = $2
          FOR UPDATE
        `;
        const prevRes = await this.pool.query(prevQuery, [envelope.aggregateId, envelope.aggregateSequence - 1]);
        if (prevRes.rows.length === 0) {
          throw new Error(`CONCURRENCY_ERROR: Missing prior event for sequence ${envelope.aggregateSequence - 1}`);
        }
        if (prevRes.rows[0].payload_hash !== envelope.previousHash) {
          throw new Error(`HASH_MISMATCH: Invalid previous hash`);
        }
      } else {
        if (envelope.previousHash !== 'GENESIS') {
          throw new Error(`HASH_MISMATCH: First event must have GENESIS previous_hash`);
        }
      }

      // Cryptographic signature verification (no-op when SOVR_SIGNING_SECRET is unset)
      if (!verifyEventSignature(envelope.payloadHash, envelope.signature)) {
        throw new Error(`SIGNATURE_MISMATCH: event signature invalid`);
      }

      const query = `
        INSERT INTO kernel_events (
          event_id, event_type, aggregate_id, aggregate_type, domain, partition_key,
          aggregate_sequence, causation_id, correlation_id,
          actor_id, actor_trust_tier, capability, scope, policy_decision,
          previous_hash, payload_hash, payload, created_at, signature
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10,
          $11, $12, $13, $14, $15,
          $16, $17, $18, $19
        )
      `;
      const values = [
        envelope.eventId, envelope.eventType, envelope.aggregateId, envelope.aggregateType,
        envelope.domain, envelope.partitionKey, envelope.aggregateSequence,
        envelope.causationId, envelope.correlationId, envelope.actorId, envelope.actorTrustTier,
        envelope.capability, envelope.scope, envelope.policyDecision, 
        envelope.previousHash, envelope.payloadHash,
        JSON.stringify(envelope.payload), envelope.createdAt, envelope.signature
      ];

      await this.pool.query(query, values);
      await this.pool.query('COMMIT');
    } catch (e: any) {
      await this.pool.query('ROLLBACK');
      if (e.code === '23505') { // Unique violation
        throw new Error(`CONCURRENCY_ERROR: Duplicate aggregate sequence ${envelope.aggregateSequence}`);
      }
      throw e;
    }
  }

  
  async readAllEvents(): Promise<EventEnvelope[]> {
    const query = `
      SELECT * FROM kernel_events
      ORDER BY global_sequence ASC
    `;
    const result = await this.pool.query(query);
    
    return result.rows.map(row => ({
      eventId: row.event_id,
      eventType: row.event_type,
      aggregateId: row.aggregate_id,
      aggregateType: row.aggregate_type,
      domain: row.domain,
      partitionKey: row.partition_key,
      globalSequence: row.global_sequence,
      aggregateSequence: row.aggregate_sequence,
      causationId: row.causation_id,
      correlationId: row.correlation_id,
      actorId: row.actor_id,
      actorTrustTier: row.actor_trust_tier,
      capability: row.capability,
      scope: row.scope,
      policyDecision: row.policy_decision,
      previousHash: row.previous_hash,
      payloadHash: row.payload_hash,
      payload: row.payload,
      createdAt: row.created_at,
      signature: row.signature
    }));
  }

  async readStream(aggregateId: string, fromSequence: number = 0): Promise<EventEnvelope[]> {
    const query = `
      SELECT * FROM kernel_events
      WHERE aggregate_id = $1 AND aggregate_sequence > $2
      ORDER BY aggregate_sequence ASC
    `;
    const result = await this.pool.query(query, [aggregateId, fromSequence]);
    
    return result.rows.map(row => ({
      eventId: row.event_id,
      eventType: row.event_type,
      aggregateId: row.aggregate_id,
      aggregateType: row.aggregate_type,
      domain: row.domain,
      partitionKey: row.partition_key,
      globalSequence: row.global_sequence,
      aggregateSequence: row.aggregate_sequence,
      causationId: row.causation_id,
      correlationId: row.correlation_id,
      actorId: row.actor_id,
      actorTrustTier: row.actor_trust_tier,
      capability: row.capability,
      scope: row.scope,
      policyDecision: row.policy_decision,
      previousHash: row.previous_hash,
      payloadHash: row.payload_hash,
      payload: row.payload,
      createdAt: row.created_at,
      signature: row.signature
    }));
  }
}
