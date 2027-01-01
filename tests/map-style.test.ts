import type { StyleSpecification } from "maplibre-gl";
import { expect, test } from "vitest";
import { applyDesign } from "@/lib/map-style";

const line = (id: string) => ({ id, type: "line", source: "s", paint: { "line-color": "red", "line-width": 3 } });
const style = {
  version: 8,
  sources: {},
  layers: [
    { id: "background", type: "background", paint: { "background-color": "red" } },
    { id: "water", type: "fill", source: "s", paint: { "fill-color": "red" } },
    line("road_minor"),
    line("road_trunk_primary"),
    line("road_major_rail"),
    { id: "building", type: "fill", source: "s", minzoom: 13, maxzoom: 14 },
    { id: "building-3d", type: "fill-extrusion", source: "s", minzoom: 14 },
    { id: "poi_r1", type: "symbol", source: "s" },
    { id: "highway-shield-non-us", type: "symbol", source: "s" },
  ],
} as unknown as StyleSpecification;

const paintOf = (id: string) => applyDesign(style).layers.find((layer) => layer.id === id)?.paint;

test("uses the design's colors and keeps other settings", () => {
  expect(paintOf("water")).toEqual({ "fill-color": "#d3e3ff" });
  expect(paintOf("road_minor")).toEqual({ "line-color": "#ffffff", "line-width": 3 });
  expect(paintOf("road_trunk_primary")).toEqual({ "line-color": "#fff6e0", "line-width": 3 });
  expect(paintOf("road_major_rail")).toEqual({ "line-color": "red", "line-width": 3 });
});

test("removes the map's own shop and road-number icons", () => {
  const ids = applyDesign(style).layers.map((layer) => layer.id);
  expect(ids).not.toContain("poi_r1");
  expect(ids).not.toContain("highway-shield-non-us");
});

test("does not change the original style", () => {
  applyDesign(style);
  expect(style.layers).toHaveLength(9);
  expect(style.layers[0]?.paint).toEqual({ "background-color": "red" });
});

test("switches from flat to 3D buildings without a gap", () => {
  const layers = applyDesign(style).layers;
  const flat = layers.find((layer) => layer.id === "building");
  const tall = layers.find((layer) => layer.id === "building-3d");
  expect(flat?.maxzoom).toBe(tall?.minzoom);
});
