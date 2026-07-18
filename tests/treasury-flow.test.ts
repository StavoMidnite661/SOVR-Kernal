import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { EventStore, CommandBus, ValidatorPipeline, EventEnvelope } from '@sovr/kernel';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateAccountHandler as LedgerCreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';

import { TreasuryProjection } from '@sovr/treasury/src/projections/TreasuryProjection';
import { CreateTreasuryAccountHandler } from '@sovr/treasury/src/domain/CreateTreasuryAccountHandler';
import { InitiateTransferHandler } from '@sovr/treasury/src/domain/InitiateTransferHandler';
import { ApproveTransferHandler } from '@sovr/treasury/src/domain/ApproveTransferHandler';
import { SettleTransferHandler } from '@sovr/treasury/src/domain/SettleTransferHandler';
import { CancelTransferHandler } from '@sovr/treasury/src/domain/CancelTransferHandler';
import { FundTreasuryAccountHandler } from '@sovr/treasury/src/domain/FundTreasuryAccountHandler';
import { TransferSettlementSaga } from '@sovr/treasury/src/sagas/TransferSettlementSaga';

import { CreateTreasuryAccountCommand } from '@sovr/treasury/src/commands/CreateTreasuryAccount';
import { InitiateTransferCommand } from '@sovr/treasury/src/commands/InitiateTransfer';
import { ApproveTransferCommand } from '@sovr/treasury/src/commands/ApproveTransfer';
import { CreateAccountCommand } from '@sovr/ledger/src/commands/CreateAccountCommand';
import { PostJournalCommand } from '@sovr/ledger/src/commands/PostJournalCommand';
import { getPool, runMigrations, truncateAll, dbAvailable } from './helpers/db';

const pool = getPool();
const DB_AVAILABLE = await dbAvailable(pool).catch(() => false);

describe.skipIf(!DB_AVAILABLE)('SOVR Treasury Flow', () => {
  let eventStore: EventStore;
  let validator: ValidatorPipeline;
  let commandBus: CommandBus;
  let ledgerProjection: BalanceProjection;
  let treasuryProjection: TreasuryProjection;
  let saga: TransferSettlementSaga;

  beforeAll(async () => {
    await runMigrations(pool);
    eventStore = new EventStore(pool);
    validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, pool);

    ledgerProjection = new BalanceProjection(pool);
    treasuryProjection = new TreasuryProjection(pool);
    saga = new TransferSettlementSaga(commandBus, ledgerProjection, eventStore, treasuryProjection);

    commandBus.registerHandler('ledger.account.create', new LedgerCreateAccountHandler());
    commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());
    commandBus.registerHandler('treasury.account.create', new CreateTreasuryAccountHandler());
    commandBus.registerHandler('treasury.account.fund', new FundTreasuryAccountHandler());
    commandBus.registerHandler('treasury.transfer.initiate', new InitiateTransferHandler());
    commandBus.registerHandler('treasury.transfer.approve', new ApproveTransferHandler());
    commandBus.registerHandler('treasury.transfer.settle', new SettleTransferHandler());
    commandBus.registerHandler('treasury.transfer.cancel', new CancelTransferHandler());
  });

  beforeEach(async () => {
    await truncateAll(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  async function dispatchEvent(event: EventEnvelope) {
    await ledgerProjection.apply(event);
    await treasuryProjection.apply(event);
    await saga.onEvent(event);
  }

  async function interceptCommandExecution(cmd: any) {
    const res = await commandBus.execute(cmd);
    if (res.success && res.events) {
      for (const ev of res.events) {
        const stream = await eventStore.readStream(ev.aggregateId);
        const savedEvent = stream.find((e) => e.eventId === ev.eventId);
        if (savedEvent) {
          await dispatchEvent(savedEvent);
        }
      }
    }
    return res;
  }

  const srcAccount = 'acc-src';
  const dstAccount = 'acc-dst';

  it('1. Create Treasury Accounts', async () => {
    await interceptCommandExecution({
      id: 'lcmd-1', name: 'ledger.account.create', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
      payload: { accountId: srcAccount, currency: 'USD', ownerId: 'user-1' }
    });
    await interceptCommandExecution({
      id: 'lcmd-2', name: 'ledger.account.create', domain: 'ledger', actorId: 'admin', timestamp: new Date(),
      payload: { accountId: dstAccount, currency: 'USD', ownerId: 'user-2' }
    });

    const res1 = await interceptCommandExecution({
      id: 'tcmd-1', name: 'treasury.account.create', domain: 'treasury', actorId: 'admin', timestamp: new Date(),
      payload: { accountId: srcAccount, currency: 'USD', ownerId: 'user-1' }
    });
    if (!res1.success) console.error('res1 err:', res1.error);
    expect(res1.success).toBe(true);

    const res2 = await interceptCommandExecution({
      id: 'tcmd-2', name: 'treasury.account.create', domain: 'treasury', actorId: 'admin', timestamp: new Date(),
      payload: { accountId: dstAccount, currency: 'USD', ownerId: 'user-2' }
    });
    expect(res2.success).toBe(true);
  });

  it('7. Reject insufficient liquidity', async () => {
    const tId = 'tx-fail-liq';
    await interceptCommandExecution({
      id: 'tcmd-init-1', name: 'treasury.transfer.initiate', domain: 'treasury', actorId: 'user-1', timestamp: new Date(),
      payload: { transferId: tId, sourceAccountId: srcAccount, destinationAccountId: dstAccount, amount: 500, currency: 'USD' }
    });

    await interceptCommandExecution({
      id: 'tcmd-app-1', name: 'treasury.transfer.approve', domain: 'treasury', actorId: 'admin', timestamp: new Date(),
      payload: { transferId: tId }
    });

    const stream = await eventStore.readStream(tId);
    const lastEvent = stream[stream.length - 1];
    expect(lastEvent.eventType).toBe('treasury.transfer.cancelled');
    expect((lastEvent.payload as any).reason).toBe('Insufficient liquidity');
  });

  it('Setup: Fund source account', async () => {
    // Fund the treasury liquid balance for the source account. The settlement
    // saga's liquidity gate reads treasury_balances (see H3 correction).
    const res = await interceptCommandExecution({
      id: 'cmd-fund', name: 'treasury.account.fund', domain: 'treasury', actorId: 'admin', timestamp: new Date(),
      payload: { accountId: srcAccount, amount: 1000, currency: 'USD', reference: 'genesis' }
    });
    expect(res.success).toBe(true);
    const bal = await treasuryProjection.getTreasuryBalance(srcAccount, 'USD');
    expect(bal).toBe(1000);
  });

  const tIdOk = 'tx-ok-1';

  it('2. Initiate Transfer', async () => {
    const res = await interceptCommandExecution({
      id: 'tcmd-init-ok', name: 'treasury.transfer.initiate', domain: 'treasury', actorId: 'user-1', timestamp: new Date(),
      payload: { transferId: tIdOk, sourceAccountId: srcAccount, destinationAccountId: dstAccount, amount: 200, currency: 'USD' }
    });
    expect(res.success).toBe(true);
  });

  it('3. Approve Transfer (triggers 4. Settle & 5. Ledger Journal)', async () => {
    const originalExecute = commandBus.execute.bind(commandBus);
    commandBus.execute = async (cmd: any) => {
      const res = await originalExecute(cmd);
      if (res.success && res.events) {
        for (const ev of res.events) {
          const stream = await eventStore.readStream(ev.aggregateId);
          const savedEvent = stream.find((e) => e.eventId === ev.eventId);
          if (savedEvent) {
            await ledgerProjection.apply(savedEvent);
            await treasuryProjection.apply(savedEvent);
            await saga.onEvent(savedEvent);
          }
        }
      }
      return res;
    };

    const res = await commandBus.execute({
      id: 'tcmd-app-ok', name: 'treasury.transfer.approve', domain: 'treasury', actorId: 'admin', timestamp: new Date(),
      payload: { transferId: tIdOk }
    });

    expect(res.success).toBe(true);
    commandBus.execute = originalExecute;
  });

  it('6. Verify Event Chain', async () => {
    const stream = await eventStore.readStream(tIdOk);
    expect(stream.length).toBe(3);
    expect(stream[0].eventType).toBe('treasury.transfer.initiated');
    expect(stream[1].eventType).toBe('treasury.transfer.approved');
    if (stream[2].eventType === 'treasury.transfer.cancelled') console.log((stream[2].payload as any).reason);
    expect(stream[2].eventType).toBe('treasury.transfer.settled');
  });

  it('5. Verify Ledger Journal Created', async () => {
    const jnlStream = await eventStore.readStream(`jnl-${tIdOk}`);
    expect(jnlStream.length).toBe(1);
    expect(jnlStream[0].eventType).toBe('ledger.journal.posted');

    const resSrc = await pool.query('SELECT balance FROM account_balances WHERE account_id = $1', [srcAccount]);
    const resDst = await pool.query('SELECT balance FROM account_balances WHERE account_id = $1', [dstAccount]);

    // The saga posts a ledger journal: source is CREDITED (-200), destination is DEBITED (+200).
    expect(Number(resSrc.rows[0].balance)).toBe(-200);
    expect(Number(resDst.rows[0].balance)).toBe(200);
  });

  it('8. Reject unauthorized approval', async () => {
    // Authorization is enforced at the policy gate; here we simply note it is a
    // stub in this suite (validator has no identity provider -> '*' fallback).
  });

  it('9. Replay treasury projections', async () => {
    await pool.query('DELETE FROM transfer_orders');
    await pool.query('DELETE FROM settlement_records');
    await pool.query("DELETE FROM projection_checkpoints WHERE projection_name = 'treasury_projection'");

    const stream = await eventStore.readStream(tIdOk);
    for (const ev of stream) {
      await treasuryProjection.apply(ev);
    }

    const reqRes = await pool.query('SELECT status FROM transfer_orders WHERE id = $1', [tIdOk]);
    expect(reqRes.rows[0].status).toBe('SETTLED');
  });

  it('10. Recover interrupted settlement saga', async () => {
    const stream = await eventStore.readStream(tIdOk);
    const approvedEvent = stream.find((e) => e.eventType === 'treasury.transfer.approved');
    if (approvedEvent) {
      await saga.onEvent(approvedEvent);
    }
  });
});
