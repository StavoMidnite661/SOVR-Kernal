> **Disclaimer:** These are project-authored design/status notes, **not** an independent security audit or certification. All claims (including any "production-ready" language) must be re-verified. See `AUDIT_REPORT.md` for an independent review.\n\n# SOVR Financial OS - Core Directives & Kernel Production Implementation Plan

## Core Directives

The architecture is treated as a regulated financial infrastructure product. The build sequence must strictly adhere to this hierarchy:

1. **Freeze the constitutional layer**
2. **Build the kernel runtime**
3. **Prove deterministic execution**
4. **Attach domains**
5. **Add external rails**
6. **Operate it like a financial institution**

### Constitutional Invariants
- Every state change requires an immutable event.
- Every financial movement requires balanced double-entry accounting.
- No command executes without identity, capability, scope, and policy validation.
- Agents cannot bypass constitutional enforcement.

---

## SOVR Kernel Production Implementation Plan

### 1. Exact Monorepo Structure
```text
sovr-financial-os/
├── protocol/
│   ├── constitution/
│   ├── commands/
│   ├── events/
│   ├── state-machines/
│   ├── capabilities/
│   └── policies/
├── kernel/
│   ├── event-store/
│   ├── command-bus/
│   ├── projection-engine/
│   ├── saga-engine/
│   └── validator/
├── domains/
│   ├── vault/
│   ├── ledger/
│   ├── treasury/
│   ├── identity/
│   ├── policy/
│   ├── intent/
│   ├── payment/
│   └── agent/
├── infrastructure/
│   ├── postgres/
│   ├── nats/
│   ├── redis/
│   ├── kubernetes/
│   └── observability/
└── apps/
    ├── api/
    ├── dashboard/
    └── operator-console/
```

### 2. Database Migration Order
The order follows the dependency chain of the protocol.
1. **Kernel Schema**: `kernel_events` (Append-only event store), `kernel_snapshots`.
2. **Ledger Domain Schema**: `ledger_accounts`, `ledger_journal_entries`, `ledger_postings` (Projections).
3. **Vault Domain Schema**: `vault_assets`, `vault_reservations`, `vault_custody_records`.
4. **Identity & Policy Schema**: `identity_actors`, `identity_credentials`, `policy_rules`.
5. **Treasury Schema**: `treasury_transfers`, `treasury_liquidity_pools`.
6. **Payment Schema**: `payment_requests`, `payment_receipts`.

### 3. TypeScript Interfaces

**Event Envelope (19-Field Mandatory Envelope - INV-001, INV-005):**
```typescript
export interface EventEnvelope<T = any> {
  event_id: string; // uuid
  event_name: string; // Fully qualified name (domain.aggregate.action)
  event_version: string; // semver
  aggregate: string; // Aggregate/entity type
  aggregate_id: string; // uuid
  source_domain: string; // enum
  command_id: string; // uuid
  triggering_command: string; // Fully qualified command name
  causation_id: string; // uuid (Parent event)
  correlation_id: string; // uuid (Groups events from one operation)
  actor_id: string; // uuid
  identity_context: Record<string, any>; // Full identity state at event production time
  policy_decision_id: string; // uuid
  capability_id: string; // string
  timestamp: string; // time-stamp
  payload: T; // Event-specific data
  projection_effect: {
    target: string;
    operation: string;
    invalidation_keys: string[];
  };
  audit: {
    constitutional_rules_referenced: string[];
    compliance_flags: string[];
    retention: string;
  };
}
```

**Command Execution Context (ADR-COMP-009):**
```typescript
export interface ExecutionContext<TCommand> {
  command: TCommand;
  identity: AuthorizationContext;
  policyDecision: PolicyDecision;
  correlationId: string;
  causationId: string;
  eventStore: EventStore;
}
```

### 4. Kernel Service Boundaries

- **Event Store**: PostgreSQL-backed, append-only tables with logical replication and cryptographic chaining. Responsible for truth retention.
- **Command Bus**: The central execution pipeline. Everything enters here. Routes through Identity -> Capability -> Scope -> Policy -> Domain Handler.
- **Constitutional Validator**: Enforces the 10 strict invariants (e.g., INV-008 Four Constitutional Gates) synchronously.
- **Projection Engine**: Rebuilds read models from event streams asynchronously. Projections are never the source of truth (INV-006).
- **Saga Engine**: Orchestrates distributed transactions (Temporal) ensuring compensation paths exist (INV-007).

### 5. Event Envelope Implementation
The event envelope implementation is strictly enforced by the protocol compiler. Handlers only provide the `payload` and domain-specific fields; the Kernel Command Bus wraps it in the 19-field envelope, securely injecting `actor_id`, `policy_decision_id`, `timestamp`, and cryptographic hashes to guarantee audit trail completeness and prevent impersonation.

### 6. Command Pipeline Implementation
The pipeline executes sequentially as the enforcement mechanism for **INV-008**. No domain handler logic runs until all 4 gates pass:
1. **Gate 1: Identity Verify** -> Authenticates the actor.
2. **Gate 2: Capability Check** -> Verifies the actor holds the correct capability type.
3. **Gate 3: Scope Validate** -> Matches the `{resource_type}:{resource_id}:{field}` scope pattern.
4. **Gate 4: Policy Evaluate** -> Deterministic evaluation of constitutional and custom risk policies.

Failure at any gate instantly returns `REJECT` and emits an audit event.

### 7. First Working Domain: Ledger
The Ledger is built first because everything else eventually becomes accounting.
- **Commands Implemented**: `ledger.account.create`, `ledger.journal.post`, `ledger.journal.reverse`, `ledger.reconcile.trigger`.
- **Constraint Enforced**: Every journal posting MUST balance (`sum(debits) == sum(credits)`). Transaction dies if unbalanced (INV-002).

### 8. Local Docker Environment
To prove the execution path locally, the environment consists of:
- **postgres**: Event Store and Projection databases.
- **kafka**: Event messaging, routing, and partition-key per-aggregate ordering.
- **redis**: Projection caching and fast lookups.
- **temporal**: Saga orchestration.
- **kernel-api**: Command Bus entrypoint.

### 9. First Integration Test
The end-to-end proof of deterministic execution:

```text
1. Create Account
   ↓
2. Post Journal Entry (100 debit, 100 credit)
   ↓
3. Emit Event (ledger.journal.posted)
   ↓
4. Project Balance (Read Model Update)
   ↓
5. Verify Audit Trail (Query event store for exact match)
```

This forms the first executable proof that the financial operating system works safely and constitutionally.
