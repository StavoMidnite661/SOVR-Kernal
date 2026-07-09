import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { newDb } from 'pg-mem';
import { EventStore, CommandBus, ValidatorPipeline } from '@sovr/kernel';
import { CreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateAccountCommand } from '@sovr/ledger/src/commands/CreateAccountCommand';
import { PostJournalCommand } from '@sovr/ledger/src/commands/PostJournalCommand';

describe('SOVR deterministic execution', () => {
  let pool: any;
  let eventStore: EventStore;
  let validator: ValidatorPipeline;
  let commandBus: CommandBus;
  let ledgerProjection: BalanceProjection;

  beforeAll(async () => {
    const db = newDb();
    
    // Create tables in pg-mem
    db.public.query(`
      CREATE TABLE IF NOT EXISTS kernel_events (
        event_id VARCHAR(255) PRIMARY KEY,
        event_type VARCHAR(255) NOT NULL,
        aggregate_id VARCHAR(255) NOT NULL,
        aggregate_type VARCHAR(255) NOT NULL,
        domain VARCHAR(255) NOT NULL,
        partition_key VARCHAR(255) NOT NULL,
        global_sequence SERIAL,
        aggregate_sequence BIGINT NOT NULL,
        causation_id VARCHAR(255) NOT NULL,
        correlation_id VARCHAR(255) NOT NULL,
        actor_id VARCHAR(255) NOT NULL,
        actor_trust_tier INT NOT NULL,
        capability VARCHAR(255) NOT NULL,
        scope VARCHAR(255) NOT NULL,
        policy_decision VARCHAR(255) NOT NULL,
        previous_hash VARCHAR(255) NOT NULL,
        payload_hash VARCHAR(255) NOT NULL,
        payload JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        signature VARCHAR(512) NOT NULL
      );
      
      CREATE TABLE IF NOT EXISTS command_results (
        command_id VARCHAR(255) PRIMARY KEY,
        actor_id VARCHAR(255) NOT NULL,
        correlation_id VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL,
        result_hash VARCHAR(255),
        execution_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        error_code VARCHAR(255),
        error_message TEXT
      );

      CREATE TABLE IF NOT EXISTS projection_checkpoints (
        projection_name VARCHAR(255) NOT NULL,
        partition_key VARCHAR(255) NOT NULL,
        last_event_sequence BIGINT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (projection_name, partition_key)
      );

      CREATE TABLE IF NOT EXISTS account_balances (
        account_id VARCHAR(255) NOT NULL,
        currency VARCHAR(10) NOT NULL,
        balance FLOAT NOT NULL DEFAULT 0,
        PRIMARY KEY (account_id, currency)
      );
    `);

    // Connect via pg module wrapper from pg-mem
    pool = db.adapters.createPg().Pool;

    const actualPool = new pool();

    eventStore = new EventStore(actualPool);
    validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, actualPool);
    ledgerProjection = new BalanceProjection(actualPool);

    commandBus.registerHandler('ledger.account.create', new CreateAccountHandler());
    commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());
  });

  afterAll(async () => {
    // pg-mem pool doesn't strictly need closing but we can try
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

    // Manually run projection for test purposes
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
    // Attempt to manually append an event with a wrong sequence / hash
    const badEvent = {
      eventId: 'evt-bad',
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
    
    // Apply event twice
    await ledgerProjection.apply(events[0]);
    await ledgerProjection.apply(events[0]); // Second time should be ignored due to checkpoint

    const balance = await ledgerProjection.getBalance(aId, 'USD');
    expect(balance).toEqual(200); // Not 400
  });
});
