import type { Point } from "./area";

/** What the map looks at: a point in the middle of the visible part, and how close it is. */
export type View = Point & { zoom: number };
export type Padding = { top: number; right: number; bottom: number; left: number };
type Size = { width: number; height: number };
type Spot = { x: number; y: number };

/** Google draws the whole world 256 pixels wide at zoom 0, and doubles it with every step. */
const WORLD_PX = 256;
const worldWidth = (zoom: number) => WORLD_PX * 2 ** zoom;
/** Keeps pointers away from the edges when several places are shown. */
const MARGIN_PX = 56;

/** Position on a flat world map, where both sides run from 0 to 1. */
export function project({ lng, lat }: Point): Spot {
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: lng / 360 + 0.5, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

export function unproject({ x, y }: Spot): Point {
  return {
    lng: (x - Math.floor(x) - 0.5) * 360,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
  };
}

function shift(point: Point, zoom: number, right: number, down: number): Point {
  const { x, y } = project(point);
  return unproject({ x: x + right / worldWidth(zoom), y: y + down / worldWidth(zoom) });
}

/** The center the map needs so that the view sits in the middle of the part panels don't cover. */
export const centerFor = (view: View, { top, right, bottom, left }: Padding): Point =>
  shift(view, view.zoom, (right - left) / 2, (bottom - top) / 2);

/** The other way round: what is in the middle of the visible part now. */
export const viewAt = (center: Point, zoom: number, { top, right, bottom, left }: Padding): View => ({
  ...shift(center, zoom, (left - right) / 2, (top - bottom) / 2),
  zoom,
});

/** The closest view that shows all points. */
export function fit(points: Point[], { width, height }: Size, padding: Padding, maxZoom: number): View {
  const spots = points.map(project);
  const xs = spots.map(({ x }) => x);
  const ys = spots.map(({ y }) => y);
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = (size: number, covered: number) => Math.max(size - covered - 2 * MARGIN_PX, 40);
  const zoomFor = (pixels: number, span: number) => Math.log2(pixels / (WORLD_PX * Math.max(span, 1e-9)));
  const zoom = Math.min(
    zoomFor(room(width, padding.left + padding.right), east - west),
    zoomFor(room(height, padding.top + padding.bottom), south - north),
    maxZoom,
  );
  return { ...unproject({ x: (west + east) / 2, y: (north + south) / 2 }), zoom };
}

/**
 * A natural flight between two views: it rises, crosses and comes down, higher for longer distances.
 * From "Smooth and efficient zooming and panning" by van Wijk and Nuij.
 */
export function flight(from: View, to: View, { width }: Size): (progress: number) => View {
  const CURVE = 1.42;
  const start = project(from);
  const end = project(to);
  // Distances are measured in screen widths at the start.
  const unit = width / worldWidth(from.zoom);
  // Goes the short way round the world.
  const dx = end.x - start.x - Math.round(end.x - start.x);
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy) / unit;
  const endWidth = 2 ** (from.zoom - to.zoom);

  const at = (share: number, screenWidth: number): View => ({
    ...unproject({ x: start.x + dx * share, y: start.y + dy * share }),
    zoom: from.zoom - Math.log2(screenWidth),
  });

  if (distance < 1e-4) return (progress) => at(progress, endWidth ** progress);

  const c2 = CURVE ** 2;
  const c4d2 = c2 ** 2 * distance ** 2;
  const r0 = -Math.asinh((endWidth ** 2 - 1 + c4d2) / (2 * c2 * distance));
  const r1 = -Math.asinh((endWidth ** 2 - 1 - c4d2) / (2 * endWidth * c2 * distance));
  return (progress) => {
    const r = r0 + (r1 - r0) * progress;
    const travelled = (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0)) / c2;
    return at(travelled / distance, Math.cosh(r0) / Math.cosh(r));
  };
}

/** Puts points that would overlap on screen into groups. Returns the positions of the points in the list. */
export function groupClose(points: Point[], zoom: number, closerThanPx: number): number[][] {
  const scale = worldWidth(zoom);
  const spots = points.map(project);
  const groups: number[][] = [];
  spots.forEach((spot, index) => {
    const near = groups.find(([first]) => {
      const other = spots[first!]!;
      return Math.hypot(spot.x - other.x, spot.y - other.y) * scale < closerThanPx;
    });
    if (near) near.push(index);
    else groups.push([index]);
  });
  return groups;
}
