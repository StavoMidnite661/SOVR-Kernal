import { motion, AnimatePresence } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import type { ToastTone } from "../lib/types";

export function Card({
  children,
  className = "",
  hover = false,
  style,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  style?: CSSProperties;
  onClick?: () => void;
}) {
  return (
    <div className={`glass ${hover ? "glass-hover" : ""} ${className}`} style={style} onClick={onClick}>
      {children}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled,
  type,
  title,
  style,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
  style?: CSSProperties;
}) {
  return (
    <button
      type={type ?? "button"}
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={style}
      className={`btn ${variant === "primary" ? "btn-primary" : "btn-ghost"}`}
    >
      {children}
    </button>
  );
}

type Tone = "neutral" | "cyan" | "violet" | "green" | "amber" | "red";
const TONES: Record<Tone, CSSProperties> = {
  neutral: { color: "#cbd5e1", borderColor: "rgba(148,163,184,0.25)" },
  cyan: { color: "#67e8f9", borderColor: "rgba(34,211,238,0.4)", background: "rgba(34,211,238,0.08)" },
  violet: { color: "#c4b5fd", borderColor: "rgba(167,139,250,0.4)", background: "rgba(167,139,250,0.08)" },
  green: { color: "#86efac", borderColor: "rgba(34,197,94,0.4)", background: "rgba(34,197,94,0.08)" },
  amber: { color: "#fcd34d", borderColor: "rgba(245,158,11,0.4)", background: "rgba(245,158,11,0.08)" },
  red: { color: "#fca5a5", borderColor: "rgba(239,68,68,0.4)", background: "rgba(239,68,68,0.08)" },
};

export function Badge({
  children,
  tone = "neutral",
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  style?: CSSProperties;
}) {
  return (
    <span className="chip" style={{ ...TONES[tone], ...style }}>
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone = "cyan",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "cyan" | "violet" | "green" | "amber";
}) {
  const accent: Record<string, string> = {
    cyan: "#22d3ee",
    violet: "#a78bfa",
    green: "#4ade80",
    amber: "#fbbf24",
  };
  return (
    <Card hover className="p-4">
      <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold" style={{ color: accent[tone] }}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </Card>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderWidth: 2,
        borderStyle: "solid",
        borderColor: "rgba(255,255,255,0.25)",
        borderTopColor: "#22d3ee",
        borderRadius: "50%",
        display: "inline-block",
        animation: "spin 0.7s linear infinite",
      }}
    />
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  mono,
  required,
  help,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  mono?: boolean;
  required?: boolean;
  help?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-300">
        {label}
        {required && <span style={{ color: "#fca5a5" }}> *</span>}
      </span>
      <input
        className={`input-base ${mono ? "mono" : ""} mt-1`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {help && <span className="text-[11px] text-slate-500 mt-1 block">{help}</span>}
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  placeholder,
  required,
  help,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  help?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-300">
        {label}
        {required && <span style={{ color: "#fca5a5" }}> *</span>}
      </span>
      <input
        type="number"
        className="input-base mt-1 mono"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {help && <span className="text-[11px] text-slate-500 mt-1 block">{help}</span>}
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-300">
        {label}
        {required && <span style={{ color: "#fca5a5" }}> *</span>}
      </span>
      <select className="input-base mt-1" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(2,4,12,0.65)",
              backdropFilter: "blur(4px)",
              zIndex: 50,
            }}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            style={{
              position: "fixed",
              zIndex: 51,
              left: "50%",
              top: "50%",
              transform: "translate(-50%,-50%)",
              width: "min(460px, 92vw)",
            }}
          >
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="text-lg font-semibold">{title}</div>
                <button onClick={onClose} className="btn btn-ghost" style={{ padding: "4px 10px" }}>
                  ✕
                </button>
              </div>
              {children}
            </Card>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function ToastHost({
  toasts,
  onDismiss,
}: {
  toasts: { id: number; msg: string; tone: ToastTone }[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        bottom: 22,
        right: 22,
        zIndex: 80,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        maxWidth: 360,
      }}
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const color =
            t.tone === "error" ? "#fca5a5" : t.tone === "success" ? "#86efac" : "#67e8f9";
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              onClick={() => onDismiss(t.id)}
              className="glass"
              style={{
                padding: "11px 14px",
                cursor: "pointer",
                borderLeft: `3px solid ${color}`,
                fontSize: 13,
              }}
            >
              {t.msg}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
