export type FieldType = "text" | "number" | "select" | "postings";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  default?: string | number;
  help?: string;
  /** For postings sub-fields */
  subfields?: FieldDef[];
}

export interface CommandDef {
  name: string;
  domain: string;
  summary: string;
  fields: FieldDef[];
}

export const DOMAINS = ["ledger", "treasury", "vault", "identity"] as const;
export type Domain = (typeof DOMAINS)[number];

export const COMMANDS: CommandDef[] = [
  // ---------------- LEDGER ----------------
  {
    name: "ledger.account.create",
    domain: "ledger",
    summary: "Open a new double-entry ledger account.",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "acc-001" },
      {
        key: "accountType",
        label: "Account Type",
        type: "select",
        required: true,
        options: ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"],
      },
      { key: "currency", label: "Currency", type: "text", required: true, placeholder: "USD" },
    ],
  },
  {
    name: "ledger.journal.post",
    domain: "ledger",
    summary: "Post a balanced journal entry (debits must equal credits).",
    fields: [
      { key: "journalId", label: "Journal ID", type: "text", required: true, placeholder: "jrnl-001" },
      { key: "currency", label: "Currency", type: "text", required: true, placeholder: "USD" },
      {
        key: "postings",
        label: "Postings",
        type: "postings",
        required: true,
        help: "Add at least two postings; total debits must equal total credits.",
        subfields: [
          { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "acc-001" },
          { key: "amount", label: "Amount", type: "number", required: true, placeholder: "100" },
          {
            key: "direction",
            label: "Direction",
            type: "select",
            required: true,
            options: ["DEBIT", "CREDIT"],
          },
        ],
      },
    ],
  },

  // ---------------- TREASURY ----------------
  {
    name: "treasury.account.create",
    domain: "treasury",
    summary: "Create a treasury account (reserve / settlement wallet).",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "trs-001" },
      { key: "ownerId", label: "Owner ID", type: "text", required: true, placeholder: "admin" },
      { key: "currency", label: "Currency", type: "text", required: true, placeholder: "USD" },
    ],
  },
  {
    name: "treasury.account.fund",
    domain: "treasury",
    summary: "Credit liquid reserves into a treasury account.",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "trs-001" },
      { key: "amount", label: "Amount", type: "number", required: true, placeholder: "1000000" },
      { key: "currency", label: "Currency", type: "text", required: true, placeholder: "USD" },
      { key: "reference", label: "Reference", type: "text", placeholder: "genesis" },
    ],
  },
  {
    name: "treasury.transfer.initiate",
    domain: "treasury",
    summary: "Initiate a reserve transfer between two treasury accounts.",
    fields: [
      { key: "transferId", label: "Transfer ID", type: "text", required: true, placeholder: "xfer-001" },
      { key: "sourceAccountId", label: "Source Account", type: "text", required: true, placeholder: "trs-001" },
      { key: "destinationAccountId", label: "Destination Account", type: "text", required: true, placeholder: "trs-002" },
      { key: "amount", label: "Amount", type: "number", required: true, placeholder: "50000" },
      { key: "currency", label: "Currency", type: "text", required: true, placeholder: "USD" },
    ],
  },
  {
    name: "treasury.transfer.approve",
    domain: "treasury",
    summary: "Approve a transfer (triggers settlement saga).",
    fields: [{ key: "transferId", label: "Transfer ID", type: "text", required: true, placeholder: "xfer-001" }],
  },
  {
    name: "treasury.transfer.settle",
    domain: "treasury",
    summary: "Settle an approved transfer.",
    fields: [
      { key: "transferId", label: "Transfer ID", type: "text", required: true, placeholder: "xfer-001" },
      {
        key: "settlementType",
        label: "Settlement Type",
        type: "select",
        required: true,
        options: ["INTERNAL", "EXTERNAL", "RTGS"],
      },
    ],
  },
  {
    name: "treasury.transfer.cancel",
    domain: "treasury",
    summary: "Cancel a transfer.",
    fields: [
      { key: "transferId", label: "Transfer ID", type: "text", required: true, placeholder: "xfer-001" },
      { key: "reason", label: "Reason", type: "text", required: true, placeholder: "compliance hold" },
    ],
  },

  // ---------------- VAULT ----------------
  {
    name: "vault.account.create",
    domain: "vault",
    summary: "Create a custodial vault account.",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "vlt-001" },
      { key: "ownerId", label: "Owner ID", type: "text", required: true, placeholder: "admin" },
    ],
  },
  {
    name: "vault.asset.deposit",
    domain: "vault",
    summary: "Deposit an asset into a vault account.",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "vlt-001" },
      { key: "asset", label: "Asset", type: "text", required: true, placeholder: "BTC" },
      { key: "amount", label: "Amount", type: "number", required: true, placeholder: "2.5" },
      { key: "reference", label: "Reference", type: "text", required: true, placeholder: "dep-001" },
    ],
  },
  {
    name: "vault.asset.withdraw",
    domain: "vault",
    summary: "Request a withdrawal of an asset to an external address.",
    fields: [
      { key: "withdrawalId", label: "Withdrawal ID", type: "text", required: true, placeholder: "wd-001" },
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "vlt-001" },
      { key: "asset", label: "Asset", type: "text", required: true, placeholder: "BTC" },
      { key: "amount", label: "Amount", type: "number", required: true, placeholder: "1.0" },
      { key: "destinationAddress", label: "Destination Address", type: "text", required: true, placeholder: "bc1q…" },
    ],
  },
  {
    name: "vault.asset.lock",
    domain: "vault",
    summary: "Lock assets in a vault account (e.g. for pending withdrawal).",
    fields: [
      { key: "lockId", label: "Lock ID", type: "text", required: true, placeholder: "lk-001" },
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "vlt-001" },
      { key: "asset", label: "Asset", type: "text", required: true, placeholder: "BTC" },
      { key: "amount", label: "Amount", type: "number", required: true, placeholder: "1.0" },
      { key: "reason", label: "Reason", type: "text", required: true, placeholder: "withdrawal" },
    ],
  },
  {
    name: "vault.asset.release",
    domain: "vault",
    summary: "Release a previously locked asset.",
    fields: [
      { key: "accountId", label: "Account ID", type: "text", required: true, placeholder: "vlt-001" },
      { key: "lockId", label: "Lock ID", type: "text", required: true, placeholder: "lk-001" },
    ],
  },
  {
    name: "vault.withdrawal.approve",
    domain: "vault",
    summary: "Approve a pending withdrawal (admin).",
    fields: [{ key: "withdrawalId", label: "Withdrawal ID", type: "text", required: true, placeholder: "wd-001" }],
  },

  // ---------------- IDENTITY ----------------
  {
    name: "identity.account.create",
    domain: "identity",
    summary: "Create a new identity (actor).",
    fields: [
      { key: "identityId", label: "Identity ID", type: "text", required: true, placeholder: "ops-01" },
      { key: "alias", label: "Alias", type: "text", required: true, placeholder: "Operations" },
    ],
  },
  {
    name: "identity.capability.grant",
    domain: "identity",
    summary: "Grant a capability to an identity.",
    fields: [
      { key: "identityId", label: "Identity ID", type: "text", required: true, placeholder: "ops-01" },
      { key: "capability", label: "Capability", type: "text", required: true, placeholder: "ledger.journal.post" },
    ],
  },
  {
    name: "identity.capability.revoke",
    domain: "identity",
    summary: "Revoke a capability from an identity.",
    fields: [
      { key: "identityId", label: "Identity ID", type: "text", required: true, placeholder: "ops-01" },
      { key: "capability", label: "Capability", type: "text", required: true, placeholder: "ledger.journal.post" },
    ],
  },
  {
    name: "identity.trust_tier.upgrade",
    domain: "identity",
    summary: "Upgrade an identity's trust tier (1–3).",
    fields: [
      { key: "identityId", label: "Identity ID", type: "text", required: true, placeholder: "ops-01" },
      { key: "newTier", label: "New Tier", type: "select", required: true, options: ["1", "2", "3"] },
      { key: "reason", label: "Reason", type: "text", required: true, placeholder: "promotion" },
    ],
  },
];

export function commandsByDomain(domain: string): CommandDef[] {
  return COMMANDS.filter((c) => c.domain === domain);
}

export function findCommand(name: string): CommandDef | undefined {
  return COMMANDS.find((c) => c.name === name);
}
