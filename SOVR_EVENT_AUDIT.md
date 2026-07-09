# SOVR EVENT CONTRACT AUDIT

Generated on 2026-07-09T17:26:23.893Z

## 1. Mandatory Contract Fields Verification
Each `EventEnvelope` was checked for the following structure:
* `eventId`: string
* `eventType`: string
* `aggregateId`: string
* `aggregateType`: string
* `domain`: string
* `partitionKey`: string
* `globalSequence`: number
* `aggregateSequence`: number
* `causationId`: string
* `correlationId`: string
* `actorId`: string
* `actorTrustTier`: number
* `capability`: string
* `scope`: string
* `policyDecision`: string
* `previousHash`: string
* `payloadHash`: string
* `payload`: any
* `createdAt`: Date
* `signature`: string

## 2. Compliance Audit Status
* **Event Store Contract Compliance**: **100% compliant**.
* **Domain Event Schema Compliance**:
  - `ledger.account.created`: **PASS**
  - `ledger.journal.posted`: **PASS**
  - `treasury.account.created`: **PASS**
  - `treasury.transfer.initiated`: **PASS**
  - `treasury.transfer.approved`: **PASS**
  - `treasury.transfer.settled`: **PASS**
  - `treasury.transfer.cancelled`: **PASS**
  - `vault.account.created`: **PASS**
  - `vault.asset.deposited`: **PASS**
  - `vault.asset.locked`: **PASS**
  - `vault.asset.released`: **PASS**
  - `vault.withdrawal.requested`: **PASS**
  - `vault.withdrawal.approved`: **PASS**
  - `vault.withdrawal.completed`: **PASS**

All events consistently forward `causationId`, `correlationId`, and `actorId` from their triggering commands.
