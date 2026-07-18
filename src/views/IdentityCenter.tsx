import { useState } from "react";
import { Users, KeyRound, Plus, ShieldCheck, UserPlus, Award, Ban } from "lucide-react";
import { useApp } from "../App";
import { COMMANDS, type CommandDef } from "../lib/commands";
import { sendCommand, issueSecret } from "../lib/api";
import type { HistoryEntry } from "../lib/types";
import { Card, Button, Badge, Spinner, TextField, SelectField } from "../components/ui";
import { truncate } from "../lib/format";

const IDENTITY_COMMANDS = COMMANDS.filter((c) => c.domain === "identity");

export function IdentityCenter() {
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          <span className="gradient-text">Identity & Access</span>
        </h1>
        <p style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0 0" }}>
          Manage actors, capabilities and trust tiers, and issue signed API secrets for new
          identities.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 360px) 1fr", gap: 18 }}>
        <IssueSecretPanel />
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {IDENTITY_COMMANDS.map((c) => (
            <IdentityCommandCard key={c.name} cmd={c} />
          ))}
        </div>
      </div>
    </div>
  );
}

function IssueSecretPanel() {
  const { token, actorId, toast } = useApp();
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ actorId: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function issue() {
    if (!token) {
      toast("Connect as admin first", "error");
      return;
    }
    if (!target.trim()) {
      toast("Enter a target actor ID", "error");
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    const res = await issueSecret(target.trim(), token);
    setBusy(false);
    if (res.ok && res.data) {
      setResult(res.data);
      toast(`Secret issued for ${res.data.actorId}`, "success");
    } else {
      setError(res.data?.error || `HTTP ${res.status}`);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2" style={{ marginBottom: 4 }}>
        <KeyRound size={17} color="#a78bfa" />
        <span style={{ fontWeight: 600 }}>Issue API Secret</span>
        <Badge tone="amber" style={{ marginLeft: "auto" }}>
          admin
        </Badge>
      </div>
      <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 14 }}>
        Requires the <span className="mono">*</span> capability. The secret is stored hashed
        (scrypt) and shown only once.
      </p>

      <TextField label="Target Actor ID" value={target} onChange={setTarget} placeholder="ops-01" mono />
      <div style={{ marginTop: 12 }}>
        <Button onClick={issue} disabled={busy || !token}>
          {busy ? <Spinner /> : <Plus size={15} />}
          Issue Secret
        </Button>
      </div>

      {error && (
        <div
          style={{
            marginTop: 12,
            fontSize: 12.5,
            color: "#fca5a5",
            background: "rgba(239,68,68,0.08)",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: 9,
            padding: "9px 11px",
          }}
        >
          {error}
        </div>
      )}

      {result && (
        <div
          style={{
            marginTop: 12,
            background: "rgba(34,197,94,0.07)",
            border: "1px solid rgba(34,197,94,0.3)",
            borderRadius: 9,
            padding: "11px 12px",
          }}
        >
          <div style={{ fontSize: 11, color: "#86efac", textTransform: "uppercase", letterSpacing: 0.5 }}>
            One-time secret for {result.actorId}
          </div>
          <div className="mono" style={{ fontSize: 13, color: "#e6e9f2", marginTop: 4, wordBreak: "break-all" }}>
            {result.secret}
          </div>
        </div>
      )}
    </Card>
  );
}

function IdentityCommandCard({ cmd }: { cmd: CommandDef }) {
  const { token, actorId, toast, pushHistory } = useApp();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const icon =
    cmd.name === "identity.account.create"
      ? UserPlus
      : cmd.name === "identity.capability.grant"
      ? ShieldCheck
      : cmd.name === "identity.trust_tier.upgrade"
      ? Award
      : Ban;
  const Icon = icon;

  function setField(k: string, v: string) {
    setValues((p) => ({ ...p, [k]: v }));
  }

  function buildPayload(): any {
    const p: any = {};
    for (const f of cmd.fields) {
      p[f.key] = f.type === "select" ? values[f.key] : values[f.key];
    }
    return p;
  }

  async function run() {
    if (!token) {
      toast("Connect first to dispatch", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await sendCommand(
        {
          id: crypto.randomUUID(),
          name: cmd.name,
          domain: cmd.domain,
          actorId: actorId ?? "anonymous",
          timestamp: new Date().toISOString(),
          payload: buildPayload(),
        },
        token
      );
      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        ts: new Date().toISOString(),
        name: cmd.name,
        domain: cmd.domain,
        success: res.ok && res.data?.success !== false,
        status: res.status,
        error: res.data?.error?.message,
        events: res.data?.events ?? [],
      };
      pushHistory(entry);
      if (res.ok && res.data?.success) toast(`${cmd.name} ok`, "success");
      else toast(res.data?.error?.message || `HTTP ${res.status}`, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2" style={{ marginBottom: 2 }}>
        <Icon size={15} color="#a78bfa" />
        <span className="mono" style={{ fontSize: 12.5, color: "#e6e9f2", fontWeight: 600 }}>
          {cmd.name}
        </span>
      </div>
      <p style={{ fontSize: 11.5, color: "#94a3b8", margin: "2px 0 12px" }}>{cmd.summary}</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
        {cmd.fields.map((f) =>
          f.type === "select" ? (
            <SelectField
              key={f.key}
              label={f.label}
              value={values[f.key] ?? ""}
              onChange={(v) => setField(f.key, v)}
              options={f.options ?? []}
              required={f.required}
            />
          ) : (
            <TextField
              key={f.key}
              label={f.label}
              value={values[f.key] ?? ""}
              onChange={(v) => setField(f.key, v)}
              placeholder={f.placeholder}
              mono
              required={f.required}
            />
          )
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <Button onClick={run} disabled={busy || !token}>
          {busy ? <Spinner /> : <Users size={14} />}
          Dispatch
        </Button>
      </div>
    </Card>
  );
}
