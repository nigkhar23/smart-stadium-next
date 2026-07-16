/**
 * Presentational building blocks shared by both views.
 *
 * Accessibility is baked in: the top bar emits a real <h1>, decorative glyphs
 * are aria-hidden, the live pill exposes its state via role="status", and the
 * severity ramp colours all clear >= 4.5:1 contrast on the ink base.
 */
import type { DensityStatus, SecurityLevel } from "@/lib/types";

const SEV: Record<string, string> = {
  ok: "#34D399",
  warn: "#FBBF24",
  high: "#FB923C",
  crit: "#FB3B53",
  muted: "#8A9BB4",
};

export function densityColor(status: DensityStatus): string {
  return { Low: SEV.ok, Moderate: SEV.warn, High: SEV.high, Critical: SEV.crit }[status] ?? SEV.muted;
}

export function securityColor(level: SecurityLevel): string {
  return { Green: SEV.ok, Yellow: SEV.warn, Orange: SEV.high, Red: SEV.crit }[level] ?? SEV.muted;
}

export function TopBar({
  eyebrow,
  title,
  subtitle,
  crest,
  live,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  crest: string;
  live: boolean;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-line bg-ink-panel/80 p-5">
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-2 to-brand text-2xl"
        >
          {crest}
        </div>
        <div>
          <p className="font-mono text-[0.66rem] uppercase tracking-[0.28em] text-brand">{eyebrow}</p>
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-ftext">{title}</h1>
          <p className="mt-1 text-sm text-fmuted">{subtitle}</p>
        </div>
      </div>
      <div
        role="status"
        aria-label={`Data status: ${live ? "live" : "offline"}`}
        className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-widest"
        style={{
          borderColor: live ? "rgba(52,211,153,0.4)" : "rgba(138,155,180,0.35)",
          background: live ? "rgba(52,211,153,0.10)" : "rgba(138,155,180,0.08)",
          color: live ? SEV.ok : SEV.muted,
        }}
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: live ? SEV.ok : SEV.muted, animation: live ? "pulse-dot 1.8s infinite" : "none" }}
        />
        {live ? "LIVE" : "OFFLINE"}
      </div>
    </div>
  );
}

export function KpiTile({
  caption,
  value,
  unit,
  foot,
  color,
}: {
  caption: string;
  value: string;
  unit?: string;
  foot?: string;
  color: string;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-ink-line bg-ink-panel/70 p-4"
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <div className="font-mono text-[0.62rem] uppercase tracking-widest text-fmuted">{caption}</div>
      <div className="mt-1 font-display text-3xl font-extrabold text-ftext">
        {value}
        {unit ? <span className="ml-1 text-base text-fmuted">{unit}</span> : null}
      </div>
      {foot ? <div className="text-sm text-fmuted">{foot}</div> : null}
    </div>
  );
}

export function Meter({
  name,
  sub,
  valueText,
  pct,
  color,
}: {
  name: string;
  sub: string;
  valueText: string;
  pct: number;
  color: string;
}) {
  const fill = Math.max(0, Math.min(100, pct));
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <div className="text-sm font-bold text-ftext">
          {name}
          {sub ? <span className="ml-2 text-xs font-medium text-fmuted">{sub}</span> : null}
        </div>
        <div className="font-mono text-sm font-bold" style={{ color }}>
          {valueText}
        </div>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-white/10"
        role="meter"
        aria-valuenow={Math.round(fill)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${name}: ${valueText}`}
      >
        <div className="h-full rounded-full" style={{ width: `${fill}%`, background: color }} />
      </div>
    </div>
  );
}
