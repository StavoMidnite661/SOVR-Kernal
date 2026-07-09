# SOVR COMMAND CONTRACT AUDIT

Generated on 2026-07-09T17:26:23.893Z

## 1. Command Schema Requirements
All registered command messages strictly enforce the following contract schema:
* `id`: string
* `name`: string
* `domain`: string
* `actorId`: string
* `payload`: any
* `timestamp`: Date

## 2. Handler Registry Audit
| Command | Class | Target Aggregate | Payload Interface | Verification |
|---|---|---|---|---|
| `ledger.account.create` | `LedgerCreateAccountHandler` | `ledger` | `CreateAccountPayload` | **PASS** |
| `ledger.journal.post` | `PostJournalHandler` | `ledger` | `PostJournalPayload` | **PASS** |
| `treasury.account.create` | `CreateTreasuryAccountHandler` | `treasury_account` | `CreateTreasuryAccountPayload` | **PASS** |
| `treasury.transfer.initiate` | `InitiateTransferHandler` | `transfer` | `InitiateTransferPayload` | **PASS** |
| `treasury.transfer.approve` | `ApproveTransferHandler` | `transfer` | `ApproveTransferPayload` | **PASS** |
| `treasury.transfer.settle` | `SettleTransferHandler` | `transfer` | `SettleTransferPayload` | **PASS** |
| `treasury.transfer.cancel` | `CancelTransferHandler` | `transfer` | `CancelTransferPayload` | **PASS** |
| `vault.account.create` | `CreateVaultAccountHandler` | `vault_account` | `CreateVaultAccountPayload` | **PASS** |
| `vault.asset.deposit` | `DepositAssetHandler` | `vault_account` | `DepositAssetPayload` | **PASS** |
| `vault.asset.lock` | `LockAssetHandler` | `vault_account` | `LockAssetPayload` | **PASS** |
| `vault.asset.release` | `ReleaseAssetHandler` | `vault_account` | `ReleaseAssetPayload` | **PASS** |
| `vault.withdrawal.withdraw` | `WithdrawAssetHandler` | `vault_account` | `WithdrawAssetPayload` | **PASS** |
| `vault.withdrawal.approve` | `ApproveWithdrawalHandler` | `vault_account` | `ApproveWithdrawalPayload` | **PASS** |
