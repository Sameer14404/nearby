import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { callUrl, directionsUrl, distanceText, hoursToday, mapsSearchUrl, metersBetween, websiteLink } from "@/lib/place";
import { findPlaces, toPlaces, toRequest, type GooglePlace } from "@/lib/server/google-places";
import { fileStore, type CountStore } from "@/lib/server/count-store";
import { CapReachedError, createSearchCap, createVisitorLimit } from "@/lib/server/search-cap";

const here = { lng: 77.6408, lat: 12.9784 };
const place = (id: string, latitude: number, more: Partial<GooglePlace> = {}): GooglePlace => ({
  id,
  displayName: { text: id },
  location: { latitude, longitude: here.lng },
  ...more,
});

const atm = { mainTypes: ["atm"] };

let folder: string;
let file: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "nearby-"));
  file = join(folder, "data", "count.json");
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(folder, { recursive: true });
});

test("asks by type or by text", () => {
  expect(toRequest({ mainTypes: ["pharmacy", "drugstore"] }, here, 2000)).toMatchObject({
    method: "searchNearby",
    body: { includedPrimaryTypes: ["pharmacy", "drugstore"], rankPreference: "POPULARITY" },
  });
  expect(toRequest({ text: "repair shop" }, here, 2000)).toMatchObject({ method: "searchText", body: { textQuery: "repair shop" } });
});

test("sorts by distance and leaves out closed places", () => {
  const places = toPlaces(
    [place("far", 12.99), place("closed", 12.979, { businessStatus: "CLOSED_PERMANENTLY" }), place("near", 12.979)],
    here,
  );
  expect(places.map(({ id }) => id)).toEqual(["near", "far"]);
});

const many = (count: number) => Array.from({ length: count }, (_, i) => place(`place ${i}`, here.lat + i / 10_000));

test("searches wider only when few places are close by", async () => {
  const plenty = vi.fn(async () => many(5));
  expect(await findPlaces(atm, here, plenty)).toMatchObject({ radius: 2000 });
  expect(plenty).toHaveBeenCalledTimes(1);

  const few = vi.fn(async (_query: object, _point: object, radius: number) => many(radius > 2000 ? 9 : 2));
  const found = await findPlaces(atm, here, few);
  expect(found.radius).toBe(10_000);
  expect(found.places).toHaveLength(9);
});

test("keeps the close places when the wider search fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const search = async (_query: object, _point: object, radius: number) => {
    if (radius > 2000) throw new CapReachedError("cap");
    return many(2);
  };
  expect((await findPlaces(atm, here, search)).places).toHaveLength(2);
  await expect(findPlaces(atm, here, () => Promise.reject(new CapReachedError("cap")))).rejects.toThrow("cap");
});

test("leaves out places beyond the distance searched", async () => {
  const found = await findPlaces(atm, here, async () => [...many(5), place("outside", 13.2)]);
  expect(found.places.map(({ id }) => id)).not.toContain("outside");
});

test("never invents a name or details", () => {
  const [found] = toPlaces([place("a", 12.979, { displayName: undefined, primaryTypeDisplayName: { text: "ATM" } })], here);
  expect(found).toMatchObject({ name: "ATM", rating: undefined, phone: undefined, openNow: undefined });
});

test("measures distance", () => {
  expect(metersBetween(here, here)).toBe(0);
  expect(metersBetween(here, { ...here, lat: here.lat + 0.01 })).toBeCloseTo(1112, -1);
});

test("writes distances the way people say them", () => {
  expect([3, 128, 949, 1000, 2540].map(distanceText)).toEqual(["10 m", "130 m", "950 m", "1 km", "2.5 km"]);
});

test("stops at the daily cap, even for searches at the same moment", async () => {
  const take = createSearchCap(fileStore(file), { perDay: 3, perMonth: 10 });
  const results = await Promise.allSettled([take(), take(), take(), take(), take()]);
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(3);
  await expect(take()).rejects.toThrow(CapReachedError);
});

test("keeps the count after a restart, and starts again with a new day and month", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-30T20:00:00Z") });
  const caps = { perDay: 1, perMonth: 2 };
  await createSearchCap(fileStore(file), caps)();
  await expect(createSearchCap(fileStore(file), caps)()).rejects.toThrow("Daily");
  vi.setSystemTime(new Date("2027-01-31T20:00:00Z"));
  await createSearchCap(fileStore(file), { ...caps, perDay: 9 })();
  await expect(createSearchCap(fileStore(file), { ...caps, perDay: 9 })()).rejects.toThrow("Monthly");
  vi.setSystemTime(new Date("2027-02-01T20:00:00Z"));
  await createSearchCap(fileStore(file), caps)();
  expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({ month: "2027-02", monthCount: 1, dayCount: 1 });
});

test("refuses to search when the count can't be read", async () => {
  await writeFile(join(folder, "broken.json"), "{oops");
  await expect(createSearchCap(fileStore(join(folder, "broken.json")), { perDay: 9, perMonth: 9 })()).rejects.toThrow();
});

test("limits each visitor separately, and only for a minute", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: 0 });
  const allow = createVisitorLimit(2);
  expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
  vi.setSystemTime(60_000);
  expect(allow("a")).toBe(true);
});

test("uses this week's hours, which include holidays, before the usual ones", () => {
  const usual = { weekdayDescriptions: ["Friday: 9:00 AM – 5:00 PM"] };
  const thisWeek = { weekdayDescriptions: ["Friday: Closed"] };
  const [both, usualOnly, none] = toPlaces(
    [
      place("both", 12.979, { currentOpeningHours: thisWeek, regularOpeningHours: usual, timeZone: { id: "Asia/Kolkata" } }),
      place("usual only", 12.98, { regularOpeningHours: usual }),
      place("none", 12.981),
    ],
    here,
  );
  expect(both).toMatchObject({ hours: ["Friday: Closed"], timeZone: "Asia/Kolkata" });
  expect(usualOnly!.hours).toEqual(usual.weekdayDescriptions);
  expect(none!.hours).toBeUndefined();
});

test("finds today's hours by the day at the place", () => {
  const hours = ["Friday: 9:00 AM – 5:00 PM", "Saturday: Open 24 hours"];
  const now = new Date("2027-01-01T15:00:00Z");
  expect(hoursToday(hours, "Europe/London", now)?.times).toBe("9:00 AM – 5:00 PM");
  expect(hoursToday(hours, "Australia/Adelaide", now)?.times).toBe("Open 24 hours");
  expect(hoursToday(["Monday: Closed"], "Europe/London", now)).toBeNull();
  expect(hoursToday(hours, "Not/AZone", now)).toBeNull();
  expect(hoursToday(hours, undefined, now)).toBeNull();
});

test("builds safe links for directions, calls and websites", () => {
  const url = new URL(directionsUrl({ id: "a&b", lat: 12.9784, lng: 77.6408 }));
  expect(Object.fromEntries(url.searchParams)).toEqual({
    api: "1",
    destination: "12.9784,77.6408",
    destination_place_id: "a&b",
  });
  expect(callUrl("+91 80 4123-8840")).toBe("tel:+918041238840");
  expect(websiteLink("https://www.example.com/shop?x=1")).toEqual({ href: "https://www.example.com/shop?x=1", name: "example.com" });
  expect(websiteLink("javascript:alert(1)")).toBeNull();
  expect(websiteLink("not a link")).toBeNull();
  expect(websiteLink()).toBeNull();
});

test("continues a search on Google Maps without sharing the person's position", () => {
  const near = { ...here, name: "Indiranagar", city: "Bengaluru" };
  const query = (url: string) => new URL(url).searchParams.get("query");
  expect(query(mapsSearchUrl("ATM & cash", { ...near, isMe: false }))).toBe("ATM & cash near Indiranagar, Bengaluru");
  expect(query(mapsSearchUrl("ATM", { ...near, isMe: true }))).toBe("ATM");
  expect(query(mapsSearchUrl("ATM", null))).toBe("ATM");
});

test("counts every search when two servers count at the same moment", async () => {
  let text: string | null = null;
  let version = 0;
  const shared: CountStore = {
    read: async () => (text === null ? null : { text, version: String(version) }),
    write: async (next, seen) => {
      if (seen !== (text === null ? undefined : String(version))) return false;
      text = next;
      version += 1;
      return true;
    },
  };
  const caps = { perDay: 9, perMonth: 9 };
  const [one, two] = [createSearchCap(shared, caps), createSearchCap(shared, caps)];
  await Promise.all([one(), two(), one(), two()]);
  expect(JSON.parse(text!)).toMatchObject({ dayCount: 4, monthCount: 4 });

  const busy: CountStore = { read: shared.read, write: async () => false };
  await expect(createSearchCap(busy, caps)()).rejects.toThrow("could not be counted");
});

test("stops reading the count once a cap is reached, until the next day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-10T20:00:00Z") });
  const store = fileStore(file);
  const read = vi.spyOn(store, "read");
  const take = createSearchCap(store, { perDay: 1, perMonth: 2 });
  await take();
  for (let i = 0; i < 5; i++) await expect(take()).rejects.toThrow("Daily");
  expect(read).toHaveBeenCalledTimes(2);
  vi.setSystemTime(new Date("2027-01-11T20:00:00Z"));
  await take();
  vi.setSystemTime(new Date("2027-01-12T20:00:00Z"));
  for (let i = 0; i < 5; i++) await expect(take()).rejects.toThrow("Monthly");
  expect(read).toHaveBeenCalledTimes(4);
});
