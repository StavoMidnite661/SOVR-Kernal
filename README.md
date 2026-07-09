# SOVR Kernel

> **Event-sourced financial system for managing accounts, transfers, and asset custody through a command-driven CQRS architecture**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-8+-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Express](https://img.shields.io/badge/Express-4.21+-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Core Concepts](#core-concepts)
  - [Event Sourcing](#event-sourcing)
  - [CQRS Pattern](#cqrs-pattern)
  - [Command Bus](#command-bus)
  - [Policy & Identity](#policy--identity)
- [Domains](#domains)
  - [Ledger](#ledger)
  - [Treasury](#treasury)
  - [Vault](#vault)
- [API Reference](#api-reference)
  - [Command Execution](#command-execution)
  - [Query Projections](#query-projections)
  - [Health Check](#health-check)
- [Configuration](#configuration)
- [Development](#development)
- [Database](#database)
- [Testing](#testing)
- [Advanced Topics](#advanced-topics)
- [Contributing](#contributing)
- [Support](#support)

---

## Overview

**SOVR Kernel** is a financial transaction and asset management system built on **event sourcing** and **CQRS** (Command Query Responsibility Segregation) principles. It provides a robust, audit-safe foundation for managing:

- **Ledger Accounts** — Double-entry accounting with balance tracking
- **Treasury Transfers** — Multi-step transfer workflows with approval chains and settlement
- **Asset Vaults** — Secure asset custody with deposit, withdrawal, locking, and release operations

Each domain maintains its own **event stream** with cryptographic hash chaining for concurrency detection and immutability. Commands flow through a **policy engine** and **identity provider** to enforce authorization rules before execution. Events are persisted to PostgreSQL and projected into read models for fast querying.

### Why Event Sourcing?

- **Audit Trail**: Every state change is recorded as an immutable event
- **Temporal Queries**: Replay history to understand how state changed
- **Concurrency Safety**: Hash chain prevents lost updates via optimistic locking
- **Regulatory Compliance**: Complete history for financial audits
- **Scalability**: Decouple reads (projections) from writes (commands)

---

## Features

✅ **Event Sourcing** — Immutable, append-only event store with hash chain verification  
✅ **CQRS Architecture** — Separate command and query models for independent scaling  
✅ **Policy Engine** — Configurable rules (system limits, trust tiers) for authorization  
✅ **Identity Management** — Actor-based access control with trust tier resolution  
✅ **Multi-Domain** — Ledger, Treasury, and Vault systems orchestrated via a unified kernel  
✅ **Projections** — Real-time read models for balance and transfer queries  
✅ **Sagas** — Orchestrate multi-step workflows (e.g., transfer settlement)  
✅ **Hash Chain Integrity** — Detect concurrent modifications via SHA-256 chains  
✅ **Transaction Safety** — Transactional event persistence with rollback support  
✅ **TypeScript** — Fully typed for development safety  
✅ **Express HTTP API** — REST endpoints for commands and queries  
✅ **React Frontend** — Modern UI with Vite + Tailwind CSS (included)  

---

## Architecture

### System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     HTTP Client / React UI                  │
└────────────────────────┬────────────────────────────────────┘
                         │
                    POST /api/commands
                    GET /api/ledger/*
                    GET /api/vault/*
                         │
         ┌───────────────┴───────────────┐
         │     Express HTTP Server       │
         │        (server.ts)            │
         └───────────────┬───────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
        │         ┌──────▼──────┐         │
        │         │ CommandBus  │         │
        │         └──────┬──────┘         │
        │                │                │
        │    ┌───────────┼───────────┐    │
        │    │           │           │    │
        │    ▼           ▼           ▼    │
        │ Ledger    Treasury       Vault  │
        │ Handlers  Handlers      Handlers│
        │                                │
        └────────────────┬────────────────┘
                         │
            ┌────────────┴────────────┐
            │                         │
      ┌─────▼──────┐         ┌─────��──▼──────┐
      │ EventStore │         │  Projections  │
      │(PostgreSQL)│         │   (Postgres)  │
      └────────────┘         └───────────────┘
            │                        │
    (Append-only events)    (Denormalized reads)
     [Hash chain verified]    [BalanceProjection,
                              TreasuryProjection,
                              VaultProjection]
```

### Execution Flow

1. **HTTP Request** → POST `/api/commands` with a command object
2. **Validation Gate** → `ValidatorPipeline` checks:
   - Identity exists and is loaded
   - Actor has required capability
   - Scope is valid
   - Policy engine approves
3. **Command Handler** → Domain-specific handler processes the command
4. **Event Generation** → Handler produces domain events
5. **Event Persistence** → `EventStore` verifies hash chain and appends to DB
6. **Projection Update** → Projections consume events and update read models
7. **Saga Execution** → If applicable (e.g., `TransferSettlementSaga`), orchestrate multi-step flows
8. **HTTP Response** → Return result with events and status

---

## Quick Start

### Prerequisites

- **Node.js** 18+ (or latest LTS)
- **npm** or **yarn**
- **PostgreSQL** 12+ (local or remote)
- **Gemini API Key** (for AI-powered features)

### Installation

```bash
# Clone the repository
git clone https://github.com/StavoMidnite661/SOVR-Kernal.git
cd SOVR-Kernal

# Install dependencies
npm install

# Optional: Install TypeScript globally for CLI access
npm install -g typescript
```

### Environment Setup

Create a `.env.local` file in the root directory:

```env
# Database
DATABASE_URL=postgres://postgres:postgres@localhost:5432/sovr

# Gemini AI
GEMINI_API_KEY=your-gemini-api-key-here

# Server
PORT=3000
NODE_ENV=development
```

**⚠️ Never commit `.env.local` to version control.** Use `.env.example` as a template.

### Database Setup

Ensure PostgreSQL is running and create the `sovr` database:

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE sovr;

# Exit psql
\q
```

### Start Development Server

```bash
# Run with hot reload
npm run dev
```

The server will start on `http://localhost:3000` with:
- **HTTP API** at `http://localhost:3000/api`
- **React UI** proxied from Vite dev server
- **Live reload** enabled

### First Command Example

```bash
curl -X POST http://localhost:3000/api/commands \
  -H "Content-Type: application/json" \
  -d '{
    "id": "cmd-001",
    "name": "ledger.account.create",
    "domain": "ledger",
    "actorId": "actor-123",
    "payload": {
      "accountId": "acc-001",
      "accountName": "Main Account"
    }
  }'
```

---

## Project Structure

```
SOVR-Kernal/
├── packages/                    # Monorepo workspaces
│   ├── kernel/                  # Core infrastructure
│   │   ├── src/
│   │   │   ├── event-store/     # EventStore: append-only, hash-chained
│   │   │   ├── command-bus/     # CommandBus: routes commands to handlers
│   │   │   └── validator/       # ValidatorPipeline: auth gates
│   │   └── package.json
│   │
│   ├── protocol/                # Shared type definitions
│   │   ├── src/
│   │   │   ├── commands/        # Command, ExecutionContext, AggregateRoot
│   │   │   ├── events/          # EventEnvelope, DomainEvent
│   │   │   └── projections/     # Projection interface
│   │   └── package.json
│   │
│   ├── ledger/                  # Double-entry accounting
│   │   ├── src/
│   │   │   ├── commands/        # CreateAccountCommand, PostJournalCommand
│   │   │   ├── domain/          # CreateAccountHandler, PostJournalHandler
│   │   │   ├── events/          # Account/Journal domain events
│   │   │   └── projections/     # BalanceProjection
│   │   └── package.json
│   │
│   ├── treasury/                # Transfer management
│   │   ├── src/
│   │   │   ├── commands/        # Transfer lifecycle commands
│   │   │   ├── domain/          # Transfer handlers & Transfer aggregate
│   │   │   ├── events/          # TransferInitiated, TransferApproved, etc.
│   │   │   ├── projections/     # TreasuryProjection
│   │   │   └── sagas/           # TransferSettlementSaga
│   │   └── package.json
│   │
│   ├── vault/                   # Asset custody
│   │   ├── src/
│   │   │   ├── commands/        # Asset commands (Deposit, Withdraw, Lock, Release)
│   │   │   ├── domain/          # Vault handlers & VaultAccount aggregate
│   │   │   ├── events/          # Asset domain events
│   │   │   └── projections/     # VaultProjection
│   │   └── package.json
│   │
│   ��── policy/                  # Authorization rules
│   │   ├── src/
│   │   │   ├── engine/          # PolicyEngine: rule evaluator
│   │   │   └── rules/           # SystemLimitsRule, TrustTierRule
│   │   └── package.json
│   │
│   ├── identity/                # Actor identity resolution
│   │   ├── src/
│   │   │   ├── domain/          # IdentityAggregate
│   │   │   ├── providers/       # IdentityProvider: load actor info
│   │   │   └── events/          # Identity events
│   │   └── package.json
│   │
│   └── connectors/              # External integrations
│       ├── src/
│       └── package.json
│
├── server.ts                    # Main Express app & bootstrap
├── vite.config.ts               # Frontend build config
├── tsconfig.json                # Root TypeScript config
├── package.json                 # Root dependencies & scripts
├── package-lock.json
└── README.md                    # This file
```

### Key Directories

| Directory | Purpose |
|-----------|---------|
| `packages/kernel` | **Core runtime**: EventStore, CommandBus, ValidatorPipeline—everything else depends on this |
| `packages/protocol` | **Type contracts**: Shared interfaces (Command, DomainEvent, ExecutionContext) used across all domains |
| `packages/ledger` | **Double-entry accounting**: Account creation, journal posting, balance tracking |
| `packages/treasury` | **Transfer orchestration**: Multi-step workflows (initiate→approve→settle→cancel), sagas |
| `packages/vault` | **Asset custody**: Deposit, withdraw, lock, release operations on assets |
| `packages/policy` | **Authorization engine**: Pluggable rules for capabilities and limits |
| `packages/identity` | **Actor resolution**: Load identity and trust tier for a given actor ID |
| `packages/connectors` | **Integrations**: Placeholder for external system connectors |

---

## Core Concepts

### Event Sourcing

Instead of storing only the current state of an entity, SOVR stores **every state change as an event**. Events are immutable and append-only.

**Example: Account Balance**

Traditional approach:
```json
{ "accountId": "acc-001", "balance": 1000 }
```

Event Sourcing approach:
```json
[
  { "eventId": "ev-001", "type": "AccountCreated", "aggregateId": "acc-001", "payload": { "balance": 0 } },
  { "eventId": "ev-002", "type": "DepositMade", "aggregateId": "acc-001", "payload": { "amount": 500 } },
  { "eventId": "ev-003", "type": "WithdrawalMade", "aggregateId": "acc-001", "payload": { "amount": -200 } },
  { "eventId": "ev-004", "type": "TransferSent", "aggregateId": "acc-001", "payload": { "amount": -300 } }
]
```

Replay these events to reconstruct the current balance (0 → 500 → 300 → 0).

**Benefits:**
- Complete audit trail
- Temporal queries ("what was the balance on 2025-01-15?")
- Replay for debugging
- Time-travel debugging

### Hash Chain Integrity

Every event includes:
- **previousHash**: Hash of the prior event in the stream
- **payloadHash**: SHA-256(previousHash + currentPayload)

This creates a tamper-evident chain: if someone modifies an old event, all subsequent hashes break.

```
Ev1: payload_hash = SHA256("GENESIS" + payload1) = "abc123"
Ev2: payload_hash = SHA256("abc123" + payload2) = "def456"
Ev3: payload_hash = SHA256("def456" + payload3) = "ghi789"

If Ev2 is modified:
  new_hash ≠ "def456"
  → Ev3's previous_hash check fails
  → Corruption detected ✓
```

### CQRS Pattern

**Command Query Responsibility Segregation**: Write model (commands → events) is separate from read model (projections).

```
Commands (Write)
  ↓
EventStore (append-only)
  ↓
Projections (Read-only views)
```

- **Command side**: Validates, executes handlers, generates events
- **Query side**: Projections consume events and build denormalized views
- **Benefit**: Scale reads and writes independently; projections can be rebuilt

### Command Bus

The `CommandBus` is the central routing and execution engine.

```typescript
const commandBus = new CommandBus(validator, eventStore, pool);

// Register domain handlers
commandBus.registerHandler('ledger.account.create', new LedgerCreateAccountHandler());
commandBus.registerHandler('treasury.transfer.initiate', new InitiateTransferHandler());

// Execute a command
const result = await commandBus.execute({
  id: 'cmd-001',
  name: 'ledger.account.create',
  domain: 'ledger',
  actorId: 'actor-123',
  payload: { accountId: 'acc-001' }
});
```

**Flow:**
1. Validator pipeline checks authorization
2. Handler processes the command
3. Events are generated and persisted
4. Results returned with new events

### Policy & Identity

**ValidatorPipeline** enforces four gates:

1. **Identity Verification** — Actor exists and is resolved
2. **Capability Check** — Actor has permission for the command (e.g., `ledger.account.create`)
3. **Scope Validation** — Command is within the actor's scope (stubbed for extensibility)
4. **Policy Evaluation** — Custom rules (system limits, trust tiers) are satisfied

```typescript
// Example: SystemLimitsRule
// Block transfers over $100,000 for non-admin actors

const policyEngine = new PolicyEngine();
policyEngine.registerRule(new SystemLimitsRule());

const decision = await policyEngine.evaluate(command, identity);
if (decision.status === 'DENY') {
  throw new Error(decision.reason); // "Transfer exceeds daily limit"
}
```

---

## Domains

### Ledger

**Purpose**: Double-entry accounting with journal entries and balance tracking.

**Commands:**
- `ledger.account.create` — Create a new account
- `ledger.journal.post` — Post a journal entry (e.g., debit one account, credit another)

**Events:**
- `AccountCreated`
- `JournalPosted`

**Projection:** `BalanceProjection`
- Query endpoint: `GET /api/ledger/balances/:accountId`
- Returns: `{ accountId, balance, currency, lastUpdated }`

**Example:**
```bash
# Create account
curl -X POST http://localhost:3000/api/commands \
  -H "Content-Type: application/json" \
  -d '{
    "id": "cmd-001",
    "name": "ledger.account.create",
    "domain": "ledger",
    "actorId": "actor-123",
    "payload": { "accountId": "acc-001", "accountName": "Checking" }
  }'

# Query balance
curl http://localhost:3000/api/ledger/balances/acc-001
```

### Treasury

**Purpose**: Manage multi-step transfer workflows between accounts.

**Commands:**
- `treasury.account.create` — Create a treasury account
- `treasury.transfer.initiate` — Begin a transfer (requires approval before settlement)
- `treasury.transfer.approve` — Authorize a pending transfer
- `treasury.transfer.settle` — Complete and commit the transfer
- `treasury.transfer.cancel` — Abort a pending transfer

**Events:**
- `TreasuryAccountCreated`
- `TransferInitiated` → `TransferApproved` → `TransferSettled` (or `TransferCancelled`)

**Saga:** `TransferSettlementSaga`
- Orchestrates the multi-step flow
- Ensures atomicity: if settlement fails, compensation happens

**Projection:** `TreasuryProjection`
- Query endpoint: `GET /api/treasury/transfers/:transferId`
- Returns: transfer status, amounts, participants

**Example:**
```bash
# Initiate transfer
curl -X POST http://localhost:3000/api/commands \
  -d '{
    "id": "cmd-002",
    "name": "treasury.transfer.initiate",
    "domain": "treasury",
    "actorId": "actor-123",
    "payload": {
      "transferId": "xfr-001",
      "fromAccount": "acc-001",
      "toAccount": "acc-002",
      "amount": 5000,
      "currency": "USD"
    }
  }'

# Approve transfer
curl -X POST http://localhost:3000/api/commands \
  -d '{
    "id": "cmd-003",
    "name": "treasury.transfer.approve",
    "domain": "treasury",
    "actorId": "approver-456",
    "payload": { "transferId": "xfr-001" }
  }'

# Settle transfer
curl -X POST http://localhost:3000/api/commands \
  -d '{
    "id": "cmd-004",
    "name": "treasury.transfer.settle",
    "domain": "treasury",
    "actorId": "actor-123",
    "payload": { "transferId": "xfr-001" }
  }'
```

### Vault

**Purpose**: Secure asset custody with deposit, withdrawal, locking, and release operations.

**Commands:**
- `vault.account.create` — Create a vault account for asset storage
- `vault.asset.deposit` — Add assets to the vault
- `vault.asset.withdraw` — Remove assets (may require approval)
- `vault.asset.lock` — Freeze assets temporarily
- `vault.asset.release` — Unfreeze locked assets
- `vault.withdrawal.approve` — Approve pending withdrawal

**Events:**
- `VaultAccountCreated`
- `AssetDeposited`
- `AssetLocked`
- `AssetReleased`
- `AssetWithdrawn` (after approval)

**Projection:** `VaultProjection`
- Query endpoint: `GET /api/vault/balances/:accountId`
- Returns: account info, asset inventories, locked amounts

**Example:**
```bash
# Create vault account
curl -X POST http://localhost:3000/api/commands \
  -d '{
    "id": "cmd-005",
    "name": "vault.account.create",
    "domain": "vault",
    "actorId": "actor-123",
    "payload": { "accountId": "vault-001", "accountName": "Cold Storage" }
  }'

# Deposit assets
curl -X POST http://localhost:3000/api/commands \
  -d '{
    "id": "cmd-006",
    "name": "vault.asset.deposit",
    "domain": "vault",
    "actorId": "actor-123",
    "payload": {
      "accountId": "vault-001",
      "assetId": "btc-001",
      "amount": 2.5,
      "assetType": "bitcoin"
    }
  }'
```

---

## API Reference

### Command Execution

#### POST `/api/commands`

Execute a command and persist resulting events.

**Request Body:**
```json
{
  "id": "cmd-001",
  "name": "ledger.account.create",
  "domain": "ledger",
  "actorId": "actor-123",
  "payload": {
    "accountId": "acc-001",
    "accountName": "My Account"
  }
}
```

**Response (200 Success):**
```json
{
  "success": true,
  "commandId": "cmd-001",
  "aggregateId": "acc-001",
  "events": [
    {
      "eventId": "ev-001",
      "eventType": "AccountCreated",
      "aggregateId": "acc-001",
      "domain": "ledger",
      "payload": { "accountName": "My Account" },
      "version": 1
    }
  ],
  "executedAt": "2025-01-15T10:30:00Z"
}
```

**Response (400 Validation Failed):**
```json
{
  "success": false,
  "commandId": "cmd-001",
  "events": [],
  "error": {
    "code": "CAPABILITY_MISSING",
    "message": "Missing required capability ledger.account.create"
  },
  "executedAt": "2025-01-15T10:30:00Z"
}
```

**Possible Error Codes:**
| Code | Meaning |
|------|---------|
| `IDENTITY_REQUIRED` | No actorId provided |
| `IDENTITY_NOT_FOUND` | Actor does not exist |
| `CAPABILITY_MISSING` | Actor lacks permission for this command |
| `POLICY_DENIED` | Policy engine rejected (e.g., limit exceeded) |
| `HANDLER_NOT_FOUND` | No handler registered for this command |
| `CONCURRENCY_ERROR` | Hash chain mismatch (lost update) |
| `EXECUTION_FAILED` | Handler threw an exception |

### Query Projections

#### GET `/api/ledger/balances/:accountId`

Get the current balance of a ledger account.

**Response (200):**
```json
[
  {
    "accountId": "acc-001",
    "balance": 10000,
    "currency": "USD",
    "lastUpdated": "2025-01-15T10:30:00Z"
  }
]
```

#### GET `/api/vault/balances/:accountId`

Get the asset inventory of a vault account.

**Response (200):**
```json
[
  {
    "accountId": "vault-001",
    "assetId": "btc-001",
    "amount": 2.5,
    "locked": 0,
    "available": 2.5,
    "assetType": "bitcoin",
    "lastUpdated": "2025-01-15T10:30:00Z"
  }
]
```

### Health Check

#### GET `/api/health`

Check if the kernel is running.

**Response (200):**
```json
{
  "status": "OK",
  "subsystem": "SOVR_KERNEL"
}
```

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/sovr` | PostgreSQL connection string |
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | `development`, `production`, or `staging` |
| `GEMINI_API_KEY` | (required) | Google Gemini API key for AI features |
| `DISABLE_HMR` | `false` | Disable Vite hot module replacement (set `true` for agent edits) |

### Database URL Format

```
postgres://[user[:password]@][netloc][:port][/dbname][?param1=value1&...]
```

**Examples:**
```env
# Local development
DATABASE_URL=postgres://postgres:postgres@localhost:5432/sovr

# Remote (AWS RDS)
DATABASE_URL=postgres://admin:mypassword@my-db.123456789.us-east-1.rds.amazonaws.com:5432/sovr

# With SSL (production)
DATABASE_URL=postgres://admin:pass@host:5432/sovr?sslmode=require
```

---

## Development

### Build Commands

```bash
# Development server (with hot reload)
npm run dev

# Type check
npm run lint

# Build production bundle
npm run build

# Preview production build locally
npm run preview

# Clean build artifacts
npm run clean

# Run tests
npm run test
```

### Project Layout

The project uses **TypeScript** with **monorepo** structure via **npm workspaces**.

```bash
# Install dependencies in all workspaces
npm install

# Run a command in a specific workspace
npm -w @sovr/kernel run test

# See what's in each workspace
npm workspaces list
```

### Adding a New Domain

1. **Create package structure:**
   ```bash
   mkdir -p packages/mydomain/src/{commands,domain,events,projections}
   ```

2. **Add package.json:**
   ```json
   {
     "name": "@sovr/mydomain",
     "version": "1.0.0",
     "main": "src/index.ts",
     "dependencies": {
       "@sovr/protocol": "*",
       "@sovr/kernel": "*"
     }
   }
   ```

3. **Add TypeScript config:**
   ```json
   {
     "extends": "../../tsconfig.json",
     "compilerOptions": {
       "outDir": "./dist",
       "rootDir": "./src"
     },
     "include": ["src/**/*"]
   }
   ```

4. **Update root tsconfig.json:**
   ```json
   {
     "compilerOptions": {
       "paths": {
         "@sovr/mydomain": ["./packages/mydomain/src/index.ts"]
       }
     }
   }
   ```

5. **Implement handlers:**
   - Create command classes in `commands/`
   - Create domain event classes in `events/`
   - Implement handlers in `domain/` (extend `CommandHandler`)
   - Add projection in `projections/`

6. **Register in server.ts:**
   ```typescript
   import { MyDomainHandler } from '@sovr/mydomain';
   
   commandBus.registerHandler('mydomain.action', new MyDomainHandler());
   ```

---

## Database

### Schema

The system requires PostgreSQL tables for event storage, snapshots, and projections.

**Core tables:**
- `kernel_events` — Append-only event log with hash chain
- `snapshots` — Snapshots for replay optimization
- `command_results` — Command execution status and errors

**Projection tables (auto-created by projections):**
- `ledger_balances` — Denormalized account balances
- `vault_balances` — Denormalized asset inventories
- `treasury_transfers` — Transfer status tracking

### Migrations

Ensure your database is initialized before starting the server. The system will log warnings if tables don't exist:

```
Could not catch up projections. Ensure schema is migrated
```

To set up tables manually, use the provided SQL files or run migrations (if available).

### Performance Tuning

- **Index on `kernel_events`:** `(aggregate_id, aggregate_sequence)` for stream reads
- **Index on projections:** `(account_id)` for balance/vault queries
- **Vacuum regularly:** `VACUUM kernel_events;`
- **Monitor table size:** Large event logs may need archiving

---

## Testing

### Unit Tests

```bash
# Run all tests
npm run test

# Watch mode
npm run test -- --watch

# Coverage
npm run test -- --coverage
```

### Integration Tests

Test against a real (or test) PostgreSQL instance:

```bash
# Set test database
DATABASE_URL=postgres://test:test@localhost:5432/sovr_test npm run test
```

### Example Test

```typescript
import { CommandBus } from '@sovr/kernel';
import { Pool } from 'pg';

describe('CommandBus', () => {
  let pool: Pool;
  let commandBus: CommandBus;

  beforeEach(async () => {
    pool = new Pool({ connectionString: 'postgres://test:test@localhost:5432/sovr_test' });
    const eventStore = new EventStore(pool);
    const validator = new ValidatorPipeline();
    commandBus = new CommandBus(validator, eventStore, pool);
  });

  it('should execute a command and return events', async () => {
    const result = await commandBus.execute({
      id: 'cmd-001',
      name: 'test.command',
      domain: 'test',
      actorId: 'actor-123',
      payload: {}
    });
    expect(result.success).toBe(true);
  });
});
```

---

## Advanced Topics

### Replaying Events

To rebuild a projection or audit state at a specific point in time:

```typescript
const eventStore = new EventStore(pool);
const events = await eventStore.readAllEvents();

// Replay all events to reconstruct state
let state = initialState;
for (const event of events) {
  state = applyEvent(state, event);
}
```

### Custom Rules in Policy Engine

```typescript
import { PolicyEngine, IPolicyRule } from '@sovr/policy';

class DailyLimitRule implements IPolicyRule {
  async evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision> {
    if (command.domain === 'treasury' && command.payload.amount > 50000) {
      return {
        decisionId: 'pd-limit',
        status: 'DENY',
        reason: 'Daily transfer limit exceeded'
      };
    }
    return { decisionId: 'pd-limit', status: 'ALLOW' };
  }
}

const policyEngine = new PolicyEngine();
policyEngine.registerRule(new DailyLimitRule());
```

### Extending Sagas

Sagas orchestrate multi-step workflows. Example: `TransferSettlementSaga`

```typescript
export class MyCustomSaga {
  async handleEvent(event: DomainEvent) {
    if (event.eventType === 'StepOne') {
      // Trigger next command via commandBus
      await this.commandBus.execute({
        name: 'my.domain.step.two',
        // ...
      });
    }
  }
}
```

### Hash Chain Verification

Every event is verified before persistence:

```typescript
// In EventStore.appendEvent()
if (envelope.aggregateSequence > 1) {
  const prevEvent = await this.pool.query(
    'SELECT payload_hash FROM kernel_events WHERE aggregate_id = $1 AND aggregate_sequence = $2',
    [envelope.aggregateId, envelope.aggregateSequence - 1]
  );
  
  if (prevEvent.rows[0].payload_hash !== envelope.previousHash) {
    throw new Error('HASH_MISMATCH: Invalid previous hash');
  }
}
```

This ensures tamper detection at the data layer.

---

## Contributing

Contributions are welcome! Please follow these steps:

1. **Fork** the repository
2. **Create a feature branch** (`git checkout -b feature/my-feature`)
3. **Write tests** for your changes
4. **Ensure types pass** (`npm run lint`)
5. **Commit** with clear messages
6. **Push** to your fork
7. **Open a Pull Request** with a description

### Code Style

- Use **TypeScript** for all new code
- Follow **ESLint** and **Prettier** settings (auto-format on save)
- Write unit tests for new features
- Keep functions small and focused
- Document complex logic with comments

---

## Support

### Troubleshooting

**Q: "Cannot connect to database"**
- Ensure PostgreSQL is running: `psql -U postgres -c "SELECT 1"`
- Check `DATABASE_URL` in `.env.local`
- Verify the database exists: `psql -U postgres -l | grep sovr`

**Q: "Handler not found" error**
- Ensure the handler is registered in `server.ts` with the correct command name
- Check the command name matches the registration key exactly

**Q: "CONCURRENCY_ERROR: Duplicate aggregate sequence"**
- Two commands tried to write to the same aggregate simultaneously
- Retry with a new command ID and higher sequence

**Q: "Hash mismatch" error**
- Indicates data corruption or a network issue during persistence
- Check PostgreSQL logs for issues
- Verify hardware health

### Resources

- 📖 **[Event Sourcing Pattern](https://martinfowler.com/eaaDev/EventSourcing.html)** — Martin Fowler
- 📖 **[CQRS Pattern](https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf)** — Greg Young
- 📖 **[PostgreSQL Documentation](https://www.postgresql.org/docs/)**
- 💬 **[Issues](https://github.com/StavoMidnite661/SOVR-Kernal/issues)** — Report bugs or request features

### License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.

---

## Acknowledgments

- **Inspired by**: Domain-Driven Design (Eric Evans), Event Sourcing, CQRS patterns
- **Built with**: TypeScript, Node.js, Express, PostgreSQL, React, Vite, Tailwind CSS
- **Special thanks**: Google AI Studio for templating support

---

**Last Updated:** January 2025  
**Maintainer:** [@StavoMidnite661](https://github.com/StavoMidnite661)
