import { Activity, Wifi, WifiOff, UserCircle2, LogOut } from "lucide-react";
import type { HealthResponse } from "../lib/types";
import { Badge, Button } from "./ui";

export function Topbar({
  health,
  actorId,
  token,
  onConnect,
  onDisconnect,
}: {
  health: HealthResponse | null;
  actorId: string | null;
  token: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  const online = !!health && health.status === "OK";
  const authEnabled = health?.auth === "enabled";

  return (
    <header
      style={{
        height: 60,
        flexShrink: 0,
        borderBottom: "1px solid rgba(148,163,184,0.12)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 22px",
        background: "rgba(2,6,18,0.35)",
        backdropFilter: "blur(10px)",
      }}
    >
      <div className="flex items-center gap-3">
        <Activity size={18} color="#22d3ee" />
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>
          <span className="gradient-text">SOVR Kernel</span>
          <span style={{ color: "#64748b", fontWeight: 400, marginLeft: 8 }}>HTTP Runtime Substrate</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="chip" style={{ gap: 7 }}>
          {online ? (
            <Wifi size={13} color="#4ade80" />
          ) : (
            <WifiOff size={13} color="#fca5a5" />
          )}
          {online ? "ONLINE" : "OFFLINE"}
        </span>

        <Badge tone={authEnabled ? "green" : "amber"}>
          AUTH {authEnabled ? "ENABLED" : "DISABLED"}
        </Badge>

        {token ? (
          <span className="chip" style={{ gap: 7 }}>
            <UserCircle2 size={15} color="#a78bfa" />
            <span className="mono" style={{ fontSize: 11 }}>
              {actorId}
            </span>
            <button
              onClick={onDisconnect}
              title="Disconnect"
              style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: 0, display: "flex" }}
            >
              <LogOut size={13} />
            </button>
          </span>
        ) : (
          <Button onClick={onConnect}>Connect</Button>
        )}
      </div>
    </header>
  );
}
