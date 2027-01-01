import type { Point } from "./area";

declare global {
  interface Window {
    /** Google calls this when it refuses the key. */
    gm_authFailure?: () => void;
    startNearbyMap?: () => void;
  }
}

let loading: Promise<void> | null = null;

/** Adds Google's map script to the page once. */
export function loadGoogleMaps(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
    if (!key) console.warn("NEXT_PUBLIC_GOOGLE_MAPS_KEY is missing, so Google shows a test map without our colors.");
    const script = document.createElement("script");
    const query = new URLSearchParams({ v: "weekly", loading: "async", callback: "startNearbyMap", language: "en" });
    if (key) query.set("key", key);
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    script.async = true;
    window.startNearbyMap = resolve;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Google Maps did not load"));
    };
    document.head.append(script);
  }).then(async () => {
    await google.maps.importLibrary("maps");
  });
  return loading;
}

/** Keeps our own elements, such as pointers, in the right place on the map. */
export type Layer = {
  element: HTMLElement;
  /** Ties an element to a point. Returns a function that lets it go. */
  pin: (element: HTMLElement, point: Point) => () => void;
  remove: () => void;
};

export function createLayer(map: google.maps.Map): Layer {
  const pinned = new Map<HTMLElement, Point>();
  const element = document.createElement("div");
  const overlay = new google.maps.OverlayView();

  function position(child: HTMLElement, point: Point) {
    const spot = overlay.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(point));
    if (!spot) return;
    child.style.left = `${spot.x}px`;
    child.style.top = `${spot.y}px`;
  }

  overlay.onAdd = () => overlay.getPanes()?.overlayMouseTarget.append(element);
  overlay.draw = () => pinned.forEach((point, child) => position(child, point));
  overlay.onRemove = () => element.remove();
  overlay.setMap(map);

  return {
    element,
    pin(child, point) {
      pinned.set(child, point);
      position(child, point);
      return () => pinned.delete(child);
    },
    remove: () => overlay.setMap(null),
  };
}
