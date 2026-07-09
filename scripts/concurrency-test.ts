import { Pool } from 'pg';
import { EventStore, CommandBus, ValidatorPipeline } from '@sovr/kernel';
import { PolicyEngine } from '@sovr/policy';
import { IdentityProvider } from '@sovr/identity';
import { 
  CreateTreasuryAccountHandler, InitiateTransferHandler, 
  ApproveTransferHandler, SettleTransferHandler, TransferSettlementSaga 
} from '@sovr/treasury';
import { BalanceProjection, LedgerCreateAccountHandler } from '@sovr/ledger';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

async function run() {
  const pool = new Pool({ connectionString: 'postgres://postgres:postgres@localhost:5432/sovr' });
  
  // Setup DB
  const migrationsDir = path.join(__dirname, '../infra/migrations');
  const files = fs.readdirSync(migrationsDir).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await pool.query(sql);
  }

  const eventStore = new EventStore(pool);
  const identityProvider = new IdentityProvider(eventStore);
  const policyEngine = new PolicyEngine();
  const validator = new ValidatorPipeline(policyEngine, identityProvider);
  const commandBus = new CommandBus(validator, eventStore, pool);

  commandBus.registerHandler('ledger.account.create', new LedgerCreateAccountHandler());
  commandBus.registerHandler('treasury.account.create', new CreateTreasuryAccountHandler());
  commandBus.registerHandler('treasury.transfer.initiate', new InitiateTransferHandler());
  commandBus.registerHandler('treasury.transfer.approve', new ApproveTransferHandler());
  commandBus.registerHandler('treasury.transfer.settle', new SettleTransferHandler());

  const ledgerProjection = new BalanceProjection(pool);
  const transferSaga = new TransferSettlementSaga(commandBus, ledgerProjection, eventStore);

  console.log('Seeding initial accounts...');
  const accountA = uuidv4();
  const accountB = uuidv4();

  // Create accounts directly in db to bypass policy for test setup
  await pool.query(`INSERT INTO ledger_balances (account_id, balance, version) VALUES ($1, 100000000, 1)`, [accountA]);
  await pool.query(`INSERT INTO ledger_balances (account_id, balance, version) VALUES ($1, 0, 1)`, [accountB]);
  
  await pool.query(`INSERT INTO treasury_accounts (id, name, status, balance) VALUES ($1, 'A', 'ACTIVE', 100000000)`, [accountA]);
  await pool.query(`INSERT INTO treasury_accounts (id, name, status, balance) VALUES ($1, 'B', 'ACTIVE', 0)`, [accountB]);

  console.log('Starting concurrency test (1000 parallel transfers)...');
  const start = Date.now();
  
  const promises = [];
  for (let i = 0; i < 1000; i++) {
    const transferId = uuidv4();
    promises.push(
      commandBus.execute({
        id: uuidv4(),
        name: 'treasury.transfer.initiate',
        domain: 'treasury',
        actorId: 'admin',
        payload: {
          transferId,
          sourceAccountId: accountA,
          destinationAccountId: accountB,
          amount: 1,
          currency: 'USD'
        },
        timestamp: new Date()
      }).catch(e => e)
    );
  }
  
  const results = await Promise.all(promises);
  const elapsed = Date.now() - start;
  
  const successes = results.filter(r => r && r.success).length;
  const failures = results.filter(r => r && !r.success).length;
  
  console.log(`Test complete in ${elapsed}ms.`);
  console.log(`Successful initiates: ${successes}`);
  console.log(`Failed initiates: ${failures}`);
  
  process.exit(0);
}

run().catch(console.error);
