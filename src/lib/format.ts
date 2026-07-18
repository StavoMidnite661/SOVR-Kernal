export function truncate(s: string | undefined | null, n = 14): string {
  if (!s) return "";
  return s.length > n ? s.slice(0, n) + "…" : s;
}

export function fmtMoney(n: any, currency = "USD"): string {
  const num = typeof n === "number" ? n : parseFloat(n);
  if (Number.isNaN(num)) return String(n ?? "0");
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString("en-US")}`;
  }
}

export function fmtNum(n: any): string {
  const num = typeof n === "number" ? n : parseFloat(n);
  if (Number.isNaN(num)) return String(n ?? "0");
  return new Intl.NumberFormat("en-US").format(num);
}

export function fmtTime(s: string | number | Date): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function fmtHash(s: string | undefined | null): string {
  if (!s) return "—";
  return s.slice(0, 10) + "…" + s.slice(-6);
}
