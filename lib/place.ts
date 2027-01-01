import type { Point, SavedLocation } from "./area";
import type { Urgent } from "./urgent";

/** A real place from Google, as the app shows it. Details the source does not have are left out. */
export type Place = Point & {
  id: string;
  name: string;
  /** What kind of place it is, such as "Pharmacy". */
  type?: string;
  /** Straight-line distance from the search point. */
  meters: number;
  address?: string;
  rating?: number;
  ratingCount?: number;
  phone?: string;
  openNow?: boolean;
  /** One line for each day of the week, such as "Monday: 9:00 AM – 5:00 PM". */
  hours?: string[];
  /** Such as "Asia/Kolkata". */
  timeZone?: string;
  website?: string;
  googleMapsUrl?: string;
  /** Other sources Google asks us to credit. */
  credits?: string[];
};

export type FoundPlaces = {
  places: Place[];
  /** How far we looked, in meters. */
  radius: number;
};

/** How we understood the person. */
export type Understood = {
  /** What the places are, such as "pharmacies". */
  showing: string;
  /** The person's problem, such as "Your phone is broken". */
  because?: string;
  /** Other kinds of places that could help, in case we understood it wrong. */
  others?: string[];
  /** A similar kind of place to try when there are none of these, such as "hospitals". */
  instead?: string;
  urgent?: Urgent;
};

/** What our search returns. */
export type SearchResult = FoundPlaces & Understood;

/** One answer to our question, and the kind of place it leads to. */
export type Option = { label: string; search: string };

/** What our search returns when it can't tell what the person needs. */
export type Question = { question: string; options: Option[] };

const EARTH_RADIUS_M = 6_371_000;

export function metersBetween(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)));
}

export function distanceText(meters: number): string {
  if (meters < 950) return `${Math.max(Math.round(meters / 10) * 10, 10)} m`;
  return `${(meters / 1000).toFixed(1).replace(/\.0$/, "")} km`;
}

/** Opens directions in Google Maps, which starts from where the person is at that moment. */
export function directionsUrl({ id, lat, lng }: Pick<Place, "id" | "lat" | "lng">): string {
  const query = new URLSearchParams({ api: "1", destination: `${lat},${lng}`, destination_place_id: id });
  return `https://www.google.com/maps/dir/?${query}`;
}

/** The same search on Google Maps. For the person's own position, Google Maps uses theirs. */
export function mapsSearchUrl(text: string, near: SavedLocation | null): string {
  const area = near && !near.isMe ? [near.name, near.city].filter(Boolean).join(", ") : "";
  const query = new URLSearchParams({ api: "1", query: area ? `${text} near ${area}` : text });
  return `https://www.google.com/maps/search/?${query}`;
}

export const callUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** A link and its short name, such as "example.com". Only for web addresses, because businesses type these in. */
export function websiteLink(website?: string): { href: string; name: string } | null {
  if (!website) return null;
  try {
    const { protocol, href, hostname } = new URL(website);
    return /^https?:$/.test(protocol) ? { href, name: hostname.replace(/^www\./, "") } : null;
  } catch {
    return null; // Not a web address.
  }
}

/** Finds today's line. Today is the day at the place, which can differ from the day where the person is. */
export function hoursToday(hours: string[], timeZone?: string, now = new Date()) {
  if (!timeZone) return null;
  let day: string;
  try {
    day = new Intl.DateTimeFormat("en", { weekday: "long", timeZone }).format(now);
  } catch {
    return null; // An older browser may not know the time zone.
  }
  const line = hours.find((text) => text.startsWith(`${day}: `));
  return line ? { line, times: line.slice(day.length + 2) } : null;
}
