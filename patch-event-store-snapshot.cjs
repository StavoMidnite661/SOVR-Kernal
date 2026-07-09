const fs = require('fs');
let code = fs.readFileSync('packages/kernel/src/event-store/EventStore.ts', 'utf-8');

code = code.replace(/export class EventStore \{/, `export class EventStore {
  async saveSnapshot(aggregateId: string, aggregateType: string, version: number, state: any): Promise<void> {
    const query = \`
      INSERT INTO snapshots (aggregate_id, aggregate_type, version, state)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (aggregate_id, version) DO NOTHING
    \`;
    await this.pool.query(query, [aggregateId, aggregateType, version, JSON.stringify(state)]);
  }

  async getLatestSnapshot(aggregateId: string): Promise<{ version: number; state: any } | null> {
    const query = \`
      SELECT version, state FROM snapshots
      WHERE aggregate_id = $1
      ORDER BY version DESC LIMIT 1
    \`;
    const res = await this.pool.query(query, [aggregateId]);
    if (res.rows.length === 0) return null;
    return { version: res.rows[0].version, state: res.rows[0].state };
  }
`);

code = code.replace(/async readStream\(aggregateId: string\): Promise<EventEnvelope\[\]> \{[\s\S]*?ORDER BY aggregate_sequence ASC[\s\S]*?\`;/, `async readStream(aggregateId: string, fromSequence: number = 0): Promise<EventEnvelope[]> {
    const query = \`
      SELECT * FROM kernel_events
      WHERE aggregate_id = $1 AND aggregate_sequence > $2
      ORDER BY aggregate_sequence ASC
    \`;`);
    
code = code.replace(/const result = await this.pool.query\(query, \[aggregateId\]\);/, `const result = await this.pool.query(query, [aggregateId, fromSequence]);`);

fs.writeFileSync('packages/kernel/src/event-store/EventStore.ts', code);
