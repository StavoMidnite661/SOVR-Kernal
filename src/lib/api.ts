import type { HealthResponse } from "./types";

const TOKEN_KEY = "sovr_token";
const ACTOR_KEY = "sovr_actor";

export function loadSession(): { token: string | null; actorId: string | null } {
  if (typeof localStorage === "undefined") return { token: null, actorId: null };
  return {
    token: localStorage.getItem(TOKEN_KEY),
    actorId: localStorage.getItem(ACTOR_KEY),
  };
}

export function saveSession(token: string, actorId: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ACTOR_KEY, actorId);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACTOR_KEY);
}

export interface ApiResult<T = any> {
  ok: boolean;
  status: number;
  data: T;
}

async function request(
  path: string,
  options: RequestInit
): Promise<ApiResult> {
  try {
    const res = await fetch(path, options);
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      /* no body */
    }
    return { ok: res.ok, status: res.status, data };
  } catch (e: any) {
    return { ok: false, status: 0, data: { error: e?.message || "network error" } };
  }
}

function jsonHeaders(token?: string | null): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (token) h["Authorization"] = `Bearer ${token}`;
  return h;
}

export async function getHealth(): Promise<HealthResponse | null> {
  const { data } = await request("/api/health", { method: "GET" });
  return data ?? null;
}

export async function login(
  actorId: string,
  secret: string
): Promise<ApiResult> {
  return request("/api/auth/token", {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ actorId, secret }),
  });
}

export async function issueSecret(
  targetActorId: string,
  token: string | null
): Promise<ApiResult> {
  return request("/api/admin/issue-secret", {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify({ targetActorId }),
  });
}

export async function sendCommand(
  cmd: any,
  token: string | null
): Promise<ApiResult> {
  return request("/api/commands", {
    method: "POST",
    headers: jsonHeaders(token),
    body: JSON.stringify(cmd),
  });
}

export async function getBalance(
  kind: "ledger" | "treasury" | "vault",
  accountId: string
): Promise<ApiResult> {
  return request(
    `/api/${kind}/balances/${encodeURIComponent(accountId)}`,
    { method: "GET" }
  );
}

export async function getEvents(opts?: {
  limit?: number;
  domain?: string;
}): Promise<ApiResult> {
  const params = new URLSearchParams();
  if (opts?.limit) params.set("limit", String(opts.limit));
  if (opts?.domain) params.set("domain", opts.domain);
  const qs = params.toString();
  return request(`/api/events${qs ? "?" + qs : ""}`, { method: "GET" });
}

export async function getTransfers(limit = 100): Promise<ApiResult> {
  return request(`/api/transfers?limit=${limit}`, { method: "GET" });
}
