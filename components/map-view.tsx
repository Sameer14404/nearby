"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibreMap, Marker, PaddingOptions, StyleSpecification } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { applyDesign, MAP_STYLE_URL } from "@/lib/map-style";

export type Point = { lng: number; lat: number };

export type MapHandle = {
  /** The opening flight, from the whole city down to street level. */
  flyIn: () => void;
  /** Ends the opening flight early. Does nothing when it is already over. */
  skipFlight: () => void;
  /** Moves slightly closer while someone types, and back when the box is empty again. */
  leanIn: (closer: boolean) => void;
  zoomBy: (steps: number) => void;
  showUser: (point: Point) => void;
};

type Props = {
  ref: Ref<MapHandle>;
  start: Point;
  /** The part of the screen covered by panels, so that places are centered in the part people can see. */
  getPadding: () => PaddingOptions;
  onReady: () => void;
  onFail: () => void;
};

const CITY_ZOOM = 10;
const STREET_ZOOM = 14.5;
const LEAN = 0.7;

export function MapView({ ref, start, getPadding, onReady, onFail }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const user = useRef<Marker | null>(null);
  /** False until the opening flight has ended or been skipped. */
  const arrived = useRef(false);
  /** The zoom to return to after typing. Empty when the person has zoomed by themselves. */
  const zoomBeforeTyping = useRef<number | null>(null);
  const first = useRef({ start, getPadding, onReady, onFail });

  useEffect(() => {
    const { start, getPadding, onReady, onFail } = first.current;
    const stop = new AbortController();

    async function load() {
      const [maplibre, response] = await Promise.all([
        import("maplibre-gl"),
        fetch(MAP_STYLE_URL, { signal: stop.signal }),
      ]);
      if (!response.ok) throw new Error(`Map style returned ${response.status}`);
      const style = applyDesign((await response.json()) as StyleSpecification);
      if (stop.signal.aborted || !container.current) return;

      maplibre.setWorkerUrl(new URL("/maplibre/maplibre-gl-worker.mjs", location.origin).href);
      const created = new maplibre.Map({
        container: container.current,
        style,
        center: start,
        zoom: CITY_ZOOM,
        attributionControl: { compact: false },
      });
      map.current = created;
      created.setPadding(getPadding());
      created.on("zoomstart", (event) => {
        if (event.originalEvent) zoomBeforeTyping.current = null;
      });
      created.once("load", onReady);
    }

    load().catch((error: unknown) => {
      if (stop.signal.aborted) return;
      console.error(error);
      onFail();
    });

    return () => {
      stop.abort();
      map.current?.remove();
      map.current = null;
      user.current = null;
      arrived.current = false;
    };
  }, []);

  useImperativeHandle(ref, () => {
    const land = (zoom: number, duration: number) =>
      map.current?.easeTo({ center: start, zoom, padding: getPadding(), duration });

    return {
      flyIn() {
        const current = map.current;
        if (!current || arrived.current) return;
        current.flyTo({ center: start, zoom: STREET_ZOOM, padding: getPadding(), duration: 3200 });
        current.once("moveend", () => {
          arrived.current = true;
        });
      },
      skipFlight() {
        if (!map.current || arrived.current) return;
        arrived.current = true;
        land(STREET_ZOOM, 400);
      },
      leanIn(closer) {
        const current = map.current;
        if (!current) return;
        if (closer && !arrived.current) {
          arrived.current = true;
          zoomBeforeTyping.current = STREET_ZOOM;
          land(STREET_ZOOM + LEAN, 700);
        } else if (closer) {
          zoomBeforeTyping.current = current.getZoom();
          current.easeTo({ zoom: current.getZoom() + LEAN, padding: getPadding(), duration: 700 });
        } else if (zoomBeforeTyping.current !== null) {
          current.easeTo({ zoom: zoomBeforeTyping.current, padding: getPadding(), duration: 700 });
          zoomBeforeTyping.current = null;
        }
      },
      zoomBy(steps) {
        const current = map.current;
        if (!current) return;
        zoomBeforeTyping.current = null;
        current.easeTo({ zoom: current.getZoom() + steps, duration: 300 });
      },
      async showUser(point) {
        const { Marker } = await import("maplibre-gl");
        const current = map.current;
        if (!current) return;
        if (!user.current) {
          const dot = document.createElement("div");
          dot.className = "you-are-here";
          user.current = new Marker({ element: dot }).setLngLat(point).addTo(current);
        }
        user.current.setLngLat(point);
        current.flyTo({ center: point, zoom: STREET_ZOOM, padding: getPadding() });
      },
    };
  }, [start, getPadding]);

  // MapLibre sets its own position on the element it fills, so the outer one does the positioning.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="size-full" />
    </div>
  );
}
