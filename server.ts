import express from 'express';
import { Pool } from 'pg';
import { createHash } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
// NOTE: Imports use deep module paths (not the @sovr/* barrels). Under tsx/ESM
// the barrel re-exports can fail with "does not provide an export named 'X'"
// due to circular-dependency live-binding; esbuild (production build) is fine
// either way. Deep paths match the pattern used by tests/ and scripts/.
import { ValidatorPipeline } from '@sovr/kernel/src/validator/ValidatorPipeline';
import { EventStore } from '@sovr/kernel/src/event-store/EventStore';
import { CommandBus } from '@sovr/kernel/src/command-bus/CommandBus';
import { AuthService, AuthError } from '@sovr/kernel/src/auth/AuthService';
import { signEvent } from '@sovr/kernel/src/crypto/signature';
import { PolicyEngine } from '@sovr/policy/src/engine/PolicyEngine';
import { SystemLimitsRule } from '@sovr/policy/src/rules/SystemLimitsRule';
import { TrustTierRule } from '@sovr/policy/src/rules/TrustTierRule';
import { IdentityProvider } from '@sovr/identity/src/providers/IdentityProvider';
import { CreateIdentityHandler } from '@sovr/identity/src/domain/CreateIdentityHandler';
import { GrantCapabilityHandler } from '@sovr/identity/src/domain/GrantCapabilityHandler';
import { RevokeCapabilityHandler } from '@sovr/identity/src/domain/RevokeCapabilityHandler';
import { UpgradeTrustTierHandler } from '@sovr/identity/src/domain/UpgradeTrustTierHandler';
import { CreateAccountHandler as LedgerCreateAccountHandler } from '@sovr/ledger/src/domain/CreateAccountHandler';
import { PostJournalHandler } from '@sovr/ledger/src/domain/PostJournalHandler';
import { BalanceProjection } from '@sovr/ledger/src/projections/BalanceProjection';
import { CreateTreasuryAccountHandler } from '@sovr/treasury/src/domain/CreateTreasuryAccountHandler';
import { InitiateTransferHandler } from '@sovr/treasury/src/domain/InitiateTransferHandler';
import { ApproveTransferHandler } from '@sovr/treasury/src/domain/ApproveTransferHandler';
import { SettleTransferHandler } from '@sovr/treasury/src/domain/SettleTransferHandler';
import { CancelTransferHandler } from '@sovr/treasury/src/domain/CancelTransferHandler';
import { FundTreasuryAccountHandler } from '@sovr/treasury/src/domain/FundTreasuryAccountHandler';
import { TransferSettlementSaga } from '@sovr/treasury/src/sagas/TransferSettlementSaga';
import { TreasuryProjection } from '@sovr/treasury/src/projections/TreasuryProjection';
import { CreateVaultAccountHandler } from '@sovr/vault/src/domain/CreateVaultAccountHandler';
import { DepositAssetHandler } from '@sovr/vault/src/domain/DepositAssetHandler';
import { WithdrawAssetHandler } from '@sovr/vault/src/domain/WithdrawAssetHandler';
import { LockAssetHandler } from '@sovr/vault/src/domain/LockAssetHandler';
import { ReleaseAssetHandler } from '@sovr/vault/src/domain/ReleaseAssetHandler';
import { ApproveWithdrawalHandler } from '@sovr/vault/src/domain/ApproveWithdrawalHandler';
import { VaultProjection } from '@sovr/vault/src/projections/VaultProjection';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const DB_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/sovr';
const SIGNING_SECRET = process.env.SOVR_SIGNING_SECRET;

const pool = new Pool({ connectionString: DB_URL });
const auth = new AuthService(pool);

async function bootstrap() {
  console.log('Bootstrapping SOVR Kernel...');

  if (!SIGNING_SECRET) {
    console.warn(
      '[SECURITY] SOVR_SIGNING_SECRET is not set. Event signatures and auth tokens ' +
      'are disabled. Set SOVR_SIGNING_SECRET (and SOVR_ADMIN_ACTOR/SOVR_ADMIN_SECRET) ' +
      'before running in any non-local environment.'
    );
  }

  const eventStore = new EventStore(pool);

  // Setup Identity & Policy
  const identityProvider = new IdentityProvider(eventStore);
  const policyEngine = new PolicyEngine();
  policyEngine.registerRule(new SystemLimitsRule());
  policyEngine.registerRule(new TrustTierRule());

  const validator = new ValidatorPipeline(policyEngine, identityProvider);
  const commandBus = new CommandBus(validator, eventStore, pool);

  // Register Handlers
  // Ledger
  commandBus.registerHandler('ledger.account.create', new LedgerCreateAccountHandler());
  commandBus.registerHandler('ledger.journal.post', new PostJournalHandler());

  // Treasury
  commandBus.registerHandler('treasury.account.create', new CreateTreasuryAccountHandler());
  commandBus.registerHandler('treasury.account.fund', new FundTreasuryAccountHandler());
  commandBus.registerHandler('treasury.transfer.initiate', new InitiateTransferHandler());
  commandBus.registerHandler('treasury.transfer.approve', new ApproveTransferHandler());
  commandBus.registerHandler('treasury.transfer.settle', new SettleTransferHandler());
  commandBus.registerHandler('treasury.transfer.cancel', new CancelTransferHandler());

  // Vault
  commandBus.registerHandler('vault.account.create', new CreateVaultAccountHandler());
  commandBus.registerHandler('vault.asset.deposit', new DepositAssetHandler());
  commandBus.registerHandler('vault.asset.withdraw', new WithdrawAssetHandler());
  commandBus.registerHandler('vault.asset.lock', new LockAssetHandler());
  commandBus.registerHandler('vault.asset.release', new ReleaseAssetHandler());
  commandBus.registerHandler('vault.withdrawal.approve', new ApproveWithdrawalHandler());

  // Identity
  commandBus.registerHandler('identity.account.create', new CreateIdentityHandler());
  commandBus.registerHandler('identity.capability.grant', new GrantCapabilityHandler());
  commandBus.registerHandler('identity.capability.revoke', new RevokeCapabilityHandler());
  commandBus.registerHandler('identity.trust_tier.upgrade', new UpgradeTrustTierHandler());

  // Setup Projections
  const ledgerProjection = new BalanceProjection(pool);
  const treasuryProjection = new TreasuryProjection(pool);
  const vaultProjection = new VaultProjection(pool);

  // Catch up projections
  try {
    await vaultProjection.catchUp(eventStore);
    await treasuryProjection.catchUp(eventStore);
    await ledgerProjection.catchUp(eventStore);
  } catch (err) {
    console.warn('Could not catch up projections. Ensure schema is migrated:', err);
  }

  // Setup Sagas
  const transferSaga = new TransferSettlementSaga(commandBus, ledgerProjection, eventStore, treasuryProjection);

  // Bootstrap an admin identity (idempotent) when configured.
  try {
    await bootstrapAdmin(eventStore, auth);
  } catch (err: any) {
    console.warn('Admin bootstrap skipped (database unavailable?):', err?.message);
  }

  // ---- Auth endpoints ----

  // Exchange an identity secret for a signed token.
  app.post('/api/auth/token', async (req, res) => {
    try {
      const { actorId, secret } = req.body || {};
      if (!actorId || !secret) {
        return res.status(400).json({ error: 'actorId and secret are required' });
      }
      const token = await auth.issueToken(actorId, secret);
      res.json({ token });
    } catch (e: any) {
      res.status(401).json({ error: e.message || 'authentication failed' });
    }
  });

  // Admin-only: issue a new secret for another identity.
  app.post('/api/admin/issue-secret', async (req, res) => {
    try {
      const caller = auth.extractActorId(req.headers.authorization);
      const id = await identityProvider.getIdentity(caller);
      if (!id || !id.capabilities.includes('*')) {
        return res.status(403).json({ error: 'admin capability required' });
      }
      const { targetActorId } = req.body || {};
      if (!targetActorId) {
        return res.status(400).json({ error: 'targetActorId is required' });
      }
      const secret = auth.generateSecret();
      await auth.registerSecret(targetActorId, secret);
      res.json({ actorId: targetActorId, secret });
    } catch (e: any) {
      if (e instanceof AuthError) return res.status(401).json({ error: e.message });
      res.status(500).json({ error: e.message || 'internal error' });
    }
  });

  // ---- Command API (requires auth) ----
  app.post('/api/commands', async (req, res) => {
    try {
      // Bind the actor to the verified token; never trust a client-supplied actorId.
      const actorId = auth.extractActorId(req.headers.authorization);
      const command = { ...req.body, actorId };

      const result = await commandBus.execute(command);

      if (result.success) {
        // Project + run sagas inline. Domain is known from the command (no full-store scan).
        const domain = (command as any).domain;
        for (const ev of result.events) {
          const stream = await eventStore.readStream(ev.aggregateId);
          const stored = stream.find((e: any) => e.eventId === ev.eventId);
          if (!stored) continue;
          if (domain === 'vault') await vaultProjection.handleEvent(stored);
          else if (domain === 'ledger') await ledgerProjection.handleEvent(stored);
          else if (domain === 'treasury') {
            await treasuryProjection.handleEvent(stored);
            await transferSaga.handleEvent(stored);
          }
        }
        res.status(200).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (e: any) {
      if (e instanceof AuthError) {
        return res.status(401).json({ success: false, error: { code: 'AUTH', message: e.message } });
      }
      res.status(500).json({ success: false, error: { message: e.message } });
    }
  });

  // ---- Projection query APIs ----
  app.get('/api/ledger/balances/:accountId', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM ledger_balances WHERE account_id = $1', [req.params.accountId]);
    res.json(rows);
  });

  app.get('/api/vault/balances/:accountId', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM vault_balances WHERE account_id = $1', [req.params.accountId]);
    res.json(rows);
  });

  app.get('/api/treasury/balances/:accountId', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM treasury_balances WHERE account_id = $1', [req.params.accountId]);
    res.json(rows);
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', subsystem: 'SOVR_KERNEL', auth: SIGNING_SECRET ? 'enabled' : 'disabled' });
  });

  // ---- Operational read views (audit ledger + transfers) ----
  // These are read-only operational views. They intentionally mirror the
  // unauthenticated per-account balance endpoints; they expose no
  // write/command surface.

  // The cryptographic event ledger (hash chain), newest first.
  app.get('/api/events', async (req, res) => {
    try {
      const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '100'), 10) || 100, 1), 500);
      const domain = typeof req.query.domain === 'string' ? req.query.domain : null;
      const params = domain ? [limit, domain] : [limit];
      const where = domain ? 'WHERE domain = $2' : '';
      const { rows } = await pool.query(
        `SELECT * FROM kernel_events ${where} ORDER BY global_sequence DESC LIMIT $1`,
        params
      );
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ error: e.message || 'failed to read events' });
    }
  });

  // Recent transfer orders with their lifecycle status.
  app.get('/api/transfers', async (req, res) => {
    try {
      const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '100'), 10) || 100, 1), 500);
      const { rows } = await pool.query(
        'SELECT * FROM transfer_orders ORDER BY created_at DESC LIMIT $1',
        [limit]
      );
      res.json(rows);
    } catch (e: any) {
      res.status(500).json({ error: e.message || 'failed to read transfers' });
    }
  });

  // Vite development proxy / static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  app.listen(PORT, () => {
    console.log(`SOVR Kernel HTTP Interface bound to 0.0.0.0:${PORT}`);
  });
}

async function bootstrapAdmin(eventStore: EventStore, authSvc: AuthService) {
  const adminActor = process.env.SOVR_ADMIN_ACTOR;
  const adminSecret = process.env.SOVR_ADMIN_SECRET;
  if (!adminActor || !adminSecret) {
    console.warn(
      '[BOOTSTRAP] SOVR_ADMIN_ACTOR / SOVR_ADMIN_SECRET not set. ' +
      'No admin identity was created. Create one via migrations or set these env vars.'
    );
    return;
  }

  const streamId = `identity-${adminActor}`;
  const existing = await eventStore.readStream(streamId);
  if (existing.length > 0) {
    // Already bootstrapped; ensure a secret exists.
    try {
      await authSvc.registerSecret(adminActor, adminSecret);
      const token = await authSvc.issueToken(adminActor, adminSecret);
      console.log(`[BOOTSTRAP] Admin '${adminActor}' already exists. Token: ${token}`);
    } catch {
      /* secret may already be registered */
    }
    return;
  }

  const events = [
    { eventType: 'identity.created', payload: { identityId: adminActor, alias: adminActor } },
    { eventType: 'identity.trust_tier.upgraded', payload: { identityId: adminActor, newTier: 3, reason: 'bootstrap' } },
    { eventType: 'identity.capability.granted', payload: { identityId: adminActor, capability: '*' } }
  ];

  let prevHash = 'GENESIS';
  for (let i = 0; i < events.length; i++) {
    const payloadHash = createHash('sha256').update(prevHash + JSON.stringify(events[i].payload)).digest('hex');
    const signature = signEvent(payloadHash);
    await eventStore.appendEvent({
      eventId: uuidv4(),
      eventType: events[i].eventType,
      aggregateId: streamId,
      aggregateType: 'identity',
      domain: 'identity',
      partitionKey: streamId,
      globalSequence: 0,
      aggregateSequence: i + 1,
      causationId: 'bootstrap',
      correlationId: 'bootstrap',
      actorId: 'system',
      actorTrustTier: 3,
      capability: events[i].eventType,
      scope: '*',
      policyDecision: 'pd-bootstrap',
      previousHash: prevHash,
      payloadHash,
      payload: events[i].payload,
      createdAt: new Date(),
      signature
    });
    prevHash = payloadHash;
  }

  await authSvc.registerSecret(adminActor, adminSecret);
  const token = await authSvc.issueToken(adminActor, adminSecret);
  console.log(`[BOOTSTRAP] Admin '${adminActor}' created. Token: ${token}`);
}

bootstrap().catch(console.error);
