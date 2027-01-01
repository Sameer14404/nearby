import { expect, test } from "vitest";
import { centerFor, fit, flight, groupClose, project, unproject, viewAt } from "@/lib/camera";

const bengaluru = { lng: 77.64, lat: 12.97 };
const adelaide = { lng: 138.6, lat: -34.93 };
const size = { width: 1280, height: 720 };
const padding = { top: 72, right: 0, bottom: 0, left: 432 };

test("converts a point to the flat map and back", () => {
  const point = unproject(project(adelaide));
  expect(point.lng).toBeCloseTo(adelaide.lng, 6);
  expect(point.lat).toBeCloseTo(adelaide.lat, 6);
});

test("centers a place in the part that panels don't cover", () => {
  const view = { ...bengaluru, zoom: 15 };
  const center = centerFor(view, padding);
  // A panel on the left and a header on top push the place right and down.
  expect(center.lng).toBeLessThan(bengaluru.lng);
  expect(center.lat).toBeGreaterThan(bengaluru.lat);
  const back = viewAt(center, 15, padding);
  expect(back.lng).toBeCloseTo(bengaluru.lng, 6);
  expect(back.lat).toBeCloseTo(bengaluru.lat, 6);
});

test.each([
  ["far apart", { ...bengaluru, zoom: 11 }, { ...adelaide, zoom: 15 }],
  ["the same place", { ...bengaluru, zoom: 11 }, { ...bengaluru, zoom: 15 }],
  ["a few steps away", { ...bengaluru, zoom: 16 }, { lng: 77.6401, lat: 12.9701, zoom: 16 }],
  ["from the whole world", { lng: 60, lat: 20, zoom: 2.6 }, { ...bengaluru, zoom: 15 }],
])("flies from start to end: %s", (_name, from, to) => {
  const at = flight(from, to, size);
  for (const [progress, view] of [[0, from], [1, to]] as const) {
    expect(at(progress).lng).toBeCloseTo(view.lng, 5);
    expect(at(progress).lat).toBeCloseTo(view.lat, 5);
    expect(at(progress).zoom).toBeCloseTo(view.zoom, 5);
  }
  for (let i = 0; i <= 20; i++) expect(Object.values(at(i / 20)).every(Number.isFinite)).toBe(true);
});

test("rises on a long flight, and goes the short way round the world", () => {
  expect(flight({ ...bengaluru, zoom: 15 }, { ...adelaide, zoom: 15 }, size)(0.5).zoom).toBeLessThan(6);
  const fiji = { lng: 178, lat: -18, zoom: 8 };
  const samoa = { lng: -172, lat: -14, zoom: 8 };
  expect(Math.abs(flight(fiji, samoa, size)(0.5).lng)).toBeGreaterThan(171);
});

test("fits all points in the visible part", () => {
  const points = [bengaluru, { lng: 77.66, lat: 12.985 }, { lng: 77.62, lat: 12.96 }];
  const view = fit(points, size, padding, 17);
  const center = project(centerFor(view, padding));
  for (const point of points) {
    const spot = project(point);
    const scale = 256 * 2 ** view.zoom;
    const x = (spot.x - center.x) * scale + size.width / 2;
    const y = (spot.y - center.y) * scale + size.height / 2;
    expect(x).toBeGreaterThan(padding.left + 50);
    expect(x).toBeLessThan(size.width - 50);
    expect(y).toBeGreaterThan(padding.top + 50);
    expect(y).toBeLessThan(size.height - 50);
  }
  expect(fit([bengaluru], size, padding, 17).zoom).toBe(17);
});

test("groups pointers that would overlap, until the map is close enough", () => {
  const points = [bengaluru, { lng: 77.6401, lat: 12.97 }, adelaide];
  expect(groupClose(points, 14, 30)).toEqual([[0, 1], [2]]);
  expect(groupClose(points, 20, 30)).toEqual([[0], [1], [2]]);
  expect(groupClose([bengaluru, bengaluru], 20, 0)).toHaveLength(2);
});
