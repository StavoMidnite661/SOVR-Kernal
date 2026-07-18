> **Disclaimer:** These are project-authored design/status notes, **not** an independent security audit or certification. All claims (including any "production-ready" language) must be re-verified. See `AUDIT_REPORT.md` for an independent review.\n\n# SOVR Kernel Implementation Specification

This document serves as the bridge between the SOVR Financial OS constitutional directives (`SOVR_CORE_DIRECTIVES.md`) and the actual codebase. It provides the exact implementation details required to build the foundational kernel.

## 1. Exact TypeScript Interfaces

### Event Envelope (The DNA of State Transitions)
```typescript
export interface EventEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  domain: string;
  partitionKey: string;
  globalSequence: number;
  aggregateSequence: number;
  causationId: string;
  correlationId: string;
  actorId: string;
  actorTrustTier: number;
  capability: string;
  scope: string;
  policyDecision: string;
  payloadHash: string;
  payload: T;
  createdAt: Date;
  signature: string;
}
```

### Command Execution Context
```typescript
export interface Command {
  id: string;
  name: string;
  domain: string;
  actorId: string;
  payload: unknown;
  timestamp: Date;
}

export interface AuthorizationContext {
  actorId: string;
  trustTier: number;
  capabilities: string[];
}

export interface PolicyDecision {
  decisionId: string;
  status: 'ALLOW' | 'DENY' | 'ESCALATE';
  reason?: string;
}

export interface ExecutionContext<TCommand extends Command> {
  command: TCommand;
  identity: AuthorizationContext;
  policyDecision: PolicyDecision;
  correlationId: string;
  causationId: string;
  eventStore: any; // Type to be defined by EventStore implementation
}

### CommandResult
```typescript
export interface CommandResult<T = unknown> {
  success: boolean;
  commandId: string;
  aggregateId?: string;
  events: DomainEvent[];
  result?: T;
  error?: {
    code: string;
    message: string;
  };
  executedAt: Date;
}
```

### DomainEvent
```typescript
export interface DomainEvent {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  version: number;
  payload: unknown;
  metadata: {
    actorId: string;
    correlationId: string;
    causationId: string;
  };
  occurredAt: Date;
}
```

### AggregateRoot
```typescript
export interface AggregateRoot {
  id: string;
  version: number;
  apply(event: DomainEvent): void;
  getUncommittedEvents(): DomainEvent[];
  markEventsCommitted(): void;
}
```

### ProjectionHandler
```typescript
export interface ProjectionHandler<E extends DomainEvent> {
  eventType: string;
  handle(event: E): Promise<void>;
}
```

### SagaDefinition
```typescript
export interface SagaDefinition {
  sagaType: string;
  handles: string[];
  start(event: DomainEvent): Promise<void>;
  compensate(failure: Error): Promise<void>;
}
```

## 2. Folder-by-Folder Implementation Map

```text
sovr-financial-os/
├── packages/
│   ├── protocol/
│   │   ├── events/       # Event types, EventEnvelope, serializers
│   │   ├── commands/     # Command interfaces and registries
│   │   ├── capabilities/ # Capability definitions and scope patterns
│   │   ├── policies/     # Policy structures and evaluation logic
│   │   └── schemas/      # Zod/JSON schemas for validation
│   │
│   ├── kernel/
│   │   ├── event-store/  # Append-only PostgreSQL event storage
│   │   ├── command-bus/  # Central dispatch and routing
│   │   ├── validator/    # Four-gate pipeline (Identity, Capability, Scope, Policy)
│   │   ├── projection-engine/ # Read model updates
│   │   ├── saga-engine/  # Distributed transaction coordination
│   │   └── execution-context/ # Request context and audit trails
│   │
│   ├── ledger/
│   │   ├── domain/       # Account and Journal aggregates
│   │   ├── commands/     # Ledger-specific commands
│   │   ├── events/       # Ledger-specific events
│   │   └── projections/  # Balance and history read models
│   │
│   └── shared/           # Utilities, logging, error types
```

## 3. Class Responsibilities

*   **`EventStore`**: Responsible for appending events immutably to PostgreSQL, guaranteeing strict monotonic sequence numbers per aggregate, and publishing to Kafka/Redis.
*   **`CommandBus`**: The central nervous system. Routes commands through the validator pipeline and dispatches them to the correct domain handler if all gates pass.
*   **`ValidatorPipeline`**:
    *   **`IdentityGate`**: Authenticates the actor.
    *   **`CapabilityGate`**: Verifies the actor holds the required permission.
    *   **`ScopeGate`**: Evaluates resource ownership and bounds.
    *   **`PolicyGate`**: Runs deterministic risk and invariant checks.
*   **`LedgerAggregate`**: Manages double-entry bookkeeping rules. Enforces `sum(debits) == sum(credits)`.

## 4. Dependency Graph

*   **Level 0 (Foundation)**: `protocol` (No dependencies)
*   **Level 1 (Core)**: `kernel` (Depends on `protocol`)
*   **Level 2 (Domains)**: `ledger`, `vault`, etc. (Depends on `protocol` and `kernel` interfaces, but *not* kernel implementations)
*   **Level 3 (Applications)**: `api`, `workers` (Depends on `domains` and `kernel`)

```text
[Applications] --> [Domains] --> [Protocol]
       \                         /
        \---> [Kernel] ---------/
```

## 5. Database Ownership Rules

Databases are strictly segregated by domain. No cross-domain joins are permitted.

1.  **Migration 001 (Kernel)**: `kernel_events` (Immutable truth, sequence ordering, hashes).
2.  **Migration 002 (Identity)**: `actors`, `capabilities`, `trust_tiers`.
3.  **Migration 003 (Commands)**: `commands`, `command_results` (Audit log of intents).
4.  **Migration 004 (Ledger)**: `accounts`, `journal_entries`, `journal_lines` (Truth of value).
5.  **Migration 005 (Projections)**: `account_balances`, `ledger_views` (Derived, rebuildable read models).

## 6. Test Requirements

The primary test requirement is the Genesis Proof: a deterministic, full-cycle transaction.

**File**: `tests/kernel-ledger-flow.test.ts`

**Criteria**:
1. Create Account via Command Bus.
2. Post Journal Entry (must balance).
3. Verify event is correctly stored in `kernel_events` with valid signature and sequence.
4. Verify projection engine successfully processes the event and updates the read model.
5. Verify `getBalance()` returns the exact expected amount.

*Any failure in this flow means the OS is compromised.*

## 7. Build Order (First 30 Tasks)

**Kernel Foundation**
1. Create monorepo structure (npm/yarn/pnpm workspace).
2. Add TypeScript workspace config (`tsconfig.json`).
3. Create `protocol` package.
4. Implement `EventEnvelope` interface.
5. Implement `Command` interface.
6. Implement `ExecutionContext`.
7. Create `kernel_events` database migration.
8. Create `EventStore` class (PostgreSQL driver).
9. Implement `EventStore.appendEvent()`.
10. Implement `EventStore.readStream()`.

**Command Runtime**
11. Create `CommandBus`.
12. Create Validator Pipeline orchestrator.
13. Implement `IdentityGate`.
14. Implement `CapabilityGate`.
15. Implement `ScopeGate`.
16. Implement `PolicyGate`.

**Ledger Domain**
17. Create Ledger migrations (`accounts`, `journal_entries`).
18. Create `Account` aggregate.
19. Create `Journal` aggregate (enforcing double-entry).
20. Create Ledger commands (`CreateAccount`, `PostJournal`).
21. Create Ledger events (`AccountCreated`, `JournalPosted`).
22. Create Balance projection logic.

**Validation & Proof**
23. Setup local Docker environment (`postgres`, `redis`, `kafka`).
24. Seed genesis data (root actors, capabilities).
25. Run integration test (`kernel-ledger-flow`).
26. Capture and validate event chain.
27. Verify cryptographic hashes.
28. Verify projection synchronization.

**Production Hardening**
29. Add OpenTelemetry tracing (OTEL).
30. Setup strict CI pipeline (lint, test, build).
