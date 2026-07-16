/**
 * POST /api/fan — the fan-assistant reasoning endpoint (server-side).
 *
 * Sanitises input, tries the live Gemini path (schema-validated), and on ANY
 * failure returns the data-grounded offline fallback. Never 500s to the client:
 * a degraded-but-useful answer is always returned, tagged offline=true.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeQuery } from "@/lib/brain";
import { buildFanFallback } from "@/lib/fallbacks";
import { generateStructured, hasApiKey } from "@/lib/gemini";
import { FAN_SYSTEM_PROMPT } from "@/lib/prompts";
import { FanAnswerSchema, SnapshotSchema, type Snapshot } from "@/lib/types";

// The client-supplied body is untrusted: validate it against a schema (not just a
// truthy check) so a malformed snapshot is rejected with a 400 rather than
// crashing the route with an unhandled TypeError deeper in the pipeline.
const FanRequestSchema = z.object({
  query: z.string().optional(),
  snapshot: SnapshotSchema,
});

export async function POST(req: Request) {
  let query = "";
  let snapshot: Snapshot;
  try {
    const parsed = FanRequestSchema.parse(await req.json());
    query = sanitizeQuery(parsed.query ?? "");
    snapshot = parsed.snapshot;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!hasApiKey()) {
    return NextResponse.json(buildFanFallback(query, snapshot));
  }

  try {
    const started = Date.now();
    const userContent = JSON.stringify({ query, snapshot });
    const answer = await generateStructured(FAN_SYSTEM_PROMPT, userContent, FanAnswerSchema);
    return NextResponse.json({ ...answer, latencyMs: Date.now() - started });
  } catch {
    return NextResponse.json(buildFanFallback(query, snapshot));
  }
}
