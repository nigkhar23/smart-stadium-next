/**
 * Stateful stadium telemetry simulator (data layer).
 *
 * Pure logic: no React, no AI imports. Produces realistic, evolving snapshots so
 * the whole app is demonstrable with no external feed. A seedable RNG makes runs
 * reproducible for tests and scripted demos.
 */
import {
  type DensityStatus,
  type Snapshot,
  SECURITY_LEVELS,
  type SecurityLevel,
} from "./types";

const GATES = ["Gate A", "Gate B", "Gate C", "Gate D"];
const STANDS = [
  "Main Concourse Grill",
  "Craft Beer & Snacks",
  "International Food Court",
  "Family Fan Zone Kiosk",
];

/** Deterministic status banding — one source of truth (also used by ingestion). */
export function densityStatusForPct(pct: number): DensityStatus {
  if (pct <= 40) return "Low";
  if (pct <= 70) return "Moderate";
  if (pct <= 90) return "High";
  return "Critical";
}

/** A tiny seeded PRNG (mulberry32) — drives fake telemetry only, never security. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimulatorOptions {
  seed?: number;
}

export class StadiumSimulator {
  private rand: () => number;
  private tick = 0;
  private densities: Record<string, number> = {};
  private waits: Record<string, number> = {};

  constructor(
    public readonly stadiumId: string,
    public readonly stadiumName: string,
    opts: SimulatorOptions = {},
  ) {
    this.rand = mulberry32(opts.seed ?? Math.floor(Math.random() * 1e9));
    for (const g of GATES) this.densities[g] = 10 + this.rand() * 10;
    for (const s of STANDS) this.waits[s] = 2 + this.rand() * 3;
  }

  private matchStatus(): string {
    const c = this.tick % 100;
    if (c < 30) return "pre-match";
    if (c < 60) return "live";
    if (c < 75) return "halftime";
    if (c < 90) return "live";
    return "post-match";
  }

  next(): Snapshot {
    const status = this.matchStatus();
    const bias =
      status === "pre-match" ? 2.5 : status === "halftime" ? -1.5 : status === "post-match" ? -3.5 : 0;

    const gates = GATES.map((g) => {
      const delta = Math.max(-5, Math.min(5, (this.rand() - 0.5) * 6 + bias));
      this.densities[g] = Math.max(0, Math.min(100, this.densities[g] + delta));
      const pct = Math.round(this.densities[g]);
      return {
        gateId: g,
        crowdDensityPct: pct,
        densityStatus: densityStatusForPct(pct),
        entriesLast5min: Math.max(0, Math.round((pct / 100) * 800 * (0.9 + this.rand() * 0.2))),
      };
    });

    const concessions = STANDS.map((s, i) => {
      const target = gates[i].crowdDensityPct * 0.25 + 0.5 + (status === "halftime" ? 8 : 0);
      const change = Math.max(-2, Math.min(2, (target - this.waits[s]) * 0.4 + (this.rand() - 0.5)));
      this.waits[s] = Math.max(0.5, Math.round((this.waits[s] + change) * 10) / 10);
      return {
        standName: s,
        avgWaitTimeMin: this.waits[s],
        queueLength: Math.max(0, Math.round(this.waits[s] * 1.8)),
        status: this.waits[s] >= 15 ? "High Demand" : "Open",
      };
    });

    const level: SecurityLevel = pickWeighted(this.rand(), SECURITY_LEVELS, [0.85, 0.1, 0.04, 0.01]);
    this.tick += 1;

    return {
      timestamp: new Date().toISOString(),
      stadiumId: this.stadiumId,
      stadiumName: this.stadiumName,
      matchStatus: status,
      gates,
      concessions,
      security: {
        alertLevel: level,
        activeIncidents: level === "Green" ? 0 : Math.ceil(this.rand() * 4),
        notes: level === "Green" ? "Routine monitoring" : `Attention at ${GATES[Math.floor(this.rand() * 4)]}`,
      },
    };
  }
}

function pickWeighted<T>(r: number, items: readonly T[], weights: number[]): T {
  let acc = 0;
  for (let i = 0; i < items.length; i += 1) {
    acc += weights[i];
    if (r <= acc) return items[i];
  }
  return items[items.length - 1];
}
