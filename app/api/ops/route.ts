/**
 * POST /api/ops — the operations-alert endpoint (server-side).
 *
 * Runs the deterministic pre-check FIRST. If nothing is breached it returns a
 * clean "normal" result with ZERO LLM cost. Only a real breach engages Gemini to
 * contextualise; any failure degrades to the offline fallback.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { computeTriggers } from "@/lib/brain";
import { buildOpsFallback } from "@/lib/fallbacks";
import { generateStructured, hasApiKey } from "@/lib/gemini";
import { OPS_SYSTEM_PROMPT } from "@/lib/prompts";
import { OpsAlertSchema, SnapshotSchema, type Snapshot } from "@/lib/types";

// Validate the untrusted client body against a schema before any field access, so
// a malformed snapshot yields a 400 instead of a 500 crash in computeTriggers.
const OpsRequestSchema = z.object({ snapshot: SnapshotSchema });

export async function POST(req: Request) {
  let snapshot: Snapshot;
  try {
    snapshot = OpsRequestSchema.parse(await req.json()).snapshot;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const triggers = computeTriggers(snapshot);

  // Efficiency: no breach → no LLM call.
  if (triggers.length === 0 || !hasApiKey()) {
    return NextResponse.json(buildOpsFallback(snapshot, triggers));
  }

  try {
    const userContent = JSON.stringify({ snapshot, preCheck: { triggers } });
    const alert = await generateStructured(OPS_SYSTEM_PROMPT, userContent, OpsAlertSchema);
    return NextResponse.json(alert);
  } catch {
    return NextResponse.json(buildOpsFallback(snapshot, triggers));
  }
}
