import { isPoint } from "@/lib/area";
import type { SearchResult } from "@/lib/place";
import { findPlaces } from "@/lib/server/google-places";
import { CapReachedError, createVisitorLimit } from "@/lib/server/search-cap";
import { understandNeed } from "@/lib/server/understand-need";

const allow = createVisitorLimit(10);

const fail = (error: string, status: number, headers?: HeadersInit) => Response.json({ error }, { status, headers });

/** Finds places for a need around a point. Uses POST to keep both out of web addresses and logs. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  if (!isPoint(body) || typeof body.text !== "string") return fail("invalid", 400);
  const text = body.text.trim().replace(/\s+/g, " ");
  if (text.length < 2 || text.length > 200) return fail("invalid", 400);

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(visitor)) {
    // The limit counts per clock minute, so it ends when the next one starts.
    const wait = 60 - (Math.floor(Date.now() / 1000) % 60);
    return fail("too-fast", 429, { "Retry-After": String(wait) });
  }

  const { query, showing, instead } = understandNeed(text);
  try {
    const found = await findPlaces(query, { lng: body.lng, lat: body.lat });
    const result: SearchResult = { ...found, showing, instead };
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CapReachedError) {
      console.error(error.message);
      return fail("cap-reached", 429);
    }
    console.error("Place search failed:", error);
    return fail("unavailable", 503);
  }
}
