import { describe, expect, it } from "vitest";
import { StadiumSimulator, densityStatusForPct } from "@/lib/simulator";

describe("densityStatusForPct", () => {
  it("maps percentages to the correct bands", () => {
    expect(densityStatusForPct(0)).toBe("Low");
    expect(densityStatusForPct(40)).toBe("Low");
    expect(densityStatusForPct(41)).toBe("Moderate");
    expect(densityStatusForPct(70)).toBe("Moderate");
    expect(densityStatusForPct(71)).toBe("High");
    expect(densityStatusForPct(90)).toBe("High");
    expect(densityStatusForPct(91)).toBe("Critical");
    expect(densityStatusForPct(100)).toBe("Critical");
  });
});

describe("StadiumSimulator", () => {
  it("produces a well-formed snapshot", () => {
    const sim = new StadiumSimulator("metlife", "MetLife Stadium", { seed: 1 });
    const s = sim.next();
    expect(s.stadiumId).toBe("metlife");
    expect(s.gates).toHaveLength(4);
    expect(s.concessions).toHaveLength(4);
    expect(["Green", "Yellow", "Orange", "Red"]).toContain(s.security.alertLevel);
  });

  it("keeps density within 0..100 across many ticks", () => {
    const sim = new StadiumSimulator("azteca", "Estadio Azteca", { seed: 2 });
    for (let i = 0; i < 50; i += 1) {
      for (const g of sim.next().gates) {
        expect(g.crowdDensityPct).toBeGreaterThanOrEqual(0);
        expect(g.crowdDensityPct).toBeLessThanOrEqual(100);
      }
    }
  });

  it("is reproducible for the same seed", () => {
    const a = new StadiumSimulator("bcplace", "BC Place", { seed: 7 });
    const b = new StadiumSimulator("bcplace", "BC Place", { seed: 7 });
    expect(a.next().gates).toEqual(b.next().gates);
  });

  it("derives density_status consistently with the banding rule", () => {
    const sim = new StadiumSimulator("metlife", "MetLife Stadium", { seed: 3 });
    for (const g of sim.next().gates) {
      expect(g.densityStatus).toBe(densityStatusForPct(g.crowdDensityPct));
    }
  });
});
