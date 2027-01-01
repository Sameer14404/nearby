import type { Point } from "./area";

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
  /** One line for each day of the week. */
  hours?: string[];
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

/** What our search returns. */
export type SearchResult = FoundPlaces & {
  /** What the places are, such as "pharmacies". */
  showing: string;
};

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
