/**
 * SOVR Financial OS — real end-to-end demo.
 *
 * Runs the actual kernel components (no mocks of behavior) against a REAL
 * PostgreSQL database (DATABASE_URL, defaulting to the docker-compose service).
 * It creates ledger and treasury accounts, funds a treasury account, initiates
 * + approves a transfer (which triggers the settlement saga + ledger posting),
 * and prints the resulting balances and transfer status.
 */
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { EventStore } from '@sovr/kernel/src/event-store/EventStore';
import { CommandBus } from '@sovr/kernel/src/command-bus/CommandBus';
import { ValidatorPipeline } from '@sovr/kernel/src/validator/ValidatorPipeline';
import { PolicyEngine } from '@sovr/policy/src/engine/PolicyEngine';
import { IdentityProvider } from '@sovr/identity/src/providers/IdentityProvider';
import { CreateTreasuryAccountHandler } from '@sovr/treasury/src/domain/CreateTreasuryAccountHandler';
import { InitiateTransferHandler } from '@sovr/treasury/src/domain/InitiateTransferHandler';
import { ApproveTransferHandler } from '@sovr/treasury/src/domain/ApproveTransferHandler';
import { SettleTransferHandler } from '@sovr/treasury/src/domain/SettleTransferHandler';
import { CancelTransferHandler } from '@sovr/treasury/src/domain/CancelTransferHandler';
import { FundTreasuryAccountHandler } from '@sovr/treasury/src/domain/FundTreasuryAccountHandler';
import { TransferSettlementSaga } from '@sovr/treasury/src/sagas/TransferSettlementSaga';
import { TreasuryProjection } from '@sovr/treasury/src/projections/TreasuryProjection';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { v4 as uuidv4 } from 'uuid';
import { getPool, runMigrations } from '../tests/helpers/db';

async function runDemoFlow() {
  console.log('--- SOVR FINANCIAL OS DEMO FLOW (real PostgreSQL execution) ---');

  const pool = getPool();
  await runMigrations(pool);


  const eventStore = new EventStore(pool);
  const identityProvider = new IdentityProvider(eventStore);
  const policyEngine = new PolicyEngine();
  const validator = new ValidatorPipeline(policyEngine, identityProvider);
  const commandBus = new CommandBus(validator, eventStore, pool);

  // Bootstrap an admin identity directly (mirrors server bootstrap). No signing
  // secret is configured for the in-memory demo, so signatures are empty.
  const adminStream = `identity-admin`;
  let prev = 'GENESIS';
  const idEvents = [
    { eventType: 'identity.created', payload: { identityId: 'admin', alias: 'admin' } },
    { eventType: 'identity.trust_tier.upgraded', payload: { identityId: 'admin', newTier: 3, reason: 'bootstrap' } },
    { eventType: 'identity.capability.granted', payload: { identityId: 'admin', capability: '*' } }
  ];
  for (let i = 0; i < idEvents.length; i++) {
    const payloadHash = createHash('sha256').update(prev + JSON.stringify(idEvents[i].payload)).digest('hex');
    await eventStore.appendEvent({
      eventId: uuidv4(),
      eventType: idEvents[i].eventType,
      aggregateId: adminStream,
      aggregateType: 'identity',
      domain: 'identity',
      partitionKey: adminStream,
      globalSequence: 0,
      aggregateSequence: i + 1,
      causationId: 'bootstrap',
      correlationId: 'bootstrap',
      actorId: 'system',
      actorTrustTier: 3,
      capability: idEvents[i].eventType,
      scope: '*',
      policyDecision: 'pd',
      previousHash: prev,
      payloadHash,
      payload: idEvents[i].payload,
      createdAt: new Date(),
      signature: ''
    });
    prev = payloadHash;
  }

  commandBus.registerHandler('ledger.account.create', new CreateAccountHandler());
  commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());
  commandBus.registerHandler('treasury.account.create', new CreateTreasuryAccountHandler());
  commandBus.registerHandler('treasury.account.fund', new FundTreasuryAccountHandler());
  commandBus.registerHandler('treasury.transfer.initiate', new InitiateTransferHandler());
  commandBus.registerHandler('treasury.transfer.approve', new ApproveTransferHandler());
  commandBus.registerHandler('treasury.transfer.settle', new SettleTransferHandler());
  commandBus.registerHandler('treasury.transfer.cancel', new CancelTransferHandler());

  const ledgerProjection = new BalanceProjection(pool);
  const treasuryProjection = new TreasuryProjection(pool);
  const saga = new TransferSettlementSaga(commandBus, ledgerProjection, eventStore, treasuryProjection);

  const actor = 'admin';
  const src = uuidv4();
  const dst = uuidv4();
  const transferId = uuidv4();

  const dispatch = async (cmd: any) => {
    const res = await commandBus.execute(cmd);
    if (!res.success) {
      console.error('  [COMMAND FAILED]', cmd.name, res.error);
      return res;
    }
    for (const ev of res.events) {
      const stream = await eventStore.readStream(ev.aggregateId);
      const stored = stream.find((e: any) => e.eventId === ev.eventId);
      if (stored) {
        const domain = cmd.domain;
        if (domain === 'ledger') await ledgerProjection.apply(stored);
        else if (domain === 'treasury') {
          await treasuryProjection.apply(stored);
          await saga.onEvent(stored);
        }
      }
    }
    return res;
  };

  console.log('[1] Creating ledger + treasury accounts...');
  await dispatch({ id: uuidv4(), name: 'ledger.account.create', domain: 'ledger', actorId: actor, timestamp: new Date(), payload: { accountId: src, accountType: 'ASSET', currency: 'USD' } });
  await dispatch({ id: uuidv4(), name: 'ledger.account.create', domain: 'ledger', actorId: actor, timestamp: new Date(), payload: { accountId: dst, accountType: 'ASSET', currency: 'USD' } });
  await dispatch({ id: uuidv4(), name: 'treasury.account.create', domain: 'treasury', actorId: actor, timestamp: new Date(), payload: { accountId: src, ownerId: actor, currency: 'USD' } });
  await dispatch({ id: uuidv4(), name: 'treasury.account.create', domain: 'treasury', actorId: actor, timestamp: new Date(), payload: { accountId: dst, ownerId: actor, currency: 'USD' } });

  console.log('[2] Funding source treasury account with $1,000,000 USD...');
  await dispatch({ id: uuidv4(), name: 'treasury.account.fund', domain: 'treasury', actorId: actor, timestamp: new Date(), payload: { accountId: src, amount: 1000000, currency: 'USD', reference: 'genesis' } });
  const funded = await treasuryProjection.getTreasuryBalance(src, 'USD');
  console.log(`  -> source treasury balance: ${funded}`);

  console.log('[3] Initiating transfer: src -> dst for $50,000 USD...');
  await dispatch({ id: uuidv4(), name: 'treasury.transfer.initiate', domain: 'treasury', actorId: actor, timestamp: new Date(), payload: { transferId, sourceAccountId: src, destinationAccountId: dst, amount: 50000, currency: 'USD' } });

  console.log('[4] Approving transfer (triggers saga: liquidity check + ledger posting + settlement)...');
  await dispatch({ id: uuidv4(), name: 'treasury.transfer.approve', domain: 'treasury', actorId: actor, timestamp: new Date(), payload: { transferId } });

  const stream = await eventStore.readStream(transferId);
  const last = stream[stream.length - 1];
  console.log(`[5] Final transfer status: ${last.eventType}`);

  const ledgerSrc = await pool.query('SELECT balance FROM account_balances WHERE account_id = $1 AND currency = $2', [src, 'USD']);
  const ledgerDst = await pool.query('SELECT balance FROM account_balances WHERE account_id = $1 AND currency = $2', [dst, 'USD']);
  console.log(`[6] Ledger balances -> src: ${ledgerSrc.rows[0]?.balance}, dst: ${ledgerDst.rows[0]?.balance}`);
  const treasSrc = await treasuryProjection.getTreasuryBalance(src, 'USD');
  const treasDst = await treasuryProjection.getTreasuryBalance(dst, 'USD');
  console.log(`[7] Treasury balances -> src: ${treasSrc}, dst: ${treasDst}`);

  console.log('--- FLOW COMPLETED ---');
}

runDemoFlow().catch((e) => {
  console.error(e);
  process.exit(1);
});
