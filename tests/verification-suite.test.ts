/**
 * SOVR verification suite — REAL PostgreSQL integration test.
 *
 * This replaces the old self-test that fabricated "certification" / "audit"
 * documents from an in-memory mock. It now runs against a real PostgreSQL
 * instance (DATABASE_URL, defaulting to the docker-compose service) and checks
 * the genuine properties the system claims: deterministic replay, hash-chain
 * integrity, and concurrency safety. It does NOT assert production readiness or
 * produce any certification document.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createHash } from 'crypto';
import { EventStore, CommandBus, ValidatorPipeline } from '@sovr/kernel';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { CreateAccountCommand } from '@sovr/ledger/src/commands/CreateAccountCommand';
import { PostJournalCommand } from '@sovr/ledger/src/commands/PostJournalCommand';
import { v4 as uuidv4 } from 'uuid';
import { getPool, runMigrations, truncateAll, dbAvailable } from './helpers/db';
import fs from 'fs';
import path from 'path';

const pool = getPool();
const DB_AVAILABLE = await dbAvailable(pool).catch(() => false);

describe.skipIf(!DB_AVAILABLE)('SOVR verification suite (real PostgreSQL)', () => {
  let eventStore: EventStore;
  let commandBus: CommandBus;
  let ledgerProjection: BalanceProjection;

  beforeAll(async () => {
    await runMigrations(pool);
    eventStore = new EventStore(pool);
    // Stub validator (no identity provider) -> capabilities '*', like the
    // domain suites. This exercises the kernel's replay/hash-chain/concurrency
    // behavior without requiring a seeded identity.
    const validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, pool);
    ledgerProjection = new BalanceProjection(pool);
    commandBus.registerHandler('ledger.account.create', new CreateAccountHandler());
    commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());
  });

  beforeEach(async () => {
    await truncateAll(pool);
  });

  afterAll(async () => {
    await pool.end();
    const summaryPath = path.join(process.cwd(), 'reports', 'self-test-summary.json');
    fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
    fs.writeFileSync(summaryPath, JSON.stringify({
      note: 'Automated self-test against a REAL PostgreSQL instance. Not an independent audit or certification.',
      generatedAt: new Date().toISOString(),
      database: pool.options.connectionString || process.env.DATABASE_URL
    }, null, 2));
  });

  it('deterministic replay reconstructs identical balances after a wipe', async () => {
    const accountId = 'replay-' + uuidv4();
    await commandBus.execute({
      id: uuidv4(), name: 'ledger.account.create', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
      payload: { accountId, accountType: 'ASSET', currency: 'USD' }
    } as CreateAccountCommand);
    await commandBus.execute({
      id: uuidv4(), name: 'ledger.journal.post', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
      payload: {
        journalId: 'jnl-' + uuidv4(),
        postings: [
          { accountId, amount: 100, direction: 'DEBIT' },
          { accountId: 'ext', amount: 100, direction: 'CREDIT' }
        ],
        currency: 'USD'
      }
    } as PostJournalCommand);

    await ledgerProjection.catchUp(eventStore);
    const before = await ledgerProjection.getBalance(accountId, 'USD');

    // Wipe projection state and replay from the event store.
    await pool.query('UPDATE account_balances SET balance = 0 WHERE account_id = $1', [accountId]);
    await pool.query("DELETE FROM projection_checkpoints WHERE projection_name = 'account_balance_projection'");
    await ledgerProjection.catchUp(eventStore);
    const after = await ledgerProjection.getBalance(accountId, 'USD');

    expect(before).toBe(100);
    expect(after).toBe(before);
  });

  it('hash-chain integrity holds across all events', async () => {
    const accountId = 'chain-' + uuidv4();
    await commandBus.execute({
      id: uuidv4(), name: 'ledger.account.create', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
      payload: { accountId, accountType: 'ASSET', currency: 'USD' }
    } as CreateAccountCommand);
    for (let i = 0; i < 5; i++) {
      await commandBus.execute({
        id: uuidv4(), name: 'ledger.journal.post', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
        payload: {
          journalId: 'jnl-' + uuidv4(),
          postings: [
            { accountId, amount: 10, direction: 'DEBIT' },
            { accountId: 'ext', amount: 10, direction: 'CREDIT' }
          ],
          currency: 'USD'
        }
      } as PostJournalCommand);
    }

    const events = await eventStore.readAllEvents();
    const expectedPrev = new Map<string, string>();
    let valid = true;
    for (const env of events) {
      const expected = expectedPrev.get(env.aggregateId) || 'GENESIS';
      if (env.previousHash !== expected) valid = false;
      const calculated = createHash('sha256').update(env.previousHash + JSON.stringify(env.payload)).digest('hex');
      if (env.payloadHash !== calculated) valid = false;
      expectedPrev.set(env.aggregateId, env.payloadHash);
    }
    expect(valid).toBe(true);
  });

  it('concurrent commands on distinct aggregates all succeed with no duplicates', async () => {
    const commands = Array.from({ length: 100 }, () => ({
      id: uuidv4(),
      name: 'ledger.account.create' as const,
      domain: 'ledger' as const,
      actorId: 'admin',
      timestamp: new Date(),
      payload: { accountId: 'conc-' + uuidv4(), accountType: 'ASSET', currency: 'USD' }
    }));

    const results = await Promise.all(commands.map((c) => commandBus.execute(c)));
    const successes = results.filter((r) => r.success).length;
    expect(successes).toBe(100);

    const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM kernel_events WHERE event_type = $1', ['ledger.account.created']);
    expect(rows[0].c).toBe(100);
  });
});
