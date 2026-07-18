import { useEffect, useState } from "react";
import { ScrollText, RefreshCw, Link2 } from "lucide-react";
import { useApp } from "../App";
import { getEvents } from "../lib/api";
import type { EventEnvelope } from "../lib/types";
import { Card, Button, Spinner, Badge, SelectField } from "../components/ui";
import { fmtTime, fmtHash, truncate } from "../lib/format";

const DOMAINS = ["", "ledger", "treasury", "vault", "identity"];

export function EventLedger() {
  const { toast } = useApp();
  const [events, setEvents] = useState<EventEnvelope[] | null>(null);
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await getEvents({ limit: 100, domain: domain || undefined });
    setLoading(false);
    if (res.ok) {
      setEvents(res.data ?? []);
    } else {
      setError(res.data?.error || `HTTP ${res.status}`);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          <span className="gradient-text">Event Ledger</span>
        </h1>
        <p style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0 0" }}>
          The immutable, cryptographic event log. Every event carries a{" "}
          <span className="mono" style={{ fontSize: 11.5 }}>previous_hash</span> linking it to its
          predecessor — tamper-evident by construction.
        </p>
      </div>

      <Card className="p-4" style={{ marginBottom: 16 }}>
        <div className="flex items-center gap-3">
          <div style={{ flex: 1, maxWidth: 220 }}>
            <SelectField
              label="Filter domain"
              value={domain}
              onChange={(v) => setDomain(v)}
              options={DOMAINS}
            />
          </div>
          <Button variant="ghost" onClick={load} disabled={loading} style={{ marginTop: 18 }}>
            {loading ? <Spinner /> : <RefreshCw size={14} />} Refresh
          </Button>
          {events && (
            <Badge tone="cyan" style={{ marginTop: 18 }}>
              {events.length} events
            </Badge>
          )}
        </div>
      </Card>

      {error && (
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
          {error.includes("relation") || error.includes("does not exist")
            ? "Database not reachable or schema not migrated. Start PostgreSQL and run migrations."
            : error}
        </div>
      )}

      {events && events.length === 0 && !error && (
        <Card className="p-10" style={{ textAlign: "center", color: "#64748b" }}>
          No events yet. Dispatch a command from the Command Center to populate the ledger.
        </Card>
      )}

      {events && events.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {events.map((e) => (
            <Card key={e.event_id} hover className="p-4">
              <div className="flex items-center gap-2" style={{ marginBottom: 8 }}>
                <ScrollText size={15} color="#22d3ee" />
                <span className="mono" style={{ fontSize: 13, color: "#e6e9f2", fontWeight: 600 }}>
                  {e.event_type}
                </span>
                <Badge tone="violet">{e.domain}</Badge>
                {e.signature ? (
                  <Badge tone="green">
                    <Link2 size={11} /> signed
                  </Badge>
                ) : (
                  <Badge tone="amber">unsigned</Badge>
                )}
                <span className="chip mono" style={{ marginLeft: "auto" }}>
                  seq #{e.global_sequence}
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 10,
                  fontSize: 11.5,
                }}
              >
                <Field label="Aggregate" value={truncate(e.aggregate_id, 22)} mono />
                <Field label="Actor" value={truncate(e.actor_id, 18)} mono />
                <Field label="Capability" value={e.capability} mono />
                <Field label="Prev Hash" value={fmtHash(e.previous_hash)} mono />
                <Field label="Payload Hash" value={fmtHash(e.payload_hash)} mono />
                <Field label="Time" value={fmtTime(e.created_at)} mono />
              </div>

              <pre
                style={{
                  margin: "10px 0 0",
                  fontSize: 11,
                  color: "#9fb0c9",
                  background: "rgba(0,0,0,0.35)",
                  borderRadius: 8,
                  padding: "9px 11px",
                  overflowX: "auto",
                }}
              >
                {JSON.stringify(e.payload, null, 2)}
              </pre>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div style={{ color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5, fontSize: 10 }}>
        {label}
      </div>
      <div className={`${mono ? "mono" : ""}`} style={{ color: "#cbd5e1", marginTop: 2, wordBreak: "break-all" }}>
        {value}
      </div>
    </div>
  );
}
