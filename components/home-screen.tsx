"use client";

import { LocateFixed, MapPin, Minus, Navigation, Plus, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { categories, exampleNeeds } from "@/lib/categories";
import { MapView, type MapHandle } from "./map-view";

/** Shown until Section 2 lets people choose their own location. */
const START = { lng: 77.6408, lat: 12.9784 };
const START_PLACE = { area: "Indiranagar", city: "Bengaluru" };

/** How long to wait for the map before showing the full panel without it. */
const PATIENCE_MS = 3000;
/** How long the far-away view stays before the flight starts. */
const PAUSE_MS = 500;

const control =
  "grid size-11 place-items-center rounded-lg border border-line bg-card text-ink hover:bg-canvas lg:size-10";
const chip = "flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium lg:min-h-9";
const plainChip = "border-line bg-canvas hover:border-line-strong hover:bg-subtle";

export function HomeScreen() {
  const [opening, setOpening] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [need, setNeed] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [place, setPlace] = useState<{ area: string; city?: string }>(START_PLACE);
  const [notice, setNotice] = useState("");
  const typing = need.trim() !== "";

  const map = useRef<MapHandle>(null);
  const screen = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const getPadding = useCallback(() => {
    const laptop = window.matchMedia("(min-width: 64rem)").matches;
    return laptop
      ? { top: 0, right: 0, bottom: 0, left: 432 }
      : { top: 72, right: 0, bottom: panel.current?.offsetHeight ?? 0, left: 0 };
  }, []);
  const onReady = useCallback(() => setMapReady(true), []);
  const onFail = useCallback(() => {
    setMapFailed(true);
    setOpening(false);
  }, []);

  // Keeps the map buttons and the credit line above the sheet on phones.
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      screen.current?.style.setProperty("--sheet-height", `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (mapReady) map.current?.flyIn();
        setOpening(false);
      },
      mapReady ? PAUSE_MS : PATIENCE_MS,
    );
    return () => clearTimeout(timer);
  }, [mapReady]);

  // Any click or key press ends the opening flight.
  useEffect(() => {
    const skip = () => map.current?.skipFlight();
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  function changeNeed(next: string) {
    const willType = next.trim() !== "";
    if (willType !== typing) map.current?.leanIn(willType);
    if (willType) setCategory(null);
    setNeed(next);
  }

  function findMe() {
    setNotice("");
    if (!navigator.geolocation) {
      setNotice("This browser can't share your location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPlace({ area: "Current location" });
        map.current?.showUser({ lng: coords.longitude, lat: coords.latitude });
      },
      () => setNotice("We can't see your location."),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <main
      ref={screen}
      className="relative h-dvh overflow-hidden [--sheet:var(--sheet-height,0px)] lg:[--sheet:0px]"
    >
      <MapView ref={map} start={START} getPadding={getPadding} onReady={onReady} onFail={onFail} />

      <header className="absolute inset-x-3 top-3 flex items-center justify-between gap-3 rounded-card border border-line bg-card p-1.5 pl-3 lg:pointer-events-none lg:inset-x-4 lg:top-4 lg:border-0 lg:bg-transparent lg:p-0">
        <p className="flex items-center gap-2 text-lg font-bold lg:pointer-events-auto lg:h-13 lg:rounded-card lg:border lg:border-line lg:bg-card lg:px-4">
          <Navigation className="size-4.5" aria-hidden />
          Nearby
        </p>
        <div className="flex min-w-0 items-center gap-2 text-sm lg:pointer-events-auto lg:h-13 lg:rounded-card lg:border lg:border-line lg:bg-card lg:pr-2 lg:pl-3">
          <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
          <span className="truncate">
            {place.area}
            {place.city && <span className="hidden lg:inline">, {place.city}</span>}
          </span>
          <button
            type="button"
            className="min-h-11 rounded-lg border border-line bg-canvas px-3 font-semibold hover:bg-subtle lg:min-h-9"
          >
            Change
          </button>
        </div>
      </header>

      <div
        ref={panel}
        className={`absolute inset-x-0 bottom-0 max-h-[65dvh] overflow-y-auto rounded-t-2xl border border-line bg-card p-4 transition-transform duration-1000 ease-in-out motion-reduce:transition-none lg:inset-x-auto lg:top-[84px] lg:bottom-auto lg:left-4 lg:max-h-[calc(100dvh-100px)] lg:w-[400px] lg:rounded-card lg:p-5 ${
          opening ? "lg:translate-x-[calc(50vw-216px)] lg:translate-y-[calc(50dvh-84px-50%)]" : ""
        }`}
      >
        <Collapsible open={!typing}>
          <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">What do you need?</h1>
          <p className="mt-1.5 hidden text-muted lg:block">
            Describe what happened or what you are looking for in plain words.
          </p>
          <div className="h-4" />
        </Collapsible>

        <form role="search" className="flex gap-2" onSubmit={(event) => event.preventDefault()}>
          <div className="relative min-w-0 flex-1">
            <Search className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              ref={input}
              type="text"
              value={need}
              onChange={(event) => changeNeed(event.target.value)}
              placeholder="Try: my phone screen cracked"
              aria-label="What do you need?"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={200}
              className={`h-12 w-full rounded-lg border border-line bg-canvas pl-9 text-base text-ellipsis placeholder:text-muted ${
                need === "" ? "pr-2" : "pr-10"
              }`}
            />
            {need !== "" && (
              <button
                type="button"
                aria-label="Clear"
                onClick={() => {
                  changeNeed("");
                  input.current?.focus();
                }}
                className="absolute top-1/2 right-0 grid h-12 w-10 -translate-y-1/2 place-items-center text-muted hover:text-ink"
              >
                <X className="size-4.5" aria-hidden />
              </button>
            )}
          </div>
          <button type="submit" className="h-12 rounded-lg bg-accent px-4 font-semibold text-white hover:bg-accent-dark">
            Search
          </button>
        </form>

        <Collapsible open={!typing && !opening}>
          <h2 className="pt-4 pb-2 text-sm font-medium text-muted">Browse by category</h2>
          <div className="flex flex-wrap gap-2">
            {categories.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={category === id}
                onClick={() => setCategory(category === id ? null : id)}
                className={`${chip} ${
                  category === id ? "border-accent bg-accent text-white hover:bg-accent-dark" : plainChip
                }`}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <h2 className="pt-4 pb-2 text-sm font-medium text-muted">Example needs</h2>
          <div className="flex flex-wrap gap-2">
            {exampleNeeds.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  changeNeed(example);
                  input.current?.focus();
                }}
                className={`${chip} border-line bg-card hover:border-line-strong hover:bg-subtle`}
              >
                {example}
              </button>
            ))}
          </div>
        </Collapsible>
      </div>

      <div className="absolute right-3 bottom-[calc(var(--sheet)+12px)] flex flex-col gap-2 lg:bottom-12">
        <button type="button" className={control} aria-label="Show my location" onClick={findMe}>
          <LocateFixed className="size-5" aria-hidden />
        </button>
        <button type="button" className={control} aria-label="Zoom in" onClick={() => map.current?.zoomBy(1)}>
          <Plus className="size-5" aria-hidden />
        </button>
        <button type="button" className={control} aria-label="Zoom out" onClick={() => map.current?.zoomBy(-1)}>
          <Minus className="size-5" aria-hidden />
        </button>
      </div>

      <div role="status" className="absolute inset-x-3 top-20 flex justify-center lg:top-[84px] lg:left-[440px]">
        {(mapFailed || notice) && (
          <p className="rounded-card border border-line bg-card px-4 py-3 text-sm">
            {mapFailed ? "The map could not load. Check your connection, then reload the page." : notice}
          </p>
        )}
      </div>
    </main>
  );
}

/** Opens and closes smoothly. While closed, its buttons can't be reached with the keyboard. */
function Collapsible({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-500 ease-in-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
