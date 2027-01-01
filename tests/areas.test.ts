import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { parseLocation } from "@/lib/area";
import { toArea, toAreas, toNeighbourhood } from "@/lib/server/nominatim";
import { BusyError, createTurns } from "@/lib/server/turns";

const suburb = {
  lat: "12.97",
  lon: "77.64",
  name: "Indiranagar",
  display_name: "Indiranagar, Bengaluru, Karnataka, India",
  address: { suburb: "Indiranagar", city: "Bengaluru", state: "Karnataka", country: "India" },
};

test("names an area with its city and region", () => {
  expect(toArea(suburb)).toEqual({
    lng: 77.64,
    lat: 12.97,
    name: "Indiranagar",
    city: "Bengaluru",
    region: "Karnataka, India",
  });
});

test("does not repeat the name as the city", () => {
  const city = { ...suburb, name: "Adelaide", address: { city: "Adelaide", state: "South Australia", country: "Australia" } };
  expect(toArea(city)).toMatchObject({ name: "Adelaide", city: undefined, region: "South Australia, Australia" });
});

test("falls back to the first part of the address when there is no name", () => {
  expect(toArea({ lat: "1", lon: "2", name: "", display_name: "12, Main Road, Pune" }).name).toBe("12");
});

test("names a position by its suburb, not its street", () => {
  const street = { ...suburb, name: "Sohna Road", address: { suburb: "Shivaji Nagar", city: "Gurgaon" } };
  expect(toNeighbourhood(street)).toMatchObject({ name: "Shivaji Nagar", city: "Gurgaon" });
  expect(toNeighbourhood({ ...street, address: { city: "Gurgaon" } })).toMatchObject({ name: "Gurgaon", city: undefined });
});

test("shows each area once and at most five", () => {
  expect(toAreas([suburb, { ...suburb, lat: "12.98" }])).toHaveLength(1);
  const many = Array.from({ length: 9 }, (_, i) => ({ ...suburb, name: `Area ${i}` }));
  expect(toAreas(many)).toHaveLength(5);
});

test("ignores a saved location that is broken", () => {
  const good = { lng: 77.64, lat: 12.97, name: "Indiranagar", isMe: false };
  expect(parseLocation(JSON.stringify(good))).toMatchObject(good);
  expect(parseLocation(null)).toBeNull();
  expect(parseLocation("{oops")).toBeNull();
  expect(parseLocation(JSON.stringify({ ...good, lat: 300 }))).toBeNull();
  expect(parseLocation(JSON.stringify({ ...good, name: 5 }))).toBeNull();
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("spaces out requests and refuses when the line is too long", async () => {
  const takeTurn = createTurns(1000, 1500);
  const start = Date.now();
  const times: number[] = [];
  const turns = [takeTurn(), takeTurn()].map((turn) => turn.then(() => times.push(Date.now() - start)));
  await expect(takeTurn()).rejects.toThrow(BusyError);
  await vi.runAllTimersAsync();
  await Promise.all(turns);
  expect(times).toEqual([0, 1000]);
});
