import { describe, expect, it } from "vitest";
import { buildFanFallback, buildOpsFallback } from "@/lib/fallbacks";
import { FanAnswerSchema, OpsAlertSchema, type Snapshot } from "@/lib/types";

const snap: Snapshot = {
  timestamp: "2026-07-15T12:00:00Z",
  stadiumId: "metlife",
  stadiumName: "MetLife Stadium",
  matchStatus: "live",
  gates: [
    { gateId: "Gate A", crowdDensityPct: 20, densityStatus: "Low", entriesLast5min: 100 },
    { gateId: "Gate B", crowdDensityPct: 80, densityStatus: "High", entriesLast5min: 400 },
  ],
  concessions: [
    { standName: "Grill", avgWaitTimeMin: 5, queueLength: 9, status: "Open" },
    { standName: "Tacos", avgWaitTimeMin: 22, queueLength: 40, status: "High Demand" },
  ],
  security: { alertLevel: "Green", activeIncidents: 0, notes: "Routine monitoring" },
};

describe("buildFanFallback", () => {
  it("recommends the shortest food line and is schema-valid", () => {
    const res = buildFanFallback("where is the shortest food line?", snap);
    expect(() => FanAnswerSchema.parse(res)).not.toThrow();
    expect(res.recommendation.type).toBe("concession_stand");
    expect(res.recommendation.name).toBe("Grill");
    expect(res.offline).toBe(true);
    // Offline replies are English; tagging lang lets the UI set lang/dir correctly.
    expect(res.lang).toBe("en");
  });

  it("recommends the least crowded gate", () => {
    const res = buildFanFallback("which gate is least crowded?", snap);
    expect(res.recommendation.type).toBe("gate");
    expect(res.recommendation.name).toBe("Gate A");
  });

  it("returns a valid summary for out-of-domain queries", () => {
    const res = buildFanFallback("what is the capital of France?", snap);
    expect(() => FanAnswerSchema.parse(res)).not.toThrow();
    expect(res.recommendation.type).toBe("none");
  });
});

describe("buildOpsFallback", () => {
  it("reports normal when there are no triggers", () => {
    const res = buildOpsFallback(snap, []);
    expect(res.alertTriggered).toBe(false);
    expect(res.severity).toBe("none");
    expect(() => OpsAlertSchema.parse(res)).not.toThrow();
  });

  it("is critical when a crowd_density trigger is present", () => {
    const res = buildOpsFallback(snap, [
      { type: "crowd_density", location: "Gate B", value: 95, thresholdBreached: 90 },
    ]);
    expect(res.severity).toBe("critical");
    expect(res.recommendedAction).toContain("[Offline mode]");
    expect(() => OpsAlertSchema.parse(res)).not.toThrow();
  });

  it("is only a warning for queue_time-only breaches", () => {
    const res = buildOpsFallback(snap, [
      { type: "queue_time", location: "Tacos", value: 30, thresholdBreached: 25 },
    ]);
    expect(res.severity).toBe("warning");
  });
});
