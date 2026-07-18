import {
  LayoutDashboard,
  TerminalSquare,
  Wallet,
  ScrollText,
  Users,
  Hexagon,
} from "lucide-react";
import { motion } from "motion/react";

export type ViewKey =
  | "dashboard"
  | "command-center"
  | "explorer"
  | "event-ledger"
  | "identity";

const NAV: { key: ViewKey; label: string; icon: any; hint: string }[] = [
  { key: "dashboard", label: "Overview", icon: LayoutDashboard, hint: "System status" },
  { key: "command-center", label: "Command Center", icon: TerminalSquare, hint: "Dispatch commands" },
  { key: "explorer", label: "Balances", icon: Wallet, hint: "Ledger / Treasury / Vault" },
  { key: "event-ledger", label: "Event Ledger", icon: ScrollText, hint: "Hash-chained audit" },
  { key: "identity", label: "Identity", icon: Users, hint: "Actors & capabilities" },
];

export function Sidebar({
  active,
  onNavigate,
}: {
  active: ViewKey;
  onNavigate: (v: ViewKey) => void;
}) {
  return (
    <aside
      style={{
        width: 250,
        flexShrink: 0,
        borderRight: "1px solid rgba(148,163,184,0.12)",
        display: "flex",
        flexDirection: "column",
        padding: "20px 14px",
        background: "rgba(2,6,18,0.45)",
        backdropFilter: "blur(10px)",
      }}
    >
      <div className="flex items-center gap-2.5 px-2 mb-2">
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            display: "grid",
            placeItems: "center",
            background: "linear-gradient(135deg,#0ea5b7,#6d3bbf)",
            boxShadow: "0 8px 24px -10px rgba(34,211,238,0.7)",
          }}
        >
          <Hexagon size={20} color="white" />
        </div>
        <div>
          <div style={{ fontWeight: 700, letterSpacing: 0.5, fontSize: 15 }}>SOVR</div>
          <div style={{ fontSize: 10, color: "#94a3b8", letterSpacing: 1.5 }}>KERNEL CONSOLE</div>
        </div>
      </div>

      <nav style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 4 }}>
        {NAV.map((item) => {
          const isActive = item.key === active;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              style={{
                position: "relative",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: 11,
                padding: "10px 12px",
                borderRadius: 11,
                border: "1px solid transparent",
                cursor: "pointer",
                color: isActive ? "#fff" : "#aab3c5",
                background: isActive ? "rgba(34,211,238,0.10)" : "transparent",
                borderColor: isActive ? "rgba(34,211,238,0.28)" : "transparent",
                transition: "all .15s",
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.04)";
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.background = "transparent";
              }}
            >
              {isActive && (
                <motion.span
                  layoutId="navglow"
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 8,
                    bottom: 8,
                    width: 3,
                    borderRadius: 9,
                    background: "linear-gradient(#22d3ee,#a78bfa)",
                  }}
                />
              )}
              <Icon size={18} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                <div style={{ fontSize: 10.5, color: "#7c879b" }}>{item.hint}</div>
              </div>
            </button>
          );
        })}
      </nav>

      <div style={{ marginTop: "auto", padding: "12px", fontSize: 11, color: "#5b6577" }}>
        <div className="mono">v1.0.0 · RC1</div>
        <div style={{ marginTop: 4 }}>Event-sourced financial kernel</div>
      </div>
    </aside>
  );
}
