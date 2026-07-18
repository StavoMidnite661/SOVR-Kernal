import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sidebar, type ViewKey } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { Modal, Button, TextField, Spinner, ToastHost } from "./components/ui";
import { getHealth, login, loadSession, saveSession, clearSession } from "./lib/api";
import type { HealthResponse, HistoryEntry, ToastTone } from "./lib/types";
import { Dashboard } from "./views/Dashboard";
import { CommandCenter } from "./views/CommandCenter";
import { Explorer } from "./views/Explorer";
import { EventLedger } from "./views/EventLedger";
import { IdentityCenter } from "./views/IdentityCenter";

interface AppContextValue {
  token: string | null;
  actorId: string | null;
  health: HealthResponse | null;
  toast: (msg: string, tone?: ToastTone) => void;
  pushHistory: (e: HistoryEntry) => void;
  history: HistoryEntry[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within App");
  return ctx;
}

export default function App() {
  const initial = loadSession();
  const [token, setToken] = useState<string | null>(initial.token);
  const [actorId, setActorId] = useState<string | null>(initial.actorId);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [view, setView] = useState<ViewKey>("dashboard");
  const [connectOpen, setConnectOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [toasts, setToasts] = useState<{ id: number; msg: string; tone: ToastTone }[]>([]);
  const toastId = useRef(1);

  function toast(msg: string, tone: ToastTone = "info") {
    const id = toastId.current++;
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }

  function pushHistory(e: HistoryEntry) {
    setHistory((h) => [e, ...h].slice(0, 100));
  }

  // Health polling
  useEffect(() => {
    let alive = true;
    async function tick() {
      const h = await getHealth();
      if (alive) setHealth(h);
    }
    tick();
    const iv = setInterval(tick, 15000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, []);

  async function connect(
    actor: string,
    secret: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await login(actor, secret);
    if (res.ok && res.data?.token) {
      saveSession(res.data.token, actor);
      setToken(res.data.token);
      setActorId(actor);
      return { ok: true };
    }
    return {
      ok: false,
      error: res.data?.error || `HTTP ${res.status || "network error"}`,
    };
  }

  function disconnect() {
    clearSession();
    setToken(null);
    setActorId(null);
    toast("Disconnected", "info");
  }

  const ctxValue: AppContextValue = { token, actorId, health, toast, pushHistory, history };

  return (
    <AppContext.Provider value={ctxValue}>
      <div style={{ display: "flex", height: "100%", overflow: "hidden" }}>
        <Sidebar active={view} onNavigate={setView} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <Topbar
            health={health}
            actorId={actorId}
            token={token}
            onConnect={() => setConnectOpen(true)}
            onDisconnect={disconnect}
          />
          <main style={{ flex: 1, overflowY: "auto", padding: "22px 26px 60px" }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
                {view === "dashboard" && <Dashboard onNavigate={setView} />}
                {view === "command-center" && <CommandCenter />}
                {view === "explorer" && <Explorer />}
                {view === "event-ledger" && <EventLedger />}
                {view === "identity" && <IdentityCenter />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <ConnectModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        onConnect={connect}
        onSuccess={() => {
          setConnectOpen(false);
          toast("Connected — token acquired", "success");
        }}
      />

      <ToastHost toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </AppContext.Provider>
  );
}

function ConnectModal({
  open,
  onClose,
  onConnect,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onConnect: (actor: string, secret: string) => Promise<{ ok: boolean; error?: string }>;
  onSuccess: () => void;
}) {
  const [actor, setActor] = useState("admin");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await onConnect(actor.trim(), secret);
    setBusy(false);
    if (res.ok) {
      setSecret("");
      onSuccess();
    } else {
      setError(res.error ?? "Authentication failed");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Connect to Kernel">
      <p style={{ fontSize: 12.5, color: "#94a3b8", marginTop: -6, marginBottom: 14 }}>
        Authenticate with an identity secret to obtain a signed bearer token. Tokens are
        HMAC-signed with <span className="mono">SOVR_SIGNING_SECRET</span>.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <TextField label="Actor ID" value={actor} onChange={setActor} placeholder="admin" mono />
        <TextField
          label="Secret"
          value={secret}
          onChange={setSecret}
          placeholder="••••••••"
          mono
        />
        {error && (
          <div
            style={{
              fontSize: 12.5,
              color: "#fca5a5",
              background: "rgba(239,68,68,0.08)",
              border: "1px solid rgba(239,68,68,0.3)",
              borderRadius: 9,
              padding: "8px 10px",
            }}
          >
            {error}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !actor || !secret}>
            {busy ? <Spinner /> : "Authenticate"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
