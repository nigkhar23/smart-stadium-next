"use client";

import { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from "recharts";
import { StadiumSimulator } from "@/lib/simulator";
import type { FanAnswer, OpsAlert, Snapshot } from "@/lib/types";
import { KpiTile, Meter, TopBar, densityColor, securityColor } from "@/components/ui";

const STADIA = [
  { id: "metlife", name: "MetLife Stadium" },
  { id: "azteca", name: "Estadio Azteca" },
  { id: "bcplace", name: "BC Place" },
];

const STARTERS = [
  "Which gate is least crowded right now?",
  "I'm hungry and in a hurry — where should I go?",
  "Is it safe in the stadium right now?",
];

type ChatTurn = { role: "user"; text: string } | { role: "assistant"; data: FanAnswer };

// Languages written right-to-left; used to set dir on multilingual answers so RTL
// scripts (Arabic, Hebrew, Farsi, Urdu) render and align correctly (WCAG 3.1.2).
const RTL_LANGS = new Set(["ar", "he", "fa", "ur"]);
function dirForLang(lang?: string): "rtl" | "ltr" {
  const base = (lang ?? "").toLowerCase().split("-")[0];
  return RTL_LANGS.has(base) ? "rtl" : "ltr";
}

export default function Home() {
  const [stadiumIdx, setStadiumIdx] = useState(0);
  const [view, setView] = useState<"fan" | "ops">("fan");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  // One simulator per stadium, created lazily and memoised.
  const sims = useMemo(
    () => STADIA.map((s) => new StadiumSimulator(s.id, s.name, { seed: 42 })),
    [],
  );

  function refresh() {
    setSnapshot(sims[stadiumIdx].next());
  }

  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-8">
      <TopBar
        eyebrow="FIFA World Cup 2026"
        title="Smart Stadium"
        subtitle="Multilingual fan assistant + operations command center over live telemetry"
        crest="⚽"
        live={snapshot !== null}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-fmuted">
          <span>Venue</span>
          <select
            value={stadiumIdx}
            onChange={(e) => {
              setStadiumIdx(Number(e.target.value));
              setSnapshot(null);
            }}
            className="rounded-lg border border-ink-line bg-ink-panel2 px-3 py-2 text-ftext"
          >
            {STADIA.map((s, i) => (
              <option key={s.id} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={refresh}
          className="rounded-lg bg-gradient-to-br from-brand-2 to-brand px-4 py-2 font-bold text-ink"
        >
          Refresh Live Data
        </button>

        <div role="tablist" aria-label="View mode" className="ml-auto flex gap-2">
          <ViewTab active={view === "fan"} onClick={() => setView("fan")} label="Fan Assistant" />
          <ViewTab active={view === "ops"} onClick={() => setView("ops")} label="Ops Command Center" />
        </div>
      </div>

      {snapshot === null ? (
        <EmptyState onLoad={refresh} />
      ) : view === "fan" ? (
        <FanView snapshot={snapshot} />
      ) : (
        <OpsView snapshot={snapshot} />
      )}
    </main>
  );
}

function ViewTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-lg px-3 py-2 text-sm font-semibold ${
        active ? "bg-brand text-ink" : "border border-ink-line text-fmuted"
      }`}
    >
      {label}
    </button>
  );
}

function EmptyState({ onLoad }: { onLoad: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-line bg-ink-panel/50 p-10 text-center">
      <div aria-hidden="true" className="text-4xl">
        👋
      </div>
      <h2 className="mt-2 font-display text-xl font-bold uppercase text-ftext">Load the live status</h2>
      <p className="mt-1 text-fmuted">Tap the button to pull the current stadium snapshot, then explore.</p>
      <button onClick={onLoad} className="mt-4 rounded-lg bg-gradient-to-br from-brand-2 to-brand px-4 py-2 font-bold text-ink">
        Refresh Live Data
      </button>
    </div>
  );
}

function FanView({ snapshot }: { snapshot: Snapshot }) {
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(query: string) {
    const q = query.trim();
    if (!q || busy) return;
    setHistory((h) => [...h, { role: "user", text: q }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/fan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, snapshot }),
      });
      const data = (await res.json()) as FanAnswer;
      setHistory((h) => [...h, { role: "assistant", data }]);
    } catch {
      setHistory((h) => [
        ...h,
        {
          role: "assistant",
          data: {
            answer: "Something went wrong reaching the assistant. Please try again.",
            lang: "en",
            reasoning: "",
            recommendation: { type: "none", name: "", reason: "" },
            confidence: "low",
            offline: true,
          },
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Fan assistant" className="rounded-2xl border border-ink-line bg-ink-panel/60 p-5">
      <h2 className="mb-3 font-display text-lg font-bold uppercase text-ftext">Matchday Guide</h2>

      {history.length === 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {STARTERS.map((s) => (
            <button
              key={s}
              onClick={() => ask(s)}
              className="rounded-full border border-ink-line px-3 py-1.5 text-sm text-ftext hover:border-brand"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <ul className="mb-4 space-y-3">
        {history.map((turn, i) => (
          <li key={i}>
            {turn.role === "user" ? (
              <p className="rounded-xl bg-ink-panel2 px-4 py-2 text-ftext">
                <span className="sr-only">You asked: </span>
                {turn.text}
              </p>
            ) : (
              <AssistantBubble data={turn.data} />
            )}
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex gap-2"
      >
        <label htmlFor="fan-input" className="sr-only">
          Ask about gates, food, or wait times
        </label>
        <input
          id="fan-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about gates, food, or wait times…"
          className="flex-1 rounded-lg border border-ink-line bg-ink-panel2 px-3 py-2 text-ftext"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-gradient-to-br from-brand-2 to-brand px-4 py-2 font-bold text-ink disabled:opacity-60"
        >
          {busy ? "…" : "Ask"}
        </button>
      </form>
    </section>
  );
}

function AssistantBubble({ data }: { data: FanAnswer }) {
  // Tag the model-generated prose with its language + direction so multilingual
  // replies read + align correctly and screen readers switch pronunciation
  // (WCAG 3.1.2 / 1.3.2). The confidence/latency footer is English UI chrome,
  // so it stays outside the tagged region.
  const dir = dirForLang(data.lang);
  return (
    <div className="rounded-xl border border-ink-line bg-ink-panel px-4 py-3">
      <div lang={data.lang} dir={dir}>
        <p className="text-ftext">{data.answer}</p>
        {data.recommendation.type !== "none" && (
          <p className="mt-2 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm text-ftext">
            💡 <b>{data.recommendation.name}</b> — {data.recommendation.reason}
          </p>
        )}
        {data.reasoning && (
          <details className="mt-2">
            <summary className="cursor-pointer text-sm text-fmuted">🧠 Why this answer?</summary>
            <p className="mt-1 text-sm text-fmuted">{data.reasoning}</p>
          </details>
        )}
      </div>
      <p className="mt-2 font-mono text-xs text-fmuted">
        🎯 {data.confidence}
        {data.offline ? " · offline" : ""}
        {typeof data.latencyMs === "number" ? ` · ⚡ ${(data.latencyMs / 1000).toFixed(1)}s` : ""}
      </p>
    </div>
  );
}

function OpsView({ snapshot }: { snapshot: Snapshot }) {
  const [alert, setAlert] = useState<OpsAlert | null>(null);
  const [busy, setBusy] = useState(false);

  async function evaluate() {
    setBusy(true);
    try {
      const res = await fetch("/api/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshot }),
      });
      setAlert((await res.json()) as OpsAlert);
    } finally {
      setBusy(false);
    }
  }

  const chartData = snapshot.gates.map((g) => ({
    gate: g.gateId,
    density: g.crowdDensityPct,
    fill: densityColor(g.densityStatus),
  }));

  return (
    <section aria-label="Operations command center" className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {snapshot.gates.map((g) => (
          <KpiTile
            key={g.gateId}
            caption={`${g.gateId} density`}
            value={String(g.crowdDensityPct)}
            unit="%"
            foot={g.densityStatus}
            color={densityColor(g.densityStatus)}
          />
        ))}
      </div>

      <div className="rounded-2xl border border-ink-line bg-ink-panel/60 p-5">
        <h2 className="mb-3 font-display text-lg font-bold uppercase text-ftext">Gate Density</h2>
        {/* The chart is decorative for AT; the same numbers are exposed as text so
            the data is never colour- or vision-dependent (WCAG 1.1.1 / 1.4.1). */}
        <div
          role="img"
          aria-label={`Crowd density by gate: ${snapshot.gates
            .map((g) => `${g.gateId} ${g.crowdDensityPct} percent, ${g.densityStatus}`)
            .join("; ")}.`}
          style={{ width: "100%", height: 220 }}
        >
          <ResponsiveContainer>
            <BarChart data={chartData}>
              <XAxis dataKey="gate" stroke="#8A9BB4" />
              <YAxis domain={[0, 100]} stroke="#8A9BB4" />
              <Bar dataKey="density" radius={[6, 6, 0, 0]}>
                {chartData.map((d) => (
                  <Cell key={d.gate} fill={d.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-ink-line bg-ink-panel/60 p-5">
        <h2 className="mb-3 font-display text-lg font-bold uppercase text-ftext">Concession Wait Times</h2>
        {snapshot.concessions.map((c) => (
          <Meter
            key={c.standName}
            name={c.standName}
            sub={`${c.queueLength} in queue`}
            valueText={`${c.avgWaitTimeMin} min`}
            pct={(c.avgWaitTimeMin / 40) * 100}
            color={c.avgWaitTimeMin >= 25 ? "#FB3B53" : c.avgWaitTimeMin >= 15 ? "#FB923C" : "#34D399"}
          />
        ))}
      </div>

      <div className="rounded-2xl border border-ink-line bg-ink-panel/60 p-5">
        <h2 className="mb-2 font-display text-lg font-bold uppercase text-ftext">Security</h2>
        <p className="text-ftext">
          <span
            className="mr-2 inline-block rounded-full px-2 py-0.5 font-mono text-xs font-bold uppercase"
            style={{ color: securityColor(snapshot.security.alertLevel), border: `1px solid ${securityColor(snapshot.security.alertLevel)}` }}
          >
            {snapshot.security.alertLevel}
          </span>
          {snapshot.security.notes} · {snapshot.security.activeIncidents} incident(s)
        </p>
      </div>

      <div className="rounded-2xl border border-ink-line bg-ink-panel/60 p-5">
        <h2 className="mb-3 font-display text-lg font-bold uppercase text-ftext">Operational Alert Check</h2>
        <button
          onClick={evaluate}
          disabled={busy}
          className="rounded-lg bg-gradient-to-br from-brand-2 to-brand px-4 py-2 font-bold text-ink disabled:opacity-60"
        >
          {busy ? "Analyzing…" : "🤖 Evaluate Stadium Conditions"}
        </button>
        {alert && (
          <div className="mt-4">
            {alert.alertTriggered ? (
              <div
                className="rounded-xl border p-4"
                style={{ borderColor: alert.severity === "critical" ? "#FB3B53" : "#FB923C" }}
              >
                <p className="font-display font-bold uppercase" style={{ color: alert.severity === "critical" ? "#FB3B53" : "#FB923C" }}>
                  🚨 Threshold breach ({alert.severity})
                </p>
                <ul className="mt-2 list-disc pl-5 text-sm text-ftext">
                  {alert.triggers.map((t, i) => (
                    <li key={i}>
                      <b>{t.location}</b>: {t.type.replace("_", " ")} = {t.value} (threshold {t.thresholdBreached})
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-fmuted">🧠 {alert.reasoning}</p>
                <p className="mt-2 text-ftext">{alert.recommendedAction}</p>
              </div>
            ) : (
              <p className="rounded-xl border border-sev-ok/40 bg-sev-ok/10 p-4 text-ftext">
                ✅ Normal operations — no thresholds breached.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
