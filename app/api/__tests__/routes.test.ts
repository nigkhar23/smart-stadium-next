import { afterEach, describe, expect, it, vi } from "vitest";
import type { Snapshot } from "@/lib/types";

// Keep the suite offline + deterministic: never make a real network/AI call. Each
// test decides whether the "live" path is even reachable via hasApiKey().
vi.mock("@/lib/gemini", () => ({
  hasApiKey: vi.fn(() => false),
  generateStructured: vi.fn(async () => {
    throw new Error("should not be called in offline tests");
  }),
}));

import { POST as fanPOST } from "@/app/api/fan/route";
import { POST as opsPOST } from "@/app/api/ops/route";
import { generateStructured, hasApiKey } from "@/lib/gemini";

function req(body: unknown): Request {
  return new Request("http://test/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const validSnapshot: Snapshot = {
  timestamp: "2026-07-15T12:00:00Z",
  stadiumId: "metlife",
  stadiumName: "MetLife Stadium",
  matchStatus: "live",
  gates: [
    { gateId: "Gate A", crowdDensityPct: 20, densityStatus: "Low", entriesLast5min: 100 },
    { gateId: "Gate B", crowdDensityPct: 95, densityStatus: "Critical", entriesLast5min: 780 },
  ],
  concessions: [{ standName: "Grill", avgWaitTimeMin: 5, queueLength: 9, status: "Open" }],
  security: { alertLevel: "Green", activeIncidents: 0, notes: "Routine monitoring" },
};

afterEach(() => {
  vi.mocked(hasApiKey).mockReturnValue(false);
  vi.mocked(generateStructured).mockClear();
});

describe("POST /api/fan", () => {
  it("returns a data-grounded offline answer for a valid body (no key)", async () => {
    const res = await fanPOST(req({ query: "which gate is least crowded?", snapshot: validSnapshot }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.offline).toBe(true);
    expect(data.recommendation.name).toBe("Gate A");
    expect(generateStructured).not.toHaveBeenCalled();
  });

  it("rejects a missing snapshot with 400 (not a crash)", async () => {
    const res = await fanPOST(req({ query: "hi" }));
    expect(res.status).toBe(400);
  });

  it("rejects a malformed-but-truthy snapshot with 400 (regression: was a 500)", async () => {
    const res = await fanPOST(req({ query: "food", snapshot: { stadiumName: "X" } }));
    expect(res.status).toBe(400);
  });

  it("rejects a non-JSON body with 400", async () => {
    const res = await fanPOST(req("not json"));
    expect(res.status).toBe(400);
  });

  it("still answers when the query is empty but the snapshot is valid", async () => {
    const res = await fanPOST(req({ query: "", snapshot: validSnapshot }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.offline).toBe(true);
  });
});

describe("POST /api/ops", () => {
  it("returns a normal (no-alert) result with ZERO AI calls when nothing breaches", async () => {
    const calm: Snapshot = {
      ...validSnapshot,
      gates: [{ gateId: "Gate A", crowdDensityPct: 20, densityStatus: "Low", entriesLast5min: 100 }],
    };
    const res = await opsPOST(req({ snapshot: calm }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.alertTriggered).toBe(false);
    expect(generateStructured).not.toHaveBeenCalled();
  });

  it("reports a critical offline alert for a Critical gate (no key)", async () => {
    const res = await opsPOST(req({ snapshot: validSnapshot }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.alertTriggered).toBe(true);
    expect(data.severity).toBe("critical");
    expect(data.recommendedAction).toContain("[Offline mode]");
    // Even with a breach, no key => no LLM call (efficiency + resilience).
    expect(generateStructured).not.toHaveBeenCalled();
  });

  it("does NOT call the LLM when there is a key but no breach (deterministic gate)", async () => {
    vi.mocked(hasApiKey).mockReturnValue(true);
    const calm: Snapshot = {
      ...validSnapshot,
      gates: [{ gateId: "Gate A", crowdDensityPct: 20, densityStatus: "Low", entriesLast5min: 100 }],
    };
    const res = await opsPOST(req({ snapshot: calm }));
    expect(res.status).toBe(200);
    expect(generateStructured).not.toHaveBeenCalled();
  });

  it("rejects a missing snapshot with 400", async () => {
    const res = await opsPOST(req({}));
    expect(res.status).toBe(400);
  });

  it("rejects a malformed snapshot with 400 (regression: was a 500)", async () => {
    const res = await opsPOST(req({ snapshot: { gates: [], concessions: [] } }));
    expect(res.status).toBe(400);
  });
});
