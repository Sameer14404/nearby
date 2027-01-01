"use client";

import { useEffect, useState } from "react";
import type { Point } from "@/lib/area";
import type { SearchResult } from "@/lib/place";

export type SearchProblem =
  | { kind: "unavailable" | "cap-reached" }
  /** Searching is allowed again at this time, in milliseconds like Date.now(). */
  | { kind: "too-fast"; until: number };

type Found = { key: string; from: string; result: SearchResult };
type Failed = { key: string; from: string; problem: SearchProblem; earlier: Found | null };

/** Longer than our server ever takes, so only a stuck connection gets here. */
const GIVE_UP_MS = 25_000;

const found = (outcome: Found | Failed | null): Found | null =>
  outcome && "problem" in outcome ? outcome.earlier : outcome;

async function fetchPlaces(text: string, { lng, lat }: Point, signal: AbortSignal): Promise<SearchResult | SearchProblem> {
  const response = await fetch("/api/places", { method: "POST", body: JSON.stringify({ text, lng, lat }), signal });
  if (response.ok) return (await response.json()) as SearchResult;
  const { error } = (await response.json().catch(() => ({}))) as { error?: string };
  if (error === "too-fast") {
    const seconds = Number(response.headers.get("Retry-After")) || 60;
    return { kind: error, until: Date.now() + seconds * 1000 };
  }
  return { kind: error === "cap-reached" ? error : "unavailable" };
}

/**
 * Searches whenever the need or the place changes. Every search can cost money, so the same one is not
 * repeated. When a search fails, the results from before it come back, unless they belong to another place.
 */
export function useSearch(text: string | null, point: Point | null) {
  const [outcome, setOutcome] = useState<Found | Failed | null>(null);
  const [attempt, setAttempt] = useState(0);

  // About 100 metres, the same as on the server. Smaller moves don't need a new search.
  const lng = point?.lng.toFixed(3);
  const lat = point?.lat.toFixed(3);
  const from = `${lng}|${lat}`;
  const key = text && point ? `${text.toLowerCase()}|${from}` : null;

  useEffect(() => {
    // Found before, for example when the box was cleared in between.
    if (!key || !text || found(outcome)?.key === key) return;
    let ended = false;
    const stop = new AbortController();
    const giveUp = setTimeout(() => stop.abort(), GIVE_UP_MS);
    fetchPlaces(text, { lng: Number(lng), lat: Number(lat) }, stop.signal)
      .catch((): SearchProblem => ({ kind: "unavailable" }))
      .then((answer) => {
        clearTimeout(giveUp);
        if (ended) return;
        setOutcome((last) =>
          "kind" in answer ? { key, from, problem: answer, earlier: found(last) } : { key, from, result: answer },
        );
      });
    return () => {
      ended = true;
      clearTimeout(giveUp);
      stop.abort();
      // A problem is forgotten once its search ends, so searching again really tries again.
      setOutcome(found);
    };
    // The key already covers the text and the place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const current = key !== null && outcome?.key === key ? outcome : null;
  const problem = current && "problem" in current ? current.problem : null;
  const shown = found(current);
  return {
    /** True while waiting, also for the location when that is not known yet. */
    loading: text !== null && !current,
    /** With a problem, these are the results from the search before it. */
    result: shown?.from === from ? shown.result : null,
    problem,
    retry: () => setAttempt((count) => count + 1),
  };
}
