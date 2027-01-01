"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import type { Point } from "@/lib/area";
import { centerFor, fit, flight, viewAt, type Padding, type View } from "@/lib/camera";
import { createLayer, loadGoogleMaps, type Layer } from "@/lib/google-maps";
import { mapStyle, WATER } from "@/lib/map-style";
import type { Place } from "@/lib/place";
import { Pinned, Pointers } from "./pointers";

export type MapHandle = {
  /** Flies to the place that searches start from. */
  goTo: (place: Point) => void;
  /** Moves so that all of these points can be seen. */
  show: (points: Point[]) => void;
  /** Glides to one place, and closer if the map is far away. */
  focus: (place: Point) => void;
  /** Goes closer to one place while its details are open, and remembers the view to return to. */
  openPlace: (place: Point) => void;
  /** Returns to the view from before the details were opened. */
  closePlace: () => void;
  /** Ends a movement early, at its destination. Does nothing when the map stands still. */
  skipFlight: () => void;
  /** Moves slightly closer while someone types, and back when the box is empty again. */
  leanIn: (typing: boolean) => void;
  zoomBy: (steps: number) => void;
};

type Props = {
  ref: Ref<MapHandle>;
  /** Where the map opens, before it flies in. Without a place it shows the whole world. */
  getStart: () => Point | null;
  /** The part of the map covered by panels, so that places are centered in the part people can see. */
  getPadding: () => Padding;
  /** The person's own position, shown as a blue dot. */
  me: Point | null;
  places: Place[];
  selected: string | null;
  detailsOpen: boolean;
  onSelect: (id: string) => void;
  onDetails: (id: string) => void;
  onReady: () => void;
  onFail: () => void;
};

const WORLD: View = { lng: 60, lat: 20, zoom: 2.6 };
const CITY_ZOOM = 11;
const STREET_ZOOM = 15.5;
const PLACE_ZOOM = 17.5;
const CLOSEST_ZOOM = 20;
const LEAN = 0.7;
const FLIGHT_MS = 3200;
const SHOW_MS = 1200;
const FOCUS_MS = 700;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

type Engine = {
  map: google.maps.Map;
  size: () => { width: number; height: number };
  move: (to: View, duration: number) => void;
  stop: () => void;
};

export function MapView({
  ref,
  getStart,
  getPadding,
  me,
  places,
  selected,
  detailsOpen,
  onSelect,
  onDetails,
  onReady,
  onFail,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [layer, setLayer] = useState<Layer | null>(null);
  /** How close the map is once it stands still, which decides which pointers overlap. */
  const [zoom, setZoom] = useState(STREET_ZOOM);

  /** Where the current movement ends. Empty when the map stands still. */
  const destination = useRef<View | null>(null);
  const typing = useRef(false);
  /** The zoom to return to after typing. Empty when the person has zoomed by themselves. */
  const zoomBeforeTyping = useRef<number | null>(null);
  /** The view to return to when the details close. Empty when they are not open. */
  const beforeDetails = useRef<View | null>(null);
  const first = useRef({ getStart, getPadding, onReady, onFail });

  useEffect(() => {
    const { getStart, getPadding, onReady, onFail } = first.current;
    const element = container.current!;
    const stopped = new AbortController();
    let created: Layer | null = null;

    async function load() {
      await loadGoogleMaps();
      if (stopped.signal.aborted) return;

      const size = () => ({ width: element.offsetWidth, height: element.offsetHeight });
      // Any further out, and the map would end before the screen does.
      const furthest = () => Math.max(2, Math.log2(size().height / 256));
      const start = getStart();
      const opening: View = start ? { ...start, zoom: CITY_ZOOM } : { ...WORLD, zoom: Math.max(WORLD.zoom, furthest()) };
      const map = new google.maps.Map(element, {
        center: centerFor(opening, getPadding()),
        zoom: opening.zoom,
        minZoom: 2,
        maxZoom: CLOSEST_ZOOM,
        styles: mapStyle,
        backgroundColor: WATER,
        disableDefaultUI: true,
        clickableIcons: false,
        gestureHandling: "greedy",
        isFractionalZoomEnabled: true,
      });

      let frame = 0;
      const stop = () => {
        cancelAnimationFrame(frame);
        destination.current = null;
      };
      const move = (to: View, duration: number) => {
        stop();
        const padding = getPadding();
        const center = map.getCenter()!;
        const path = flight(viewAt(center.toJSON(), map.getZoom()!, padding), to, size());
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const begin = performance.now();
        destination.current = to;

        const step = (now: number) => {
          const progress = calm ? 1 : Math.min(Math.max((now - begin) / duration, 0), 1);
          const view = progress === 1 ? to : path(ease(progress));
          const seen = { ...view, zoom: Math.max(view.zoom, furthest()) };
          map.moveCamera({ center: centerFor(seen, padding), zoom: seen.zoom });
          if (progress < 1) frame = requestAnimationFrame(step);
          else destination.current = null;
        };
        frame = requestAnimationFrame(step);
      };

      // The person always wins over a movement of ours.
      const takeOver = (event: Event) => {
        if (event instanceof TouchEvent && event.touches.length < 2) return;
        stop();
        zoomBeforeTyping.current = null;
      };
      const options = { signal: stopped.signal, passive: true, capture: true };
      element.addEventListener("wheel", takeOver, options);
      element.addEventListener("dblclick", takeOver, options);
      element.addEventListener("touchstart", takeOver, options);
      map.addListener("dragstart", stop);
      map.addListener("idle", () => setZoom(map.getZoom()!));

      engine.current = { map, size, move, stop };
      created = createLayer(map);
      setLayer(created);
      google.maps.event.addListenerOnce(map, "tilesloaded", onReady);
    }

    window.gm_authFailure = () => {
      if (!stopped.signal.aborted && process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY) onFail();
    };
    load().catch((error: unknown) => {
      if (stopped.signal.aborted) return;
      console.error(error);
      onFail();
    });

    return () => {
      stopped.abort();
      engine.current?.stop();
      if (engine.current) google.maps.event.clearInstanceListeners(engine.current.map);
      engine.current = null;
      created?.remove();
      setLayer(null);
      element.replaceChildren();
    };
  }, []);

  useImperativeHandle(ref, () => {
    /** Where the map is, or where it will be once it stops. New movements start from there, not from halfway. */
    const settledView = ({ map }: Engine) =>
      destination.current ?? viewAt(map.getCenter()!.toJSON(), map.getZoom()!, getPadding());
    /** While someone types, the map ends up slightly closer than it would otherwise. */
    const lean = (to: View): View => {
      zoomBeforeTyping.current = typing.current ? to.zoom : null;
      return typing.current ? { ...to, zoom: to.zoom + LEAN } : to;
    };

    return {
      goTo(place) {
        beforeDetails.current = null;
        engine.current?.move(lean({ lng: place.lng, lat: place.lat, zoom: STREET_ZOOM }), FLIGHT_MS);
      },
      show(points) {
        const current = engine.current;
        if (!current || points.length === 0) return;
        typing.current = false;
        zoomBeforeTyping.current = null;
        beforeDetails.current = null;
        current.move(fit(points, current.size(), getPadding(), 17), SHOW_MS);
      },
      focus(place) {
        const current = engine.current;
        if (!current) return;
        zoomBeforeTyping.current = null;
        const zoom = Math.max(settledView(current).zoom, 16);
        current.move({ lng: place.lng, lat: place.lat, zoom }, FOCUS_MS);
      },
      openPlace(place) {
        const current = engine.current;
        if (!current) return;
        const view = settledView(current);
        beforeDetails.current ??= view;
        zoomBeforeTyping.current = null;
        current.move({ lng: place.lng, lat: place.lat, zoom: Math.max(view.zoom, PLACE_ZOOM) }, FOCUS_MS);
      },
      closePlace() {
        const view = beforeDetails.current;
        beforeDetails.current = null;
        if (view) engine.current?.move(view, FOCUS_MS);
      },
      skipFlight() {
        if (destination.current) engine.current?.move(destination.current, 400);
      },
      leanIn(isTyping) {
        if (isTyping === typing.current) return;
        typing.current = isTyping;
        const current = engine.current;
        if (!current) return;
        if (isTyping) {
          current.move(lean(settledView(current)), FOCUS_MS);
        } else if (zoomBeforeTyping.current !== null) {
          current.move({ ...settledView(current), zoom: zoomBeforeTyping.current }, FOCUS_MS);
          zoomBeforeTyping.current = null;
        }
      },
      zoomBy(steps) {
        const current = engine.current;
        if (!current) return;
        zoomBeforeTyping.current = null;
        const view = settledView(current);
        current.move({ ...view, zoom: Math.min(view.zoom + steps, CLOSEST_ZOOM) }, 300);
      },
    };
  }, [getPadding]);

  // Google sets its own position on the element it fills, so the outer one does the positioning.
  return (
    <div className="absolute inset-x-0 top-0 bottom-[var(--sheet)]">
      <div ref={container} className="size-full" />
      {layer &&
        createPortal(
          <>
            {me && (
              <Pinned layer={layer} point={me} className="z-0">
                <div className="you-are-here" role="img" aria-label="You are here" />
              </Pinned>
            )}
            <Pointers
              layer={layer}
              places={places}
              selected={selected}
              zoom={zoom}
              detailsOpen={detailsOpen}
              onSelect={onSelect}
              onDetails={onDetails}
              onOpenGroup={(group) => {
                const current = engine.current;
                if (current) current.move(fit(group, current.size(), getPadding(), CLOSEST_ZOOM), FOCUS_MS);
              }}
            />
          </>,
          layer.element,
        )}
    </div>
  );
}
