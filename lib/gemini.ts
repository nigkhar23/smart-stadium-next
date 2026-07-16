/**
 * Gemini client wrapper (server-only).
 *
 * Talks to the Gemini REST API with structured-JSON output, validates the reply
 * against a zod schema before returning, and is the ONLY place the key is read
 * (from process.env, at call time). Callers get a typed object or a thrown error;
 * the API routes translate a throw into the data-grounded offline fallback.
 *
 * Kept dependency-free (uses fetch) so the scaffold has no SDK version risk.
 */
import type { ZodSchema } from "zod";

const MODEL = "gemini-2.5-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export function hasApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

/**
 * Call Gemini and validate the JSON response against `schema`.
 * @throws if the key is missing, the request fails, or the output is invalid.
 */
export async function generateStructured<T>(
  systemPrompt: string,
  userContent: string,
  schema: ZodSchema<T>,
): Promise<T> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("Missing GEMINI_API_KEY");

  // Send the key in a header, not the URL query string, so it can't leak into
  // request logs, proxy logs, or browser history.
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userContent }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 1024 },
    }),
  });

  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");

  const parsed = JSON.parse(stripFences(text));
  return schema.parse(parsed); // throws on schema mismatch
}

/** Remove ```json fences a model may wrap around JSON. */
function stripFences(text: string): string {
  const t = text.trim();
  if (t.startsWith("```")) {
    return t
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();
  }
  return t;
}
