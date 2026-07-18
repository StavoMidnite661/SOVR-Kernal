import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ShieldCheck,
  TerminalSquare,
  Wallet,
  ScrollText,
  ArrowRight,
  Zap,
} from "lucide-react";
import { useApp } from "../App";
import type { ViewKey } from "../components/Sidebar";
import { getEvents, getTransfers } from "../lib/api";
import type { EventEnvelope, TransferRow } from "../lib/types";
import { Card, Button, Stat, Badge, Spinner } from "../components/ui";
import { fmtTime, truncate, fmtMoney } from "../lib/format";

export function Dashboard({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const { health, token, toast } = useApp();
  const [events, setEvents] = useState<EventEnvelope[] | null>(null);
  const [transfers, setTransfers] = useState<TransferRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const [e, t] = await Promise.all([getEvents({ limit: 8 }), getTransfers(8)]);
    setLoading(false);
    if (e.ok) setEvents(e.data ?? []);
    if (t.ok) setTransfers(t.data ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const online = !!health && health.status === "OK";
  const authEnabled = health?.auth === "enabled";

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, letterSpacing: -0.4 }}>
            <span className="gradient-text">SOVR Kernel</span>
          </h1>
          <p style={{ fontSize: 13.5, color: "#94a3b8", margin: "6px 0 0" }}>
            Event-sourced financial kernel · command validation · hash-chained event store
          </p>
        </div>
        {!token && (
          <Button onClick={() => toast("Use Connect in the top bar", "info")} variant="ghost">
            <ShieldCheck size={15} /> Authenticate to dispatch
          </Button>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 14,
          marginTop: 20,
        }}
      >
        <Stat
          label="System"
          value={
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Activity size={20} color={online ? "#4ade80" : "#fca5a5"} />
              {online ? "ONLINE" : "OFFLINE"}
            </span>
          }
          sub={health?.subsystem ?? "checking…"}
          tone="green"
        />
        <Stat
          label="Authentication"
          value={authEnabled ? "ENABLED" : "DISABLED"}
          sub="HMAC-signed bearer tokens"
          tone={authEnabled ? "cyan" : "amber"}
        />
        <Stat
          label="Events Logged"
          value={loading ? "…" : events ? events.length : "—"}
          sub="recent window (limit 8)"
          tone="violet"
        />
        <Stat
          label="Transfers"
          value={loading ? "…" : transfers ? transfers.length : "—"}
          sub="recent register"
          tone="amber"
        />
      </div>

      <div style={{ marginTop: 22 }}>
        <div
          style={{
            fontSize: 12,
            textTransform: "uppercase",
            letterSpacing: 1,
            color: "#7c879b",
            marginBottom: 10,
          }}
        >
          Quick Actions
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px,1fr))", gap: 14 }}>
          <ActionCard
            icon={<TerminalSquare size={18} color="#22d3ee" />}
            title="Command Center"
            desc="Compose & dispatch any of the 18 kernel commands."
            onClick={() => onNavigate("command-center")}
          />
          <ActionCard
            icon={<Wallet size={18} color="#4ade80" />}
            title="Balance Explorer"
            desc="Inspect ledger, treasury and vault projections."
            onClick={() => onNavigate("explorer")}
          />
          <ActionCard
            icon={<ScrollText size={18} color="#a78bfa" />}
            title="Event Ledger"
            desc="Audit the cryptographic, hash-chained event log."
            onClick={() => onNavigate("event-ledger")}
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 18 }}>
        <Card className="p-4">
          <SectionHead icon={<Zap size={15} color="#22d3ee" />} title="Recent Events" count={events?.length} />
          {events === null && loading && (
            <div style={{ padding: 20, textAlign: "center" }}>
              <Spinner />
            </div>
          )}
          {events && events.length === 0 && <Empty text="No events yet." />}
          {events && events.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 6 }}>
              {events.map((e) => (
                <div
                  key={e.event_id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 12,
                    borderBottom: "1px solid rgba(148,163,184,0.08)",
                    paddingBottom: 7,
                  }}
                >
                  <span className="mono" style={{ color: "#e6e9f2", fontWeight: 600 }}>
                    {e.event_type}
                  </span>
                  <Badge tone="violet">{e.domain}</Badge>
                  <span style={{ color: "#64748b", marginLeft: "auto" }}>{fmtTime(e.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <SectionHead icon={<ArrowRight size={15} color="#fbbf24" />} title="Recent Transfers" count={transfers?.length} />
          {transfers === null && loading && (
            <div style={{ padding: 20, textAlign: "center" }}>
              <Spinner />
            </div>
          )}
          {transfers && transfers.length === 0 && <Empty text="No transfers yet." />}
          {transfers && transfers.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 6 }}>
              {transfers.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 12,
                    borderBottom: "1px solid rgba(148,163,184,0.08)",
                    paddingBottom: 7,
                  }}
                >
                  <span className="mono" style={{ color: "#e6e9f2" }}>
                    {truncate(t.from_account_id, 8)} → {truncate(t.to_account_id, 8)}
                  </span>
                  <span style={{ color: "#9fb0c9", marginLeft: "auto" }}>{fmtMoney(t.amount, t.currency)}</span>
                  <Badge tone="neutral">{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function SectionHead({ icon, title, count }: { icon: ReactNode; title: string; count?: number }) {
  return (
    <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
      {icon}
      <span style={{ fontWeight: 600 }}>{title}</span>
      {count !== undefined && <Badge tone="cyan">{count}</Badge>}
    </div>
  );
}

function ActionCard({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <Card hover className="p-4" style={{ cursor: "pointer" }} onClick={onClick}>
      <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
        {icon}
        <span style={{ fontWeight: 600 }}>{title}</span>
        <ArrowRight size={15} color="#64748b" style={{ marginLeft: "auto" }} />
      </div>
      <div style={{ fontSize: 12, color: "#94a3b8" }}>{desc}</div>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div
      style={{
        border: "1px dashed rgba(148,163,184,0.2)",
        borderRadius: 12,
        padding: "22px 16px",
        textAlign: "center",
        color: "#64748b",
        fontSize: 12.5,
        marginTop: 8,
      }}
    >
      {text}
    </div>
  );
}
