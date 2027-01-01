import "server-only";
import { cacheLife } from "next/cache";
import type { Area, Point } from "@/lib/area";
import { createTurns } from "./turns";

// Free service with rules: at most 1 request a second, name the app, cache answers, no search-as-you-type.
// https://operations.osmfoundation.org/policies/nominatim/
const BASE = "https://nominatim.openstreetmap.org";
const takeTurn = createTurns(1100, 5000);

const MOST_AREAS = 5;

export type NominatimPlace = {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: Record<string, string | undefined>;
};

export function toArea({ lat, lon, name, display_name, address = {} }: NominatimPlace): Area {
  const areaName = name || display_name.split(",")[0]!.trim();
  const city = [address.city, address.town, address.state_district, address.county, address.village].find(
    (part) => part && part !== areaName,
  );
  const region = [address.state, address.country].filter((part) => part && part !== areaName).join(", ");
  return { lng: Number(lon), lat: Number(lat), name: areaName, city, region: region || undefined };
}

/** Names a position by its suburb. The service's own name is often a street or a council ward. */
export function toNeighbourhood(place: NominatimPlace): Area {
  const { suburb, quarter, neighbourhood, town, village, city } = place.address ?? {};
  return toArea({ ...place, name: suburb ?? quarter ?? neighbourhood ?? town ?? village ?? city ?? place.name });
}

/** The service lists long roads and large areas several times. People only need to see each one once. */
export function toAreas(places: NominatimPlace[]): Area[] {
  const seen = new Set<string>();
  return places
    .map(toArea)
    .filter(({ name, city, region }) => {
      const key = [name, city, region].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MOST_AREAS);
}

async function ask(path: string, params: Record<string, string>): Promise<unknown> {
  await takeTurn();
  const query = new URLSearchParams({ format: "jsonv2", addressdetails: "1", "accept-language": "en", ...params });
  const response = await fetch(`${BASE}/${path}?${query}`, {
    headers: { "User-Agent": "nearby-web-prototype/0.1" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Nominatim returned ${response.status}`);
  return response.json();
}

export async function findAreas(text: string): Promise<Area[]> {
  "use cache";
  cacheLife("days");
  return toAreas((await ask("search", { q: text, layer: "address", limit: "10" })) as NominatimPlace[]);
}

/** Names the neighbourhood around a point. Pass a rounded point, so the exact position is never sent. */
export async function nameArea({ lng, lat }: Point): Promise<Area | null> {
  "use cache";
  cacheLife("days");
  const place = (await ask("reverse", { lat: String(lat), lon: String(lng), zoom: "17" })) as
    | NominatimPlace
    | { error: string };
  return "error" in place ? null : toNeighbourhood(place);
}
