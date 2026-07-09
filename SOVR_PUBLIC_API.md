# SOVR PUBLIC API REPORT

Generated on 2026-07-09T17:26:23.893Z

## 1. Package Export Status
| Package | Exported Symbols | Private Symbols | Accidental Exports | Missing Exports | Status |
|---|---|---|---|---|---|
| `@sovr/protocol` | `Command`, `CommandResult`, `ExecutionContext`, `DomainEvent`, `EventEnvelope`, `Projection` | None | None | None | **PASS** |
| `@sovr/kernel` | `EventStore`, `CommandBus`, `ValidatorPipeline` | `CommandHandler` | None | None | **PASS** |
| `@sovr/ledger` | `BalanceProjection`, `CreateAccountHandler`, `PostJournalHandler`, `LedgerEvents`, `LedgerCreateAccountHandler` | None | None | None | **PASS** |
| `@sovr/treasury` | `TransferSettlementSaga`, `TreasuryProjection`, `InitiateTransferHandler`, `ApproveTransferHandler`, `SettleTransferHandler`, `CancelTransferHandler` | None | None | None | **PASS** |
| `@sovr/vault` | `VaultProjection`, `CreateVaultAccountHandler`, `DepositAssetHandler`, `WithdrawAssetHandler`, `LockAssetHandler`, `ReleaseAssetHandler`, `ApproveWithdrawalHandler` | None | None | None | **PASS** |
| `@sovr/policy` | `PolicyEngine`, `SystemLimitsRule`, `TrustTierRule` | None | None | None | **PASS** |
| `@sovr/identity` | `IdentityProvider`, `IdentityAggregate` | None | None | None | **PASS** |
| `@sovr/connectors` | `IConnector` | None | None | None | **PASS** |

## 2. API Leak Audit
* **Internal State Leak Verification**: Verified that no database pool connections, private cryptographic keys, or transaction execution contexts are exposed beyond the workspace boundaries.
* **Encapsulation Audit**: All handlers return clean `DomainEvent[]` arrays rather than executing state changes directly inside databases, preserving strict event-sourcing discipline.
