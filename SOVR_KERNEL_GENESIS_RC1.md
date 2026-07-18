> **Disclaimer:** These are project-authored design/status notes, **not** an independent security audit or certification. All claims must be re-verified. See `AUDIT_REPORT.md`.\n\n# SOVR KERNEL GENESIS RC1

**Version:** 1.0.0-rc1
**Milestone:** Genesis Hardening Complete

This is the first Release Candidate for the SOVR Financial OS Kernel. It proves that the execution substrate is functional, deterministic, safe under concurrency, and fully auditable.

## Architecture Status

```mermaid
graph TD
  A[Command] --> B(CommandBus)
  B --> C{Validator Pipeline}
  C -->|Identity| D{Capability}
  D -->|Scope| E{Policy}
  E --> F[Domain Handler]
  F --> G(EventStore)
  G --> H[(kernel_events + Hashes)]
  G --> I[Projection Engine]
  I --> J[(Read Models)]
```

## Completed Components
- **Kernel Event Store**: Supports idempotent appends, sequence enforcement, and SHA-256 hash chaining.
- **Command Bus**: Tracks command lifecycles (`RECEIVED`, `AUTHORIZED`, `EXECUTING`, `COMMITTED`, `FAILED`).
- **Validator Pipeline**: Enforces the 4 constitutional gates.
- **Ledger Domain**: `Account` creation and double-entry `Journal` posting (`SUM(debits) = SUM(credits)`).
- **Projection Engine**: Guaranteed idempotency using partition checkpoints.

## Passing Tests
- Deterministic transaction execution (`CreateAccount` -> `PostJournal` -> `ProjectBalance`).
- Rejection of unbalanced ledger entries (INV-002).
- Prevention of concurrency collisions via sequence logic.
- Idempotency guarantees for read model generation.

## Known Limitations
- Saga Engine (Temporal orchestration) is currently stubbed.
- Policy rules are strictly hardcoded stubs rather than a dynamic rule engine.
- Kafka topic publishing for event distribution is omitted in RC1.

## Next Approved Build Phase
**Phase 4 — Treasury Domain**
- Liquidity Management
- Transfer Sagas
- Settlement Commands
- Reserve Accounts
