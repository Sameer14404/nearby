export type Point = { lng: number; lat: number };

/** An area someone can search around, such as Indiranagar in Bengaluru. */
export type Area = Point & {
  name: string;
  /** The city or district, when it differs from the name. */
  city?: string;
  /** State and country, to tell apart areas with the same name. */
  region?: string;
};

/** The place searches start from. */
export type SavedLocation = Area & {
  /** True for the person's own position, false for an area they typed. */
  isMe: boolean;
};

const KEY = "nearby:location";

const isText = (value: unknown) => value === undefined || typeof value === "string";

export function isPoint(value: unknown): value is Point {
  if (typeof value !== "object" || value === null) return false;
  const { lng, lat } = value as Partial<Point>;
  return (
    typeof lng === "number" && Math.abs(lng) <= 180 && typeof lat === "number" && Math.abs(lat) <= 90
  );
}

export function parseLocation(text: string | null): SavedLocation | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (!isPoint(value)) return null;
    const { name, city, region, isMe } = value as Partial<SavedLocation> & Point;
    if (typeof name !== "string" || typeof isMe !== "boolean" || !isText(city) || !isText(region)) return null;
    return { lng: value.lng, lat: value.lat, name, city, region, isMe };
  } catch {
    return null;
  }
}

// The location stays in this browser. Storage can be switched off, and the app works without it.
export function readLocation(): SavedLocation | null {
  try {
    return parseLocation(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveLocation(location: SavedLocation) {
  try {
    localStorage.setItem(KEY, JSON.stringify(location));
  } catch {
    // Not remembered next time, which is fine.
  }
}
