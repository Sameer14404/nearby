"use client";

import { ArrowRight, SearchX } from "lucide-react";
import { useEffect, useRef } from "react";
import { distanceText, type Place, type SearchResult } from "@/lib/place";
import { PlaceFacts } from "./place-facts";
import { SearchProblemCard } from "./search-problem";
import type { SearchProblem } from "./use-search";

type Props = ListProps & {
  loading: boolean;
  result: SearchResult | null;
  problem: SearchProblem | null;
  /** The same search on Google Maps. */
  mapsUrl: string;
  onSearch: (need: string) => void;
  onClear: () => void;
  onRetry: () => void;
  onChangeLocation: () => void;
};

export function Results({
  loading,
  result,
  problem,
  mapsUrl,
  onSearch,
  onClear,
  onRetry,
  onChangeLocation,
  ...list
}: Props) {
  const { areaName } = list;
  if (loading) {
    return (
      <div role="status">
        <h2 className="font-semibold">{areaName ? `Finding places near ${areaName}` : "Finding you first…"}</h2>
        <div className="mt-3 space-y-2.5" aria-hidden>
          {[0, 1, 2].map((card) => (
            <div key={card} className="flex gap-3 rounded-card border border-line p-3.5">
              <div className="size-7 shrink-0 animate-pulse rounded-full bg-subtle motion-reduce:animate-none" />
              <div className="flex-1 animate-pulse space-y-2.5 pt-1 motion-reduce:animate-none">
                <div className="h-3.5 w-3/5 rounded bg-subtle" />
                <div className="h-3 w-2/5 rounded bg-subtle" />
                <div className="h-3 w-4/5 rounded bg-subtle" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (problem) {
    return (
      <>
        <SearchProblemCard problem={problem} mapsUrl={mapsUrl} onRetry={onRetry} />
        {result && result.places.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <PlaceList {...list} result={result} isEarlier />
          </div>
        )}
      </>
    );
  }

  if (!result) return null;
  if (result.places.length > 0) return <PlaceList {...list} result={result} />;

  const { showing, radius, instead } = result;
  return (
    <>
      <div role="status">
        <SearchX className="mb-2 size-5" aria-hidden />
        <h2 className="text-lg font-bold wrap-anywhere">
          No {showing} within {radius / 1000} km.
        </h2>
        <p className="mt-1 text-muted">
          {instead ? "Try a similar kind of place" : "Try other words or a category"}, or search around another area.
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => (instead ? onSearch(instead) : onClear())}
          className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
        >
          {instead ? `Try ${instead}` : "See categories"}
        </button>
        <button
          type="button"
          onClick={onChangeLocation}
          className="h-11 rounded-lg border border-line bg-canvas px-4 text-sm font-semibold hover:bg-subtle"
        >
          Change location
        </button>
      </div>
    </>
  );
}

type ListProps = {
  areaName: string | null;
  selected: string | null;
  onSelect: (id: string) => void;
  onDetails: (id: string) => void;
};

function PlaceList({ result, areaName, selected, onSelect, onDetails, isEarlier = false }: ListProps & {
  result: SearchResult;
  /** True when a newer search failed and these are still on screen. */
  isEarlier?: boolean;
}) {
  const { places, radius, showing } = result;
  return (
    <>
      <div role={isEarlier ? undefined : "status"}>
        <p className="text-sm text-muted">
          {isEarlier ? "From your earlier search: " : "Showing "}
          <span className="font-semibold text-ink">{showing}</span>
          {areaName && ` near ${areaName}`}
        </p>
        <div className="mt-2 mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">
            {places.length} {places.length === 1 ? "place" : "places"} within {radius / 1000} km
          </h2>
          <span className="text-xs whitespace-nowrap text-muted">Nearest first</span>
        </div>
      </div>
      <ol className="space-y-2.5">
        {places.map((place, index) => (
          <PlaceCard
            key={place.id}
            place={place}
            number={index + 1}
            isSelected={place.id === selected}
            onSelect={onSelect}
            onDetails={onDetails}
          />
        ))}
      </ol>
      <p className="pt-3 text-xs text-muted">
        Results from <span translate="no">Google Maps</span>. Details may be out of date.
      </p>
    </>
  );
}

function PlaceCard({ place, number, isSelected, onSelect, onDetails }: {
  place: Place;
  number: number;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onDetails: (id: string) => void;
}) {
  const card = useRef<HTMLLIElement>(null);
  const { id, name, type, meters, address, credits } = place;

  // Brings the card into view when its pointer was chosen on the map.
  useEffect(() => {
    if (isSelected) card.current?.scrollIntoView({ block: "nearest" });
  }, [isSelected]);

  return (
    <li
      ref={card}
      className={`scroll-my-2 rounded-card border ${
        isSelected ? "border-accent bg-accent-tint/40" : "border-line bg-canvas hover:border-line-strong hover:bg-subtle"
      }`}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={() => onSelect(id)}
        className="flex w-full gap-3 rounded-card px-3.5 pt-3.5 pb-1 text-left"
      >
        <span
          className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${
            isSelected ? "bg-accent" : "bg-ink"
          }`}
        >
          {number}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-base leading-snug font-semibold wrap-anywhere">{name}</span>
            <span className="whitespace-nowrap text-muted">{distanceText(meters)}</span>
          </span>
          {type && type !== name && <span className="block text-muted">{type}</span>}
          {address && <span className="mt-1 line-clamp-2 text-muted">{address}</span>}
          <PlaceFacts place={place} />
          {credits && <span className="mt-1 block text-xs text-muted">Source: {credits.join(", ")}</span>}
        </span>
      </button>
      <div className="flex justify-end px-3.5 pb-3">
        <button
          type="button"
          data-details={id}
          aria-label={`View details of ${name}`}
          onClick={() => onDetails(id)}
          className={`flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium lg:min-h-8 ${
            isSelected
              ? "border-accent bg-accent text-white hover:bg-accent-dark"
              : "border-line bg-card hover:border-line-strong"
          }`}
        >
          <ArrowRight className="size-4" aria-hidden />
          View details
        </button>
      </div>
    </li>
  );
}
