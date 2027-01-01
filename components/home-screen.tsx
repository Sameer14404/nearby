"use client";

import { LocateFixed, MapPin, MapPinOff, Minus, Navigation, Plus } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { readLocation, type Area } from "@/lib/area";
import { mapsSearchUrl, type SearchResult } from "@/lib/place";
import { urgentIn } from "@/lib/urgent";
import { CurrentLocationButton, locationProblems } from "./current-location-button";
import { LocationForm } from "./location-form";
import { LocationPanel } from "./location-panel";
import { MapView, type MapHandle } from "./map-view";
import { NeedPanel } from "./need-panel";
import { PlaceDetails } from "./place-details";
import { Results } from "./results";
import { useLocation } from "./use-location";
import { UrgentCard } from "./urgent-card";
import { useSearch, type Wanted } from "./use-search";

/** How long the opening view waits for the map and the location before showing the full panel anyway. */
const PATIENCE_MS = 3000;
/** How long the far-away view stays before the flight starts. */
const PAUSE_MS = 500;

const control =
  "grid size-11 place-items-center rounded-lg border border-line bg-card text-ink hover:bg-canvas lg:size-10";

export function HomeScreen() {
  const { location, target, status, problem: locationProblem, choose, findMe } = useLocation();
  const [opening, setOpening] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [changing, setChanging] = useState<"no" | "open" | "blocked">("no");
  const [need, setNeed] = useState("");
  /** What was searched for. Stays until the box is cleared, and runs again when the location changes. */
  const [active, setActive] = useState<Wanted | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState<{ id: string; from: SearchResult } | null>(null);
  const { loading, result, question, problem, retry } = useSearch(active, target);
  const blocked = status === "blocked";
  /** With a problem, the result is from an earlier search, so it says nothing about this one. */
  const urgent = active && (urgentIn(active.text) ?? (problem ?? result)?.urgent);
  /** The place whose details are open. They belong to one set of results, and close when new ones arrive. */
  const open = (details?.from === result && result?.places.find(({ id }) => id === details?.id)) || null;
  const openId = open?.id ?? null;

  const map = useRef<MapHandle>(null);
  const screen = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listTop = useRef(0);
  const returnTo = useRef<string | null>(null);
  const flown = useRef(false);
  const hasResults = useRef(false);

  const getPadding = useCallback(() => {
    const laptop = window.matchMedia("(min-width: 64rem)").matches;
    // The space at the top and right keeps pointers and labels clear of the location box and the map buttons.
    return laptop
      ? { top: 112, right: 72, bottom: 0, left: 432 }
      : { top: 72, right: 48, bottom: 0, left: 0 };
  }, []);
  const onReady = useCallback(() => setMapReady(true), []);
  const onFail = useCallback(() => setMapFailed(true), []);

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
    const timer = setTimeout(() => setOpening(false), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    hasResults.current = Boolean(result?.places.length);
  }, [result]);

  useEffect(() => {
    if (!mapReady || !target) return;
    const timer = setTimeout(
      () => {
        flown.current = true;
        // A search can finish before the map has loaded. Then the results are already on screen.
        if (!hasResults.current) map.current?.goTo(target);
        setOpening(false);
      },
      flown.current ? 0 : PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [mapReady, target]);

  // New results: show all of them, together with the place they are measured from.
  useEffect(() => {
    if (!mapReady || !target || !result?.places.length) return;
    map.current?.show([target, ...result.places]);
  }, [mapReady, result, target]);

  // Details start at the top. Going back returns to the same card, at the same height in the list.
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    if (openId) {
      box.scrollTop = 0;
    } else if (returnTo.current) {
      box.scrollTop = listTop.current;
      const button = box.querySelector<HTMLElement>(`[data-details="${CSS.escape(returnTo.current)}"]`);
      button?.focus({ preventScroll: true });
      returnTo.current = null;
    }
  }, [openId]);

  // Any click or key press ends a flight early.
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
    const typing = next.trim() !== "";
    if (!active) map.current?.leanIn(typing);
    setNeed(next);
  }

  function search(next: string, picked = false) {
    const text = next.trim();
    setNeed(next);
    if (text.length < 2) return;
    if (openId) closeDetails();
    setSelected(null);
    // The same words again would change nothing, except after a problem or when they were only typed before.
    if (active?.text === text && (active.picked || !picked)) {
      if (problem) retry();
    } else {
      setActive({ text, picked });
    }
  }

  function clearSearch() {
    setNeed("");
    setDetails(null);
    setSelected(null);
    setActive(null);
    map.current?.leanIn(false);
    if (active && target) map.current?.goTo(target);
  }

  function select(id: string) {
    setSelected(id);
    const place = result?.places.find((found) => found.id === id);
    if (place) map.current?.focus(place);
  }

  function openDetails(id: string) {
    const place = result?.places.find((found) => found.id === id);
    if (!result || !place) return;
    if (!openId) listTop.current = list.current?.scrollTop ?? 0;
    setSelected(id);
    setDetails({ id, from: result });
    map.current?.openPlace(place);
  }

  function closeDetails() {
    returnTo.current = openId;
    setDetails(null);
    map.current?.closePlace();
  }

  function closePanel() {
    setChanging("no");
    changeButton.current?.focus();
  }

  function chooseArea(area: Area) {
    setDetails(null);
    setSelected(null);
    choose({ ...area, isMe: false });
    if (changing !== "no") closePanel();
  }

  async function goToMe() {
    const outcome = await findMe(location);
    if (outcome === "replaced") return;
    if (outcome === "found") setDetails(null);
    // Without a location the blocked card takes over, so the panel is only needed when there is one.
    if (outcome !== "found" && location) setChanging("blocked");
    else if (changing !== "no") closePanel();
  }

  return (
    <main
      ref={screen}
      className="relative h-dvh overflow-hidden bg-[#f2f0eb] [--sheet:var(--sheet-height,0px)] lg:[--sheet:0px]"
    >
      <MapView
        ref={map}
        getStart={readLocation}
        getPadding={getPadding}
        me={target?.isMe ? target : null}
        places={result?.places ?? []}
        selected={selected}
        detailsOpen={open !== null}
        onSelect={open ? openDetails : select}
        onDetails={openDetails}
        onReady={onReady}
        onFail={onFail}
      />

      <header className="absolute inset-x-3 top-3 flex items-center justify-between gap-3 rounded-card border border-line bg-card p-1.5 pl-3 lg:pointer-events-none lg:inset-x-4 lg:top-4 lg:border-0 lg:bg-transparent lg:p-0">
        <p className="flex items-center gap-2 text-lg font-bold lg:pointer-events-auto lg:h-13 lg:rounded-card lg:border lg:border-line lg:bg-card lg:px-4">
          <Navigation className="size-4.5" aria-hidden />
          Nearby
        </p>
        <div className="flex min-w-0 items-center gap-2 text-sm lg:pointer-events-auto lg:h-13 lg:max-w-[360px] lg:rounded-card lg:border lg:border-line lg:bg-card lg:pr-2 lg:pl-3">
          <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
          <span className={`truncate ${location ? "" : "text-muted"}`}>
            {location ? location.name : blocked ? "Location not set" : "Finding you…"}
            {location?.city && <span className="hidden lg:inline">, {location.city}</span>}
          </span>
          <button
            ref={changeButton}
            type="button"
            aria-expanded={changing !== "no"}
            onClick={() => (changing === "no" ? setChanging("open") : closePanel())}
            className="min-h-11 rounded-lg border border-line bg-canvas px-3 font-semibold hover:bg-subtle lg:min-h-9"
          >
            Change
          </button>
        </div>
      </header>

      <div
        ref={panel}
        className={`absolute inset-x-0 bottom-0 flex flex-col rounded-t-2xl border border-line bg-card p-4 transition-transform duration-1000 ease-in-out motion-reduce:transition-none lg:inset-x-auto lg:top-[84px] lg:bottom-auto lg:left-4 lg:max-h-[calc(100dvh-124px)] lg:w-[400px] lg:rounded-card lg:p-5 ${
          active && !blocked ? "h-[55dvh] pb-0 lg:h-auto lg:pb-0" : "max-h-[65dvh] overflow-y-auto"
        } ${
          opening && !active && !blocked && !mapFailed
            ? "lg:translate-x-[calc(50vw-216px)] lg:translate-y-[calc(50dvh-84px-50%)]"
            : ""
        }`}
      >
        {blocked ? (
          <>
            {urgent && <UrgentCard urgent={urgent} />}
            <div className="mb-4 flex gap-3">
              <MapPinOff className="mt-1 size-5 shrink-0" aria-hidden />
              <div>
                <h1 className="text-xl font-bold">{locationProblems[locationProblem ?? "unavailable"].title}</h1>
                <p className="mt-1 text-muted">Enter a neighbourhood or city to find places around it.</p>
              </div>
            </div>
            <LocationForm
              placeholder="e.g. Indiranagar, Bengaluru"
              buttonClass="bg-accent hover:bg-accent-dark"
              current={location}
              onChoose={chooseArea}
            />
            <div className="mt-4 border-t border-line pt-4">
              <CurrentLocationButton onFind={goToMe} />
              <p className="mt-2 text-xs text-muted">{locationProblems[locationProblem ?? "unavailable"].help}</p>
            </div>
          </>
        ) : (
          <>
            <NeedPanel
              opening={opening && !mapFailed}
              searching={active !== null}
              need={need}
              onNeed={changeNeed}
              onSearch={search}
              onClear={clearSearch}
            />
            {active && (
              <div
                ref={list}
                className="-mx-4 mt-4 min-h-0 flex-1 overflow-y-auto border-t border-line px-4 pt-4 pb-4 lg:-mx-5 lg:px-5"
              >
                {open ? (
                  <PlaceDetails place={open} onBack={closeDetails} />
                ) : (
                  <>
                    {urgent && <UrgentCard urgent={urgent} />}
                    <Results
                      areaName={location?.isMe ? "you" : (location?.name ?? null)}
                      loading={loading}
                      result={result}
                      question={question}
                      problem={problem}
                      mapsUrl={mapsSearchUrl(active.text, location)}
                      selected={selected}
                      onSelect={select}
                      onDetails={openDetails}
                      onPick={(kind) => search(kind, true)}
                      onClear={clearSearch}
                      onRetry={retry}
                      onChangeLocation={() => setChanging("open")}
                    />
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="absolute right-3 bottom-[calc(var(--sheet)+28px)] flex flex-col gap-2 lg:bottom-10">
        <button type="button" className={control} aria-label="Show my location" onClick={() => void goToMe()}>
          <LocateFixed className="size-5" aria-hidden />
        </button>
        <button type="button" className={control} aria-label="Zoom in" onClick={() => map.current?.zoomBy(1)}>
          <Plus className="size-5" aria-hidden />
        </button>
        <button type="button" className={control} aria-label="Zoom out" onClick={() => map.current?.zoomBy(-1)}>
          <Minus className="size-5" aria-hidden />
        </button>
      </div>

      {changing !== "no" && (
        <LocationPanel
          current={location}
          problem={changing === "blocked" ? locationProblem : null}
          onUseCurrent={goToMe}
          onChoose={chooseArea}
          onClose={closePanel}
        />
      )}

      <div
        role="status"
        className="pointer-events-none absolute inset-x-3 top-20 flex justify-center lg:top-[84px] lg:left-[440px]"
      >
        {mapFailed && (
          <p className="rounded-card border border-line bg-card px-4 py-3 text-sm">
            The map could not load. Check your connection, then reload the page.
          </p>
        )}
      </div>
    </main>
  );
}
