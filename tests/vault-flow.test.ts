import { describe, it, expect, beforeAll } from 'vitest';
import { newDb } from 'pg-mem';
import { EventStore, CommandBus, ValidatorPipeline, EventEnvelope } from '@sovr/kernel';
import { VaultProjection } from '../packages/vault/src/projections/VaultProjection';
import { CreateVaultAccountHandler } from '../packages/vault/src/domain/CreateVaultAccountHandler';
import { DepositAssetHandler } from '../packages/vault/src/domain/DepositAssetHandler';
import { WithdrawAssetHandler } from '../packages/vault/src/domain/WithdrawAssetHandler';
import { LockAssetHandler } from '../packages/vault/src/domain/LockAssetHandler';
import { ReleaseAssetHandler } from '../packages/vault/src/domain/ReleaseAssetHandler';
import { ApproveWithdrawalHandler } from '../packages/vault/src/domain/ApproveWithdrawalHandler';

describe('SOVR Vault Flow', () => {
  let pool: any;
  let eventStore: EventStore;
  let commandBus: CommandBus;
  let validator: ValidatorPipeline;
  let projection: VaultProjection;

  beforeAll(async () => {
    const db = newDb();
    
    // Create all tables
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

      CREATE TABLE IF NOT EXISTS vault_accounts (
        id VARCHAR(255) PRIMARY KEY,
        owner_id VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS vault_balances (
        account_id VARCHAR(255) NOT NULL,
        asset VARCHAR(255) NOT NULL,
        balance NUMERIC(24, 6) NOT NULL DEFAULT 0,
        PRIMARY KEY (account_id, asset)
      );

      CREATE TABLE IF NOT EXISTS vault_locked_assets (
        id VARCHAR(255) PRIMARY KEY,
        account_id VARCHAR(255) NOT NULL,
        asset VARCHAR(255) NOT NULL,
        amount NUMERIC(24, 6) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        locked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS vault_withdrawal_requests (
        id VARCHAR(255) PRIMARY KEY,
        account_id VARCHAR(255) NOT NULL,
        asset VARCHAR(255) NOT NULL,
        amount NUMERIC(24, 6) NOT NULL,
        status VARCHAR(50) NOT NULL,
        created_by VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const Pool = db.adapters.createPg().Pool;
    pool = new Pool();
    
    eventStore = new EventStore(pool);
    validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, pool);
    projection = new VaultProjection(pool);

    // Register handlers
    commandBus.registerHandler('vault.account.create', new CreateVaultAccountHandler());
    commandBus.registerHandler('vault.asset.deposit', new DepositAssetHandler());
    commandBus.registerHandler('vault.asset.withdraw', new WithdrawAssetHandler());
    commandBus.registerHandler('vault.asset.lock', new LockAssetHandler());
    commandBus.registerHandler('vault.asset.release', new ReleaseAssetHandler());
    commandBus.registerHandler('vault.withdrawal.approve', new ApproveWithdrawalHandler());
  });

  async function interceptCommandExecution(cmd: any) {
    const res = await commandBus.execute(cmd);
    if (res.success && res.events) {
      for (const ev of res.events) {
        const stream = await eventStore.readStream(ev.aggregateId);
        const savedEvent = stream.find(e => e.eventId === ev.eventId);
        if (savedEvent) {
          await projection.handleEvent(savedEvent);
        }
      }
    }
    return res;
  }

  const actorId = 'admin';

  it('1. Create Vault Account', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v1',
      name: 'vault.account.create',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { accountId: 'vault-1', ownerId: 'user-1' }
    });
    
    if (!res.success) console.error("Error in test:", res.error); expect(res.success).toBe(true);

    const dbRes = await pool.query(`SELECT * FROM vault_accounts WHERE id = 'vault-1'`);
    expect(dbRes.rows.length).toBe(1);
    expect(dbRes.rows[0].owner_id).toBe('user-1');
  });

  it('2. Deposit Asset', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v2',
      name: 'vault.asset.deposit',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { accountId: 'vault-1', asset: 'BTC', amount: 5, reference: 'tx-dep-1' }
    });

    if (!res.success) console.error("Error in test:", res.error); expect(res.success).toBe(true);

    const dbRes = await pool.query(`SELECT balance FROM vault_balances WHERE account_id = 'vault-1' AND asset = 'BTC'`);
    expect(dbRes.rows[0].balance).toBe(5);
  });

  it('3. Lock Asset directly', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v3',
      name: 'vault.asset.lock',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { lockId: 'lock-manual-1', accountId: 'vault-1', asset: 'BTC', amount: 1, reason: 'Security Hold' }
    });

    if (!res.success) console.error("Error in test:", res.error); expect(res.success).toBe(true);

    const dbRes = await pool.query(`SELECT amount FROM vault_locked_assets WHERE id = 'lock-manual-1'`);
    expect(dbRes.rows[0].amount).toBe(1);
  });

  it('4. Request Withdrawal (creates lock and request)', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v4',
      name: 'vault.asset.withdraw',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { withdrawalId: 'wd-1', accountId: 'vault-1', asset: 'BTC', amount: 2, destinationAddress: 'bc1q...' }
    });

    if (!res.success) console.error(res.error);
    if (!res.success) console.error("Error in test:", res.error); expect(res.success).toBe(true);

    const dbRes = await pool.query(`SELECT status FROM vault_withdrawal_requests WHERE id = 'wd-1'`);
    expect(dbRes.rows[0].status).toBe('REQUESTED');

    const lockRes = await pool.query(`SELECT amount FROM vault_locked_assets WHERE id = 'lock-wd-1'`);
    expect(lockRes.rows[0].amount).toBe(2);
  });

  it('5. Reject withdrawal due to locked insufficient funds', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v5',
      name: 'vault.asset.withdraw',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { withdrawalId: 'wd-2', accountId: 'vault-1', asset: 'BTC', amount: 3, destinationAddress: 'bc1q...' }
    });

    expect(res.success).toBe(false);
    expect(res.error?.message).toContain('Insufficient available balance');
  });

  it('6. Approve Withdrawal and complete cycle', async () => {
    const res = await interceptCommandExecution({
      id: 'cmd-v6',
      name: 'vault.withdrawal.approve',
      domain: 'vault',
      actorId,
      timestamp: new Date(),
      payload: { withdrawalId: 'wd-1' }
    });

    if (!res.success) console.error("Error in test:", res.error); expect(res.success).toBe(true);

    const lockRes = await pool.query(`SELECT * FROM vault_locked_assets WHERE id = 'lock-wd-1'`);
    expect(lockRes.rows.length).toBe(0);

    const reqRes = await pool.query(`SELECT status FROM vault_withdrawal_requests WHERE id = 'wd-1'`);
    expect(reqRes.rows[0].status).toBe('COMPLETED');

    const balRes = await pool.query(`SELECT balance FROM vault_balances WHERE account_id = 'vault-1' AND asset = 'BTC'`);
    expect(balRes.rows[0].balance).toBe(3);
  });

  it('7. Replay projections deterministically', async () => {
    await pool.query('DELETE FROM vault_accounts');
    await pool.query('DELETE FROM vault_balances');
    await pool.query('DELETE FROM vault_locked_assets');
    await pool.query('DELETE FROM vault_withdrawal_requests');

    await projection.catchUp(eventStore);

    const balRes = await pool.query(`SELECT balance FROM vault_balances WHERE account_id = 'vault-1' AND asset = 'BTC'`);
    expect(balRes.rows[0].balance).toBe(3);

    const reqRes = await pool.query(`SELECT status FROM vault_withdrawal_requests WHERE id = 'wd-1'`);
    expect(reqRes.rows[0].status).toBe('COMPLETED');
  });
});
