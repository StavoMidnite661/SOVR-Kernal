import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Send, Plus, Trash2, CheckCircle2, XCircle, Scale, Landmark, Shield, Users, KeyRound } from "lucide-react";
import { useApp } from "../App";
import {
  COMMANDS,
  commandsByDomain,
  type CommandDef,
  type FieldDef,
  type Domain,
} from "../lib/commands";
import { sendCommand } from "../lib/api";
import type { CommandResponse, DomainEvent, HistoryEntry } from "../lib/types";
import { Card, Button, Badge, Spinner, TextField, NumberField, SelectField } from "../components/ui";
import { truncate, fmtTime } from "../lib/format";

const DOMAIN_ICON: Record<Domain, any> = {
  ledger: Scale,
  treasury: Landmark,
  vault: Shield,
  identity: Users,
};

const DOMAIN_TONE: Record<Domain, "cyan" | "violet" | "green" | "amber"> = {
  ledger: "cyan",
  treasury: "violet",
  vault: "green",
  identity: "amber",
};

export function CommandCenter() {
  const { token, actorId, toast, pushHistory } = useApp();
  const [domain, setDomain] = useState<Domain>("ledger");
  const [cmd, setCmd] = useState<CommandDef>(commandsByDomain("ledger")[0]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [postings, setPostings] = useState<Record<string, string>[]>([]);
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<CommandResponse | null>(null);

  const domainCommands = useMemo(() => commandsByDomain(domain), [domain]);

  function selectDomain(d: Domain) {
    setDomain(d);
    const first = commandsByDomain(d)[0];
    setCmd(first);
    resetForm(first);
  }

  function resetForm(c: CommandDef) {
    const init: Record<string, string> = {};
    for (const f of c.fields) {
      if (f.type === "postings") continue;
      init[f.key] = f.default !== undefined ? String(f.default) : "";
    }
    setValues(init);
    setPostings([]);
    setResponse(null);
  }

  function selectCommand(c: CommandDef) {
    setCmd(c);
    resetForm(c);
  }

  // Keep the form in sync when the catalog default changes (initial mount).
  useEffect(() => {
    resetForm(cmd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setField(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  function buildPayload(): any {
    const payload: any = {};
    for (const f of cmd.fields) {
      if (f.type === "postings") {
        payload[f.key] = postings.map((p) => ({
          accountId: p.accountId,
          amount: p.amount === "" ? 0 : Number(p.amount),
          direction: p.direction,
        }));
      } else if (f.type === "number") {
        payload[f.key] = values[f.key] === "" ? 0 : Number(values[f.key]);
      } else {
        payload[f.key] = values[f.key];
      }
    }
    return payload;
  }

  async function execute() {
    if (!token) {
      toast("Connect with an identity secret first", "error");
      return;
    }
    const payload = buildPayload();
    setBusy(true);
    setResponse(null);
    try {
      const res = await sendCommand(
        {
          id: crypto.randomUUID(),
          name: cmd.name,
          domain: cmd.domain,
          actorId: actorId ?? "anonymous",
          timestamp: new Date().toISOString(),
          payload,
        },
        token
      );
      setResponse(res.data ?? null);
      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        ts: new Date().toISOString(),
        name: cmd.name,
        domain: cmd.domain,
        success: res.ok && res.data?.success !== false,
        status: res.status,
        error: res.data?.error?.message,
        events: res.data?.events ?? [],
        raw: res.data,
      };
      pushHistory(entry);
      if (res.ok && res.data?.success) {
        toast(`${cmd.name} executed`, "success");
      } else {
        toast(res.data?.error?.message || `HTTP ${res.status}`, "error");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Header />
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: 18, marginTop: 16 }}>
        {/* Left: domain + command picker */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card className="p-3">
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
              Domain
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {(["ledger", "treasury", "vault", "identity"] as Domain[]).map((d) => {
                const Icon = DOMAIN_ICON[d];
                const active = d === domain;
                return (
                  <button
                    key={d}
                    onClick={() => selectDomain(d)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: `1px solid ${active ? "rgba(34,211,238,0.3)" : "rgba(148,163,184,0.12)"}`,
                      background: active ? "rgba(34,211,238,0.08)" : "transparent",
                      color: active ? "#fff" : "#aab3c5",
                      cursor: "pointer",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    <Icon size={16} />
                    <span style={{ textTransform: "capitalize" }}>{d}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-3">
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
              Commands
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {domainCommands.map((c) => {
                const active = c.name === cmd.name;
                return (
                  <button
                    key={c.name}
                    onClick={() => selectCommand(c)}
                    style={{
                      textAlign: "left",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: `1px solid ${active ? "rgba(167,139,250,0.32)" : "transparent"}`,
                      background: active ? "rgba(167,139,250,0.1)" : "transparent",
                      color: active ? "#fff" : "#aab3c5",
                      cursor: "pointer",
                      fontSize: 12,
                      fontFamily: "ui-monospace, monospace",
                    }}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right: form + response */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card className="p-5">
            <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
              <div className="mono" style={{ fontSize: 14, color: "#e6e9f2" }}>
                {cmd.name}
              </div>
              <Badge tone={DOMAIN_TONE[domain]}>{domain}</Badge>
            </div>
            <p style={{ fontSize: 12.5, color: "#94a3b8", marginBottom: 16 }}>{cmd.summary}</p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: 14,
              }}
            >
              {cmd.fields.map((f) => (
                <FieldRenderer
                  key={f.key}
                  field={f}
                  value={values[f.key] ?? ""}
                  onChange={(v) => setField(f.key, v)}
                  postings={postings}
                  setPostings={setPostings}
                  span={(f.type === "postings") ? 2 : 1}
                />
              ))}
            </div>

            <div className="flex items-center gap-3" style={{ marginTop: 20 }}>
              <Button onClick={execute} disabled={busy}>
                {busy ? <Spinner /> : <Send size={15} />}
                Dispatch Command
              </Button>
              {!token && (
                <span style={{ fontSize: 12, color: "#fcd34d" }}>
                  Connect to dispatch (auth required)
                </span>
              )}
            </div>
          </Card>

          {response && <ResponsePanel response={response} />}
        </div>
      </div>
    </div>
  );
}

function FieldRenderer({
  field,
  value,
  onChange,
  postings,
  setPostings,
  span,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  postings: Record<string, string>[];
  setPostings: Dispatch<SetStateAction<Record<string, string>[]>>;
  span: number;
}) {
  if (field.type === "postings") {
    const subs = field.subfields ?? [];
    return (
      <div style={{ gridColumn: `span ${span}` }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#cbd5e1" }}>
            {field.label}
            {field.required && <span style={{ color: "#fca5a5" }}> *</span>}
          </span>
          <Button
            variant="ghost"
            onClick={() =>
              setPostings((p) => [...p, { accountId: "", amount: "", direction: "DEBIT" }])
            }
          >
            <Plus size={13} /> Add
          </Button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {postings.map((row, i) => (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "1.4fr 1fr 1fr auto",
                gap: 8,
                alignItems: "center",
              }}
            >
              <input
                className="input-base mono"
                placeholder="accountId"
                value={row.accountId ?? ""}
                onChange={(e) =>
                  setPostings((p) => p.map((r, j) => (j === i ? { ...r, accountId: e.target.value } : r)))
                }
              />
              <input
                type="number"
                className="input-base mono"
                placeholder="amount"
                value={row.amount ?? ""}
                onChange={(e) =>
                  setPostings((p) => p.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))
                }
              />
              <select
                className="input-base"
                value={row.direction ?? "DEBIT"}
                onChange={(e) =>
                  setPostings((p) => p.map((r, j) => (j === i ? { ...r, direction: e.target.value } : r)))
                }
              >
                <option>DEBIT</option>
                <option>CREDIT</option>
              </select>
              <button
                onClick={() => setPostings((p) => p.filter((_, j) => j !== i))}
                className="btn btn-ghost"
                style={{ padding: "8px 10px" }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {postings.length === 0 && (
            <div style={{ fontSize: 11.5, color: "#64748b" }}>No postings yet — add at least two.</div>
          )}
        </div>
        {field.help && <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>{field.help}</div>}
      </div>
    );
  }

  return (
    <div style={{ gridColumn: `span ${span}` }}>
      {field.type === "number" ? (
        <NumberField
          label={field.label}
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          required={field.required}
          help={field.help}
        />
      ) : field.type === "select" ? (
        <SelectField
          label={field.label}
          value={value}
          onChange={onChange}
          options={field.options ?? []}
          required={field.required}
        />
      ) : (
        <TextField
          label={field.label}
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          mono
          required={field.required}
          help={field.help}
        />
      )}
    </div>
  );
}

function ResponsePanel({ response }: { response: CommandResponse }) {
  const ok = response.success;
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2" style={{ marginBottom: 12 }}>
        {ok ? (
          <CheckCircle2 size={18} color="#4ade80" />
        ) : (
          <XCircle size={18} color="#fca5a5" />
        )}
        <span style={{ fontWeight: 600, color: ok ? "#86efac" : "#fca5a5" }}>
          {ok ? "Command committed" : "Command rejected"}
        </span>
        {response.commandId && (
          <span className="chip mono" style={{ marginLeft: "auto" }}>
            {truncate(response.commandId, 18)}
          </span>
        )}
      </div>

      {!ok && response.error && (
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
          <span className="mono">{response.error.code}</span> — {response.error.message}
        </div>
      )}

      <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
        Emitted Events ({response.events?.length ?? 0})
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {(response.events ?? []).map((ev: DomainEvent, i: number) => (
          <div
            key={i}
            style={{
              border: "1px solid rgba(148,163,184,0.14)",
              borderRadius: 10,
              padding: "10px 12px",
              background: "rgba(2,6,18,0.4)",
            }}
          >
            <div className="flex items-center gap-2">
              <KeyRound size={13} color="#22d3ee" />
              <span className="mono" style={{ fontSize: 12.5, color: "#e6e9f2" }}>
                {ev.eventType}
              </span>
              <span className="chip mono" style={{ marginLeft: "auto" }}>
                v{ev.version}
              </span>
            </div>
            <div style={{ fontSize: 11, color: "#7c879b", marginTop: 4 }} className="mono">
              agg {truncate(ev.aggregateId, 16)} · v{ev.version}
            </div>
            <pre
              style={{
                margin: "8px 0 0",
                fontSize: 11,
                color: "#9fb0c9",
                background: "rgba(0,0,0,0.35)",
                borderRadius: 8,
                padding: "9px 11px",
                overflowX: "auto",
              }}
            >
              {JSON.stringify(ev.payload, null, 2)}
            </pre>
          </div>
        ))}
        {(response.events ?? []).length === 0 && (
          <div style={{ fontSize: 12, color: "#64748b" }}>No events emitted.</div>
        )}
      </div>
    </Card>
  );
}

function Header() {
  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
        <span className="gradient-text">Command Center</span>
      </h1>
      <p style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0 0" }}>
        Compose and dispatch kernel commands through the validated 4-gate pipeline.
      </p>
    </div>
  );
}
