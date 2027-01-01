"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readLocation, saveLocation, type Area, type Point, type SavedLocation } from "@/lib/area";

type Status = "finding" | "ready" | "blocked";

/** Why the person's own position is missing: they or their browser said no, or the device can't tell. */
export type LocationProblem = "denied" | "unavailable";

function askDevice(options: PositionOptions): Promise<Point> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lng: coords.longitude, lat: coords.latitude }),
      reject,
      options,
    );
  });
}

const DENIED = 1;

async function getPosition(): Promise<Point | LocationProblem> {
  if (!navigator.geolocation) return "unavailable";
  // The quick way uses nearby Wi-Fi. When that finds nothing, GPS often still does.
  for (const options of [
    { timeout: 8000, maximumAge: 60_000 },
    { timeout: 12_000, maximumAge: 60_000, enableHighAccuracy: true },
  ]) {
    try {
      return await askDevice(options);
    } catch (error) {
      if ((error as GeolocationPositionError).code === DENIED) return "denied";
    }
  }
  return "unavailable";
}

async function fetchAreaAt(point: Point): Promise<Area | null> {
  try {
    const response = await fetch("/api/areas", { method: "POST", body: JSON.stringify(point) });
    return response.ok ? ((await response.json()) as { area: Area | null }).area : null;
  } catch {
    return null;
  }
}

/** Keeps track of where searches start: the person's own position, or an area they typed. */
export function useLocation() {
  const [location, setLocation] = useState<SavedLocation | null>(null);
  /** Where the map should fly. Changes on every choice, but not when only the name arrives later. */
  const [target, setTarget] = useState<SavedLocation | null>(null);
  const [status, setStatus] = useState<Status>("finding");
  const [problem, setProblem] = useState<LocationProblem | null>(null);
  /** Goes up with every choice, so a slow answer never replaces a newer one. */
  const latest = useRef(0);

  const startFrom = useCallback((next: SavedLocation) => {
    latest.current += 1;
    setLocation(next);
    setTarget(next);
    setStatus("ready");
  }, []);

  const choose = useCallback(
    (next: SavedLocation) => {
      startFrom(next);
      saveLocation(next);
    },
    [startFrom],
  );

  /** Adds the name of the area to a position, unless another place was chosen meanwhile. */
  const nameMyArea = useCallback(async (point: Point) => {
    const chosen = latest.current;
    const area = await fetchAreaAt(point);
    if (!area || chosen !== latest.current) return;
    const named = { ...area, ...point, isMe: true };
    setLocation(named);
    saveLocation(named);
  }, []);

  /** Finds the person, unless they choose another place first. */
  const findMe = useCallback(
    async (fallback: SavedLocation | null): Promise<LocationProblem | "found" | "replaced"> => {
      const mine = (latest.current += 1);
      const point = await getPosition();
      if (typeof point === "string") {
        setProblem(point);
        if (mine !== latest.current) return "replaced";
        setStatus(fallback ? "ready" : "blocked");
        return point;
      }
      setProblem(null);
      if (mine !== latest.current) return "replaced";
      choose({ ...point, name: "Current location", isMe: true });
      void nameMyArea(point);
      return "found";
    },
    [choose, nameMyArea],
  );

  useEffect(() => {
    async function start() {
      const saved = readLocation();
      // Where someone was last time is only a starting point, until their device confirms it.
      // It is not saved again, so the app keeps looking for them on later visits.
      if (saved) startFrom({ ...saved, isMe: false });
      if (!saved || saved.isMe) await findMe(saved);
    }
    void start();
  }, [startFrom, findMe]);

  // Allowing location in the browser's settings works straight away, without reloading the page.
  useEffect(() => {
    if (problem !== "denied") return;
    const stop = new AbortController();
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => {
        permission.addEventListener(
          "change",
          () => {
            if (permission.state === "granted") void findMe(location);
          },
          { signal: stop.signal },
        );
      })
      .catch(() => undefined);
    return () => stop.abort();
  }, [problem, findMe, location]);

  return { location, target, status, problem, choose, findMe };
}
