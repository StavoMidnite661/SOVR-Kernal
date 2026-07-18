import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Search, Wallet, Scale, Landmark, Shield, ArrowLeftRight, RefreshCw } from "lucide-react";
import { useApp } from "../App";
import { getBalance, getTransfers } from "../lib/api";
import type { BalanceRow, TransferRow } from "../lib/types";
import { Card, Button, Spinner, Badge } from "../components/ui";
import { fmtMoney, fmtNum, fmtTime, truncate } from "../lib/format";

type Tab = "ledger" | "treasury" | "vault" | "transfers";

const TABS: { key: Tab; label: string; icon: any; kind: "ledger" | "treasury" | "vault" | null }[] = [
  { key: "ledger", label: "Ledger", icon: Scale, kind: "ledger" },
  { key: "treasury", label: "Treasury", icon: Landmark, kind: "treasury" },
  { key: "vault", label: "Vault", icon: Shield, kind: "vault" },
  { key: "transfers", label: "Transfers", icon: ArrowLeftRight, kind: null },
];

export function Explorer() {
  const { toast } = useApp();
  const [tab, setTab] = useState<Tab>("ledger");
  const [accountId, setAccountId] = useState("");
  const [rows, setRows] = useState<BalanceRow[] | null>(null);
  const [transfers, setTransfers] = useState<TransferRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lookup() {
    if (!accountId.trim()) {
      toast("Enter an account ID", "error");
      return;
    }
    setLoading(true);
    setError(null);
    setRows(null);
    const res = await getBalance(tab as "ledger", accountId.trim());
    setLoading(false);
    if (res.ok) {
      setRows(res.data ?? []);
    } else {
      setError(res.data?.error || `HTTP ${res.status}`);
    }
  }

  async function loadTransfers() {
    setLoading(true);
    setError(null);
    const res = await getTransfers(100);
    setLoading(false);
    if (res.ok) setTransfers(res.data ?? []);
    else setError(res.data?.error || `HTTP ${res.status}`);
  }

  useEffect(() => {
    if (tab === "transfers") loadTransfers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          <span className="gradient-text">Balance Explorer</span>
        </h1>
        <p style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0 0" }}>
          Inspect projected balances across the ledger, treasury and vault domains, plus the
          treasury transfer register.
        </p>
      </div>

      <div className="flex" style={{ gap: 6, marginBottom: 16 }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "8px 13px",
                borderRadius: 10,
                border: `1px solid ${active ? "rgba(34,211,238,0.3)" : "rgba(148,163,184,0.14)"}`,
                background: active ? "rgba(34,211,238,0.08)" : "transparent",
                color: active ? "#fff" : "#aab3c5",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab !== "transfers" ? (
        <Card className="p-5">
          <div className="flex items-center gap-2" style={{ marginBottom: 16 }}>
            <input
              className="input-base mono"
              style={{ maxWidth: 360 }}
              placeholder="Enter account ID (e.g. acc-001 / trs-001 / vlt-001)"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && lookup()}
            />
            <Button onClick={lookup} disabled={loading}>
              {loading ? <Spinner /> : <Search size={15} />}
              Lookup
            </Button>
          </div>

          {error && <ErrorNote msg={error} />}

          {rows && (
            <div>
              <div className="flex items-center gap-2" style={{ marginBottom: 10 }}>
                <Wallet size={15} color="#22d3ee" />
                <span style={{ fontWeight: 600 }}>Balances for</span>
                <span className="mono" style={{ fontSize: 12, color: "#9fb0c9" }}>
                  {accountId}
                </span>
                <Badge tone="cyan">{rows.length} row(s)</Badge>
              </div>
              {rows.length === 0 ? (
                <Empty text="No balances found for this account." />
              ) : (
                <Table rows={rows} />
              )}
            </div>
          )}

          {!rows && !error && (
            <Empty text="Enter an account ID and press Lookup to fetch projected balances." />
          )}
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between" style={{ marginBottom: 14 }}>
            <div className="flex items-center gap-2">
              <ArrowLeftRight size={16} color="#a78bfa" />
              <span style={{ fontWeight: 600 }}>Treasury Transfer Register</span>
              {transfers && <Badge tone="violet">{transfers.length}</Badge>}
            </div>
            <Button variant="ghost" onClick={loadTransfers} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>

          {error && <ErrorNote msg={error} />}

          {transfers && transfers.length === 0 && <Empty text="No transfers recorded yet." />}
          {transfers && transfers.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ color: "#7c879b", textAlign: "left" }}>
                    <Th>Transfer</Th>
                    <Th>From</Th>
                    <Th>To</Th>
                    <Th>Amount</Th>
                    <Th>Status</Th>
                    <Th>Created</Th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((t) => (
                    <tr key={t.id} style={{ borderTop: "1px solid rgba(148,163,184,0.1)" }}>
                      <Td className="mono">{truncate(t.id, 12)}</Td>
                      <Td className="mono">{truncate(t.from_account_id, 12)}</Td>
                      <Td className="mono">{truncate(t.to_account_id, 12)}</Td>
                      <Td>{fmtMoney(t.amount, t.currency)}</Td>
                      <Td>
                        <StatusBadge status={t.status} />
                      </Td>
                      <Td style={{ color: "#7c879b" }}>{fmtTime(t.created_at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || "").toUpperCase();
  const tone =
    s === "SETTLED" || s === "COMPLETED"
      ? "green"
      : s === "APPROVED"
      ? "cyan"
      : s === "INITIATED" || s === "PENDING"
      ? "amber"
      : s === "CANCELLED" || s === "FAILED"
      ? "red"
      : "neutral";
  return <Badge tone={tone}>{s}</Badge>;
}

function Table({ rows }: { rows: BalanceRow[] }) {
  const cols = Object.keys(rows[0]);
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr style={{ color: "#7c879b", textAlign: "left" }}>
            {cols.map((c) => (
              <Th key={c}>{c}</Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ borderTop: "1px solid rgba(148,163,184,0.1)" }}>
              {cols.map((c) => (
                <Td key={c} className="mono">
                  {formatCell(r[c])}
                </Td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatCell(v: any): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return fmtNum(v);
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th
      style={{
        padding: "8px 10px",
        fontSize: 11,
        textTransform: "uppercase",
        letterSpacing: 0.5,
        fontWeight: 600,
      }}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <td style={{ padding: "9px 10px", color: "#cbd5e1", verticalAlign: "top", ...style }} className={className}>
      {children}
    </td>
  );
}

function ErrorNote({ msg }: { msg: string }) {
  return (
    <div
      style={{
        fontSize: 12.5,
        color: "#fca5a5",
        background: "rgba(239,68,68,0.08)",
        border: "1px solid rgba(239,68,68,0.3)",
        borderRadius: 9,
        padding: "9px 11px",
        marginBottom: 12,
      }}
    >
      {msg.includes("relation") || msg.includes("does not exist")
        ? "Database not reachable or schema not migrated. Start PostgreSQL and run migrations."
        : msg}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div
      style={{
        border: "1px dashed rgba(148,163,184,0.2)",
        borderRadius: 12,
        padding: "34px 20px",
        textAlign: "center",
        color: "#64748b",
        fontSize: 13,
      }}
    >
      {text}
    </div>
  );
}
