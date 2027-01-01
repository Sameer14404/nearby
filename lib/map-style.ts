import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const LAND = "#f2f0eb";
const WATER = "#d3e3ff";
const GREEN = "#dfeadb";
const BUILDING = "#e6e2db";
const ROAD = "#ffffff";
const ROAD_EDGE = "#e3dfd6";
const MAIN_ROAD = "#fff6e0";
const MAIN_ROAD_EDGE = "#dcd3bf";
const TEXT = "#55607a";
const TEXT_STRONG = "#14213d";

/** 3D walls look like dark specks from higher up, so they only appear close to a place. */
const CLOSE_UP_ZOOM = 16;

const isMainRoad = (id: string) => /motorway|trunk|primary|secondary|link/.test(id);

function paintFor({ id, type }: LayerSpecification): Record<string, unknown> | null {
  if (id === "background") return { "background-color": LAND };
  if (type === "fill-extrusion") return { "fill-extrusion-color": BUILDING };

  if (type === "fill") {
    if (id === "water") return { "fill-color": WATER };
    if (id === "building") return { "fill-color": BUILDING, "fill-outline-color": "#d9d4ca" };
    if (/^park|wood|grass|pitch|track|cemetery/.test(id)) return { "fill-color": GREEN, "fill-outline-color": GREEN };
    if (/residential|hospital|school|sand/.test(id)) return { "fill-color": LAND };
    return null;
  }

  if (type === "line") {
    if (id === "park_outline") return { "line-color": GREEN };
    if (id.startsWith("waterway")) return { "line-color": WATER };
    if (/^(tunnel|road|bridge)_/.test(id) && !/rail/.test(id)) {
      if (id.endsWith("_casing")) return { "line-color": isMainRoad(id) ? MAIN_ROAD_EDGE : ROAD_EDGE };
      return { "line-color": isMainRoad(id) ? MAIN_ROAD : ROAD };
    }
    return null;
  }

  if (type === "symbol") {
    if (id.startsWith("highway-name")) return { "text-color": TEXT };
    if (id.startsWith("label_")) return { "text-color": /city|town|country/.test(id) ? TEXT_STRONG : TEXT };
  }
  return null;
}

/**
 * Recolors the free map to match the design. It also removes the map's own shop and road-number
 * icons, so that search results are the only places marked on it.
 */
export function applyDesign(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers
      .filter(({ id }) => !/^poi_|shield|one_way_arrow|area_pattern/.test(id))
      .map((layer) => {
        const next = { ...layer, paint: { ...layer.paint, ...paintFor(layer) } } as LayerSpecification;
        if (layer.id === "building") next.maxzoom = CLOSE_UP_ZOOM;
        if (layer.id === "building-3d") next.minzoom = CLOSE_UP_ZOOM;
        return next;
      }),
  };
}
