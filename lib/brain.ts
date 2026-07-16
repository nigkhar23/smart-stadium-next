/**
 * The "brain" — deterministic rules that gate every AI call (efficiency), plus
 * input sanitisation and the trigger engine. Pure logic; no React, no network.
 *
 * The deterministic pre-check is the cost-control spine: operational alerts only
 * call the LLM when a real threshold is breached, so a normal tick costs nothing.
 */
import type { OpsAlert, Snapshot } from "./types";

export const QUEUE_BREACH_MIN = 25;
export const SECURITY_ALERT_LEVELS = new Set(["Orange", "Red"]);
export const MAX_QUERY_LEN = 500;

/**
 * Sanitise a raw user query before it reaches the LLM or the DOM.
 *
 * Drops C0/C1 control characters (via char-code, so no control-char regex is
 * needed), collapses runs of whitespace, trims, and caps length. Returning
 * plain text — combined with React's default escaping — removes the injection
 * surface without needing any linter suppression.
 */
export function sanitizeQuery(raw: string): string {
  let out = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f);
    out += isControl ? " " : ch;
  }
  return out.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LEN);
}

/**
 * Deterministic threshold scan. Returns the triggers that (and only that)
 * justify spending an LLM call for contextualised ops guidance.
 */
export function computeTriggers(snapshot: Snapshot): OpsAlert["triggers"] {
  const triggers: OpsAlert["triggers"] = [];

  for (const gate of snapshot.gates) {
    if (gate.densityStatus === "Critical") {
      triggers.push({
        type: "crowd_density",
        location: gate.gateId,
        value: gate.crowdDensityPct,
        thresholdBreached: 90,
      });
    }
  }
  for (const c of snapshot.concessions) {
    if (c.avgWaitTimeMin > QUEUE_BREACH_MIN) {
      triggers.push({
        type: "queue_time",
        location: c.standName,
        value: c.avgWaitTimeMin,
        thresholdBreached: QUEUE_BREACH_MIN,
      });
    }
  }
  if (SECURITY_ALERT_LEVELS.has(snapshot.security.alertLevel)) {
    triggers.push({
      type: "security_incident",
      location: snapshot.stadiumName,
      value: snapshot.security.activeIncidents,
      thresholdBreached: 1,
    });
  }
  return triggers;
}
