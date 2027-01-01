import { isPoint } from "@/lib/area";
import type { Question, SearchResult } from "@/lib/place";
import { findPlaces } from "@/lib/server/google-places";
import { CapReachedError, createVisitorLimit } from "@/lib/server/search-cap";
import { pickedNeed, smartNeed } from "@/lib/server/smart-need";
import { urgentIn, type Urgent } from "@/lib/urgent";

const allow = createVisitorLimit(10);
const fresh = { "Cache-Control": "no-store" };

/** Says what went wrong, and still says when someone needs help right now. */
const fail = (error: string, status: number, urgent?: Urgent, headers?: HeadersInit) =>
  Response.json({ error, urgent }, { status, headers });

/**
 * Finds places for a need around a point, or asks back when the need is unclear.
 * Pass picked: true for a suggestion the person chose, which needs no understanding. Uses POST to keep
 * both out of web addresses and logs.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown; picked?: unknown } | null;
  if (!isPoint(body) || typeof body.text !== "string") return fail("invalid", 400);
  const text = body.text.trim().replace(/\s+/g, " ");
  if (text.length < 2 || text.length > 200) return fail("invalid", 400);

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(visitor)) {
    // The limit counts per clock minute, so it ends when the next one starts.
    const wait = 60 - (Math.floor(Date.now() / 1000) % 60);
    return fail("too-fast", 429, urgentIn(text) ?? undefined, { "Retry-After": String(wait) });
  }

  let urgent: Urgent | undefined;
  try {
    const need = body.picked === true ? pickedNeed(text) : await smartNeed(text);
    if ("question" in need) return Response.json(need satisfies Question, { headers: fresh });
    const { query, ...understood } = need;
    urgent = need.urgent;
    const found = await findPlaces(query, { lng: body.lng, lat: body.lat });
    const result: SearchResult = { ...found, ...understood };
    return Response.json(result, { headers: fresh });
  } catch (error) {
    if (error instanceof CapReachedError) {
      console.error(error.message);
      return fail("cap-reached", 429, urgent);
    }
    console.error("Place search failed:", error);
    return fail("unavailable", 503, urgent);
  }
}
