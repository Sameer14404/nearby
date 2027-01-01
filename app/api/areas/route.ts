import { isPoint } from "@/lib/area";
import { findAreas, nameArea } from "@/lib/server/nominatim";

const unavailable = (error: unknown) => {
  console.error("Area lookup failed:", error);
  return Response.json({ error: "unavailable" }, { status: 503 });
};

/** Finds areas that match typed text. */
export async function GET(request: Request) {
  const text = new URL(request.url).searchParams.get("text")?.trim().replace(/\s+/g, " ") ?? "";
  if (text.length < 2 || text.length > 100) return Response.json({ error: "invalid" }, { status: 400 });
  try {
    return Response.json({ areas: await findAreas(text.toLowerCase()) });
  } catch (error) {
    return unavailable(error);
  }
}

/** Names the area around a position. Uses POST so that positions don't end up in web addresses and logs. */
export async function POST(request: Request) {
  const point: unknown = await request.json().catch(() => null);
  if (!isPoint(point)) return Response.json({ error: "invalid" }, { status: 400 });
  // Three decimals is about 100 metres: enough for the neighbourhood, without the exact position.
  const round = (value: number) => Math.round(value * 1000) / 1000;
  try {
    return Response.json({ area: await nameArea({ lng: round(point.lng), lat: round(point.lat) }) });
  } catch (error) {
    return unavailable(error);
  }
}
