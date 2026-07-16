/**
 * Shared domain types + zod schemas — the trust boundary for all data.
 *
 * Every AI response is validated against these schemas before the UI uses it,
 * so a malformed model output can never reach a component. The domain vocabulary
 * (gate, concession, density, breach) mirrors the challenge's own language.
 */
import { z } from "zod";

export const DENSITY_STATUS = ["Low", "Moderate", "High", "Critical"] as const;
export type DensityStatus = (typeof DENSITY_STATUS)[number];

export const SECURITY_LEVELS = ["Green", "Yellow", "Orange", "Red"] as const;
export type SecurityLevel = (typeof SECURITY_LEVELS)[number];

/**
 * Snapshot schemas — zod is the single source of truth for the telemetry shape.
 * The TS types are inferred FROM the schemas, and the same schemas validate every
 * inbound HTTP request body (the client-supplied snapshot is untrusted input, no
 * different from an AI response), so a malformed payload is rejected with a 400
 * instead of crashing the route.
 */
export const GateSchema = z.object({
  gateId: z.string(),
  crowdDensityPct: z.number(),
  densityStatus: z.enum(DENSITY_STATUS),
  entriesLast5min: z.number(),
});
export type Gate = z.infer<typeof GateSchema>;

export const ConcessionSchema = z.object({
  standName: z.string(),
  avgWaitTimeMin: z.number(),
  queueLength: z.number(),
  status: z.string(),
});
export type Concession = z.infer<typeof ConcessionSchema>;

export const SecuritySchema = z.object({
  alertLevel: z.enum(SECURITY_LEVELS),
  activeIncidents: z.number(),
  notes: z.string(),
});
export type Security = z.infer<typeof SecuritySchema>;

export const SnapshotSchema = z.object({
  timestamp: z.string(),
  stadiumId: z.string(),
  stadiumName: z.string(),
  matchStatus: z.string(),
  gates: z.array(GateSchema),
  concessions: z.array(ConcessionSchema),
  security: SecuritySchema,
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

/** Fan-assistant structured response (validated before render). */
export const FanAnswerSchema = z.object({
  answer: z.string(),
  // BCP-47 tag of the language the answer is written in (e.g. "en", "es", "ar").
  // Drives lang/dir on render so multilingual answers read + pronounce correctly.
  lang: z.string().optional(),
  reasoning: z.string(),
  recommendation: z.object({
    type: z.enum(["gate", "concession_stand", "none"]),
    name: z.string(),
    reason: z.string(),
  }),
  confidence: z.enum(["high", "medium", "low"]),
  offline: z.boolean().optional(),
  latencyMs: z.number().optional(),
});
export type FanAnswer = z.infer<typeof FanAnswerSchema>;

/** Operations-alert structured response. */
export const OpsAlertSchema = z.object({
  alertTriggered: z.boolean(),
  severity: z.enum(["none", "warning", "critical"]),
  triggers: z.array(
    z.object({
      type: z.enum(["queue_time", "crowd_density", "security_incident"]),
      location: z.string(),
      value: z.number(),
      thresholdBreached: z.number(),
    }),
  ),
  reasoning: z.string(),
  recommendedAction: z.string(),
  offline: z.boolean().optional(),
});
export type OpsAlert = z.infer<typeof OpsAlertSchema>;
