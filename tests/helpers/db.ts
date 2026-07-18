/**
 * Real PostgreSQL test helper.
 *
 * Replaces the previous pg-mem based test setup. Tests now connect to a real
 * PostgreSQL instance (default: the docker-compose service at
 * postgres://postgres:postgres@localhost:5432/sovr) and run the project's
 * actual migrations, so they exercise the real schema (UUID columns, FKs, etc.).
 *
 * Set DATABASE_URL to point at your database. The suite skips automatically when
 * no database is reachable.
 */
import { Pool } from 'pg';
import { types } from 'pg';
import fs from 'fs';
import path from 'path';

// Make numeric/int8 columns behave like numbers (pg-mem returned numbers;
// node-postgres returns strings). This keeps existing assertions stable.
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));

export function getPool(): Pool {
  const url = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/sovr';
  return new Pool({ connectionString: url });
}

export async function dbAvailable(pool: Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function runMigrations(pool: Pool): Promise<void> {
  const dir = path.join(process.cwd(), 'infra', 'migrations');
  for (const file of fs.readdirSync(dir).sort()) {
    await pool.query(fs.readFileSync(path.join(dir, file), 'utf-8'));
  }
}

const ALL_TABLES = [
  'kernel_events',
  'command_results',
  'projection_checkpoints',
  'account_balances',
  'treasury_accounts',
  'transfer_orders',
  'settlement_records',
  'reserve_positions',
  'treasury_balances',
  'vault_accounts',
  'vault_balances',
  'vault_locked_assets',
  'vault_withdrawal_requests',
  'identity_accounts',
  'identity_capabilities',
  'identity_secrets',
  'commands_log',
  'snapshots',
  'saga_state',
  'audit_logs',
  'policies',
  'projection_offsets'
];

export async function truncateAll(pool: Pool): Promise<void> {
  await pool.query(`TRUNCATE TABLE ${ALL_TABLES.join(', ')} CASCADE`);
}
