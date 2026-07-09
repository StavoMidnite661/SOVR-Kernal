import express from 'express';
import { Pool } from 'pg';
import { 
  ValidatorPipeline, 
  EventStore, 
  CommandBus 
} from '@sovr/kernel';
import { 
  PolicyEngine,
  SystemLimitsRule,
  TrustTierRule
} from '@sovr/policy';
import { IdentityProvider } from '@sovr/identity';
import { 
  LedgerCreateAccountHandler, 
  PostJournalHandler, 
  BalanceProjection 
} from '@sovr/ledger';
import { 
  CreateTreasuryAccountHandler, 
  InitiateTransferHandler, 
  ApproveTransferHandler, 
  SettleTransferHandler, 
  CancelTransferHandler,
  TransferSettlementSaga,
  TreasuryProjection
} from '@sovr/treasury';
import {
  CreateVaultAccountHandler,
  DepositAssetHandler,
  WithdrawAssetHandler,
  LockAssetHandler,
  ReleaseAssetHandler,
  ApproveWithdrawalHandler,
  VaultProjection
} from '@sovr/vault';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const DB_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/sovr';

const pool = new Pool({ connectionString: DB_URL });

async function bootstrap() {
  console.log('Bootstrapping SOVR Kernel...');
  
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
    console.warn("Could not catch up projections. Ensure schema is migrated:", err);
  }

  // Setup Sagas
  const transferSaga = new TransferSettlementSaga(commandBus, ledgerProjection, eventStore);

  // Expose Command API
  app.post('/api/commands', async (req, res) => {
    try {
      const command = req.body;
      const result = await commandBus.execute(command);
      
      if (result.success) {
        // Run projections & sagas inline for API, in prod use out-of-box event bus (Kafka/Redis)
        for (const ev of result.events) {
          const stored = (await eventStore.readAllEvents()).find(e => e.eventId === ev.eventId);
          if (stored) {
            if (stored.domain === 'vault') await vaultProjection.handleEvent(stored);
            if (stored.domain === 'ledger') await ledgerProjection.handleEvent(stored);
            if (stored.domain === 'treasury') {
               await treasuryProjection.handleEvent(stored);
               await transferSaga.handleEvent(stored);
            }
          }
        }
        res.status(200).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (e: any) {
      res.status(500).json({ success: false, error: { message: e.message } });
    }
  });
  
  // Expose Projections API
  app.get('/api/ledger/balances/:accountId', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM ledger_balances WHERE account_id = $1', [req.params.accountId]);
    res.json(rows);
  });
  
  app.get('/api/vault/balances/:accountId', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM vault_balances WHERE account_id = $1', [req.params.accountId]);
    res.json(rows);
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', subsystem: 'SOVR_KERNEL' });
  });

  // Vite development proxy / static serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  app.listen(PORT, () => {
    console.log(`SOVR Kernel HTTP Interface bound to 0.0.0.0:${PORT}`);
  });
}

bootstrap().catch(console.error);
