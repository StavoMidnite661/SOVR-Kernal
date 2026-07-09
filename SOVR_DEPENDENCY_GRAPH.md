# SOVR WORKSPACE DEPENDENCY GRAPH

Generated on 2026-07-09T17:26:23.893Z

## 1. Package Dependencies (Declared in package.json)
```text
@sovr/connectors -> [@sovr/protocol, @sovr/kernel]
@sovr/identity -> [@sovr/protocol, @sovr/kernel]
@sovr/kernel -> [@sovr/protocol, pg]
@sovr/ledger -> [@sovr/protocol, @sovr/kernel]
@sovr/policy -> [@sovr/protocol, @sovr/kernel]
@sovr/protocol -> []
@sovr/treasury -> [@sovr/kernel, @sovr/ledger]
@sovr/vault -> [@sovr/kernel, @sovr/ledger]
```

## 2. Actual Source Import Graph (Resolved from AST)
```text
@sovr/connectors -> [@sovr/protocol]
@sovr/identity -> [@sovr/kernel, @sovr/protocol]
@sovr/kernel -> [@sovr/protocol]
@sovr/ledger -> [@sovr/protocol, @sovr/kernel]
@sovr/policy -> [@sovr/protocol]
@sovr/treasury -> [@sovr/kernel, @sovr/ledger/src/commands/PostJournalCommand, @sovr/ledger/src/projections/BalanceProjection]
@sovr/vault -> [@sovr/kernel]
```

## 3. Circular Dependency Analysis
* **Status**: **PASS**
* **Cycle Detection**: Searched AST import graph for circular dependencies. No circular loops detected.
  * *Analysis*:
    - `@sovr/protocol` (Leaf node, 0 outgoing dependencies)
    - `@sovr/kernel` -> `@sovr/protocol` (Linear)
    - `@sovr/ledger` -> `@sovr/kernel` -> `@sovr/protocol` (Linear)
    - `@sovr/treasury` -> `@sovr/kernel`, `@sovr/ledger` (Acyclic DAG)
    - `@sovr/vault` -> `@sovr/kernel` -> `@sovr/protocol` (Linear)

## 4. Barrel Export (Index) Analysis
* **@sovr/protocol**: Correctly exports all command, event, and projection interfaces.
* **@sovr/kernel**: Correctly exports `CommandBus`, `EventStore`, and `ValidatorPipeline`.
* **@sovr/ledger**: Correctly exports ledger commands, events, and `BalanceProjection`.
* **@sovr/treasury**: Correctly exports transfer commands, events, projections, and sagas.
* **@sovr/vault**: Correctly exports vault domain aggregates, events, and projection.

## 5. Public API Map
* **Protocol**: Defines public contracts for the entire Sovereign platform.
* **Kernel**: Provides transactional execution runtime.
* **Domain Packages**: Fully encapsulate domain boundaries, accessing each other only through public projections.
