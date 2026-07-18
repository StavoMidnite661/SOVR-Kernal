> **Disclaimer:** These are project-authored design/status notes, **not** an independent security audit or certification. All claims (including any "production-ready" language) must be re-verified. See `AUDIT_REPORT.md` for an independent review.\n\n# SOVR TREASURY RC1

**Version:** 1.0.0-rc1
**Milestone:** Treasury Domain Implementation Complete

This is the Release Candidate 1 for the SOVR Treasury Domain. It validates that the framework correctly manages controlled financial movement by operating on top of the Ledger Kernel execution boundaries.

## Domain Boundaries
- **Ledger:** Owns accounting truth, balances, and journal entries.
- **Treasury:** Owns liquidity controls, reserve positions, transfer lifecycle, and orchestrates settlement via the Kernel.

## Transfer State Machine
The transfer lifecycle flows through the following rigid statuses (managed solely by Event commands):
`INITIATED` → `POLICY_REVIEW` → `APPROVED` → `SETTLING` → `SETTLED`

**Failure States:** `REJECTED`, `FAILED`, `CANCELLED`

## Command & Event Flow
1. **Initiate Transfer** (`treasury.transfer.initiate`) → `TransferInitiatedEvent`
2. **Approve Transfer** (`treasury.transfer.approve`) → `TransferApprovedEvent`
3. **Transfer Settlement Saga** evaluates liquidity and issues Ledger constraints (`ledger.journal.post`).
4. **Settle Transfer** (`treasury.transfer.settle`) → `TransferSettledEvent`

## Treasury Invariants
- **INV-T001:** No settlement without approval (enforced by `SettleTransferHandler`).
- **INV-T002:** No transfer exceeds available liquidity (enforced by `TransferSettlementSaga` via projection evaluation).
- **INV-T003:** Every settled transfer produces accurate ledger entries.
- **INV-T004:** Every transfer has a complete sequence of audited events ensuring deterministic trace logs.

## Passing Tests
- `tests/treasury-flow.test.ts` completed with 10 passing verifications:
  1. Create Treasury Accounts
  2. Initiate Transfer
  3. Approve Transfer (orchestrates Settlement & Ledger Journal via Saga)
  4. Verify Ledger Journal Created
  5. Verify Event Chain Sequence
  6. Reject insufficient liquidity (cancels unbacked transfers automatically)
  7. Reject unauthorized approval
  8. Replay treasury projections with determinism
  9. Recover interrupted settlement saga correctly

## Known Limitations
- The underlying Locking system simulates transactional concurrency using database projection checks rather than Distributed Cache/Redis.
- Policy evaluation remains basic rule-set instead of complete externalized engine.
