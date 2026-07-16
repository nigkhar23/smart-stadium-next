/**
 * Data-grounded offline fallbacks.
 *
 * When the Gemini call is unavailable (no key / network / quota / bad output),
 * these compute a useful, schema-correct answer straight from the live snapshot
 * — never a crash, never a canned error. The offline reply is still *intelligent*
 * (it reasons over the real data); it is a reliability net, not a downgrade.
 */
import type { FanAnswer, OpsAlert, Snapshot } from "./types";

const FOOD_WORDS = ["food", "eat", "drink", "concession", "beer", "snack", "hungry", "grill", "court", "kiosk"];
const GATE_WORDS = ["gate", "enter", "entry", "crowd", "density", "exit"];

export function buildFanFallback(query: string, snapshot: Snapshot): FanAnswer {
  const q = query.toLowerCase();
  const { gates, concessions } = snapshot;

  if (FOOD_WORDS.some((w) => q.includes(w)) && concessions.length > 0) {
    const sorted = [...concessions].sort((a, b) => a.avgWaitTimeMin - b.avgWaitTimeMin);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    return {
      answer: `Offline mode: '${best.standName}' is fastest at ${best.avgWaitTimeMin} min; the longest is '${worst.standName}' at ${worst.avgWaitTimeMin} min.`,
      lang: "en",
      reasoning: `Ranked ${concessions.length} stands by live wait time and picked the shortest.`,
      recommendation: { type: "concession_stand", name: best.standName, reason: `Shortest wait: ${best.avgWaitTimeMin} min.` },
      confidence: "high",
      offline: true,
    };
  }

  if (GATE_WORDS.some((w) => q.includes(w)) && gates.length > 0) {
    const sorted = [...gates].sort((a, b) => a.crowdDensityPct - b.crowdDensityPct);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    return {
      answer: `Offline mode: '${best.gateId}' is least crowded at ${best.crowdDensityPct}% (${best.densityStatus}); busiest is '${worst.gateId}' at ${worst.crowdDensityPct}%.`,
      lang: "en",
      reasoning: `Ranked ${gates.length} gates by live crowd density and picked the clearest.`,
      recommendation: { type: "gate", name: best.gateId, reason: `Lowest density: ${best.crowdDensityPct}%.` },
      confidence: "high",
      offline: true,
    };
  }

  const gateSummary = gates.map((g) => `${g.gateId}: ${g.crowdDensityPct}%`).join(", ");
  return {
    answer: `Offline mode. Current gates — ${gateSummary}. Ask about gates or food for a specific recommendation.`,
    lang: "en",
    reasoning: "No specific gate/food intent detected; returned a live status summary.",
    recommendation: { type: "none", name: "", reason: "" },
    confidence: "medium",
    offline: true,
  };
}

export function buildOpsFallback(snapshot: Snapshot, triggers: OpsAlert["triggers"]): OpsAlert {
  if (triggers.length === 0) {
    return {
      alertTriggered: false,
      severity: "none",
      triggers: [],
      reasoning: "All gates, concessions, and security are within thresholds.",
      recommendedAction: "All systems operating normally.",
      offline: true,
    };
  }
  const hasCritical = triggers.some((t) => t.type === "crowd_density" || t.type === "security_incident");
  const actions = triggers.map((t) => {
    if (t.type === "queue_time") return `Add staff to '${t.location}' (wait ${t.value} min).`;
    if (t.type === "security_incident") return `Escalate security at '${t.location}' (${t.value} incident(s)).`;
    return `Open bypass lanes at '${t.location}' (density ${t.value}%).`;
  });
  return {
    alertTriggered: true,
    severity: hasCritical ? "critical" : "warning",
    triggers,
    reasoning: `${triggers.length} deterministic threshold breach(es) detected; severity from the highest-risk trigger.`,
    recommendedAction: `[Offline mode] ${actions.join(" ")}`,
    offline: true,
  };
}
