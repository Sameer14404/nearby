import "server-only";
import { join } from "node:path";
import type { Point } from "@/lib/area";
import { metersBetween, type FoundPlaces, type Place } from "@/lib/place";
import { CapReachedError, createSearchCap } from "./search-cap";
import type { Query } from "./understand-need";

// Google's rules: don't save names, ratings or other details, and show results only on a Google map.
// https://developers.google.com/maps/documentation/places/web-service/policies
const BASE = "https://places.googleapis.com/v1/places";

// Google gives 1,000 free searches a month at this level of detail. We stop before that.
const takeSearch = createSearchCap(join(process.cwd(), ".data", "google-searches.json"), {
  perDay: 100,
  perMonth: 900,
});

/** Looks close by first. Each wider search is paid for too, so it runs only when few places were found. */
const RADII_M = [2000, 10_000];
const ENOUGH_PLACES = 5;
const MOST_PLACES = 20;

// Ratings, phone numbers and hours come with the search, so opening a place costs nothing more.
const FIELDS = [
  "id",
  "displayName",
  "primaryTypeDisplayName",
  "location",
  "formattedAddress",
  "rating",
  "userRatingCount",
  "internationalPhoneNumber",
  "currentOpeningHours.openNow",
  "currentOpeningHours.weekdayDescriptions",
  "regularOpeningHours.weekdayDescriptions",
  "timeZone",
  "websiteUri",
  "googleMapsUri",
  "businessStatus",
  "attributions",
]
  .map((field) => `places.${field}`)
  .join(",");

export type GooglePlace = {
  id: string;
  displayName?: { text: string };
  primaryTypeDisplayName?: { text: string };
  location: { latitude: number; longitude: number };
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  internationalPhoneNumber?: string;
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  timeZone?: { id?: string };
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
  attributions?: { provider?: string }[];
};

/** Turns Google's answer into our places: nearest first, without businesses that have closed down. */
export function toPlaces(found: GooglePlace[], from: Point): Place[] {
  return found
    .filter(({ businessStatus }) => !businessStatus || businessStatus === "OPERATIONAL")
    .map((place) => {
      const point = { lng: place.location.longitude, lat: place.location.latitude };
      const type = place.primaryTypeDisplayName?.text;
      const credits = place.attributions?.flatMap(({ provider }) => provider ?? []);
      return {
        ...point,
        id: place.id,
        name: place.displayName?.text || type || "Unnamed place",
        type,
        meters: metersBetween(from, point),
        address: place.formattedAddress,
        rating: place.rating,
        ratingCount: place.userRatingCount,
        phone: place.internationalPhoneNumber,
        openNow: place.currentOpeningHours?.openNow,
        // This week's hours know about holidays. The usual ones don't.
        hours: place.currentOpeningHours?.weekdayDescriptions ?? place.regularOpeningHours?.weekdayDescriptions,
        timeZone: place.timeZone?.id,
        website: place.websiteUri,
        googleMapsUrl: place.googleMapsUri,
        credits: credits?.length ? credits : undefined,
      };
    })
    .sort((a, b) => a.meters - b.meters);
}

/** A box around the point, because text search can't be limited to a circle. */
function boxAround({ lng, lat }: Point, radius: number) {
  const up = radius / 111_320;
  const side = up / Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
  return {
    low: { latitude: Math.max(lat - up, -90), longitude: Math.max(lng - side, -180) },
    high: { latitude: Math.min(lat + up, 90), longitude: Math.min(lng + side, 180) },
  };
}

export function toRequest(query: Query, { lng, lat }: Point, radius: number): { method: string; body: object } {
  if ("text" in query) {
    return {
      method: "searchText",
      body: {
        languageCode: "en",
        textQuery: query.text,
        pageSize: MOST_PLACES,
        locationRestriction: { rectangle: boxAround({ lng, lat }, radius) },
      },
    };
  }
  return {
    method: "searchNearby",
    body: {
      languageCode: "en",
      // The 20 nearest are often unrated entries stacked on one spot, so we ask for the best known.
      rankPreference: "POPULARITY",
      ...("mainTypes" in query ? { includedPrimaryTypes: query.mainTypes } : { includedTypes: query.types }),
      maxResultCount: MOST_PLACES,
      locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius } },
    },
  };
}

/** Searches on their way. The same search made twice at the same moment is sent, and paid for, once. */
const running = new Map<string, Promise<GooglePlace[]>>();

async function ask(query: Query, point: Point, radius: number): Promise<GooglePlace[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error("GOOGLE_PLACES_API_KEY is missing");
  const { method, body } = toRequest(query, point, radius);
  await takeSearch();
  const response = await fetch(`${BASE}:${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  // The limit set in Google Cloud, which is the last line of defense behind our own cap.
  if (response.status === 429) throw new CapReachedError("Google's own search limit reached");
  if (!response.ok) throw new Error(`Google Places returned ${response.status}`);
  return ((await response.json()) as { places?: GooglePlace[] }).places ?? [];
}

function askOnce(query: Query, point: Point, radius: number): Promise<GooglePlace[]> {
  const id = JSON.stringify([query, point, radius]);
  let search = running.get(id);
  if (!search) {
    search = ask(query, point, radius).finally(() => running.delete(id));
    running.set(id, search);
  }
  return search;
}

export async function findPlaces(query: Query, from: Point, search = askOnce): Promise<FoundPlaces> {
  // Three decimals is about 100 metres, so Google never gets the exact position.
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const point = { lng: round(from.lng), lat: round(from.lat) };

  let best: FoundPlaces | null = null;
  for (const radius of RADII_M) {
    try {
      const places = toPlaces(await search(query, point, radius), from).filter(({ meters }) => meters <= radius);
      best = { places, radius };
    } catch (error) {
      // A few places nearby are better than an error because the wider search failed.
      if (!best?.places.length) throw error;
      console.error("Wider search failed:", error);
      break;
    }
    if (best.places.length >= ENOUGH_PLACES) break;
  }
  return best!;
}
