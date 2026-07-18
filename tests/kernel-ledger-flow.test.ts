import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { EventStore, CommandBus, ValidatorPipeline } from '@sovr/kernel';
import { CreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateAccountCommand } from '@sovr/ledger/src/commands/CreateAccountCommand';
import { PostJournalCommand } from '@sovr/ledger/src/commands/PostJournalCommand';
import { v4 as uuidv4 } from 'uuid';
import { getPool, runMigrations, truncateAll, dbAvailable } from './helpers/db';

const pool = getPool();
const DB_AVAILABLE = await dbAvailable(pool).catch(() => false);

describe.skipIf(!DB_AVAILABLE)('SOVR deterministic execution', () => {
  let eventStore: EventStore;
  let validator: ValidatorPipeline;
  let commandBus: CommandBus;
  let ledgerProjection: BalanceProjection;

  beforeAll(async () => {
    await runMigrations(pool);
    eventStore = new EventStore(pool);
    validator = new ValidatorPipeline();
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
  });

  it('creates account and produces valid ledger state', async () => {
    const accountId = 'acc-' + Date.now();
    const journalId = 'jnl-' + Date.now();

    const createCmd: CreateAccountCommand = {
      id: 'cmd-1',
      name: 'ledger.account.create',
      domain: 'ledger',
      actorId: 'admin',
      timestamp: new Date(),
      payload: {
        accountId: accountId,
        accountType: 'ASSET',
        currency: 'USD'
      }
    };

    const createResult = await commandBus.execute(createCmd);
    expect(createResult.success).toBe(true);

    const postCmd: PostJournalCommand = {
      id: 'cmd-2',
      name: 'ledger.journal.post',
      domain: 'ledger',
      actorId: 'admin',
      timestamp: new Date(),
      payload: {
        journalId: journalId,
        postings: [
          { accountId: accountId, amount: 100, direction: 'DEBIT' },
          { accountId: 'settlement-acc', amount: 100, direction: 'CREDIT' }
        ],
        currency: 'USD'
      }
    };

    const postResult = await commandBus.execute(postCmd);
    expect(postResult.success).toBe(true);

    const events = await eventStore.readStream(journalId);
    expect(events.length).toBeGreaterThan(0);

    for (const event of events) {
      await ledgerProjection.apply(event);
    }

    const balance = await ledgerProjection.getBalance(accountId, 'USD');
    expect(balance).toEqual(100);
  });

  it('rejects unbalanced journal entries', async () => {
    const unbalancedCmd: PostJournalCommand = {
      id: 'cmd-3',
      name: 'ledger.journal.post',
      domain: 'ledger',
      actorId: 'admin',
      timestamp: new Date(),
      payload: {
        journalId: 'jnl-unbalanced',
        postings: [
          { accountId: 'acc-a', amount: 100, direction: 'DEBIT' },
          { accountId: 'acc-b', amount: 50, direction: 'CREDIT' }
        ],
        currency: 'USD'
      }
    };

    const result = await commandBus.execute(unbalancedCmd);
    expect(result.success).toBe(false);
    expect(result.error?.message).toMatch(/UNBALANCED_JOURNAL/);
  });

  it('prevents event concurrency issues via version mismatch', async () => {
    const badEvent = {
      eventId: uuidv4(),
      eventType: 'ledger.account.created',
      aggregateId: 'acc-concurrent',
      aggregateType: 'account',
      domain: 'ledger',
      partitionKey: 'acc-concurrent',
      globalSequence: 0,
      aggregateSequence: 2, // 2 but no 1 exists
      causationId: 'cause',
      correlationId: 'corr',
      actorId: 'admin',
      actorTrustTier: 1,
      capability: 'create',
      scope: '*',
      policyDecision: 'allow',
      previousHash: 'wronghash',
      payloadHash: 'hash',
      payload: {},
      createdAt: new Date(),
      signature: 'sig'
    };

    await expect(eventStore.appendEvent(badEvent)).rejects.toThrow(/CONCURRENCY_ERROR/);
  });

  it('ensures idempotency of projections', async () => {
    const jId = 'jnl-idem-' + Date.now();
    const aId = 'acc-idem-' + Date.now();
    const cmd: PostJournalCommand = {
      id: 'cmd-4',
      name: 'ledger.journal.post',
      domain: 'ledger',
      actorId: 'admin',
      timestamp: new Date(),
      payload: {
        journalId: jId,
        postings: [
          { accountId: aId, amount: 200, direction: 'DEBIT' },
          { accountId: 'acc-b', amount: 200, direction: 'CREDIT' }
        ],
        currency: 'USD'
      }
    };

    await commandBus.execute(cmd);
    const events = await eventStore.readStream(jId);

    await ledgerProjection.apply(events[0]);
    await ledgerProjection.apply(events[0]); // Second time should be ignored due to checkpoint

    const balance = await ledgerProjection.getBalance(aId, 'USD');
    expect(balance).toEqual(200); // Not 400
  });
});
