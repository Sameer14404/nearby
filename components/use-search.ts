"use client";

import { useEffect, useState } from "react";
import type { Point } from "@/lib/area";
import type { SearchResult } from "@/lib/place";

export type SearchProblem = "unavailable" | "too-fast" | "cap-reached";

type Outcome = { key: string; result?: SearchResult; problem?: SearchProblem };

async function fetchPlaces(text: string, { lng, lat }: Point, signal: AbortSignal): Promise<Omit<Outcome, "key">> {
  const response = await fetch("/api/places", { method: "POST", body: JSON.stringify({ text, lng, lat }), signal });
  if (response.ok) return { result: (await response.json()) as SearchResult };
  const { error } = (await response.json().catch(() => ({}))) as { error?: string };
  return { problem: error === "too-fast" || error === "cap-reached" ? error : "unavailable" };
}

/**
 * Searches whenever the need or the place changes. Every search can cost money, so the same one is not
 * repeated. Results belong to one search, which means older ones never show after a newer search.
 */
export function useSearch(text: string | null, from: Point | null) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [attempt, setAttempt] = useState(0);

  // About 100 metres, the same as on the server. Smaller moves don't need a new search.
  const lng = from?.lng.toFixed(3);
  const lat = from?.lat.toFixed(3);
  const key = text && from ? [text.toLowerCase(), lng, lat, attempt].join("|") : null;

  useEffect(() => {
    // Found before, for example when the box was cleared in between.
    if (!key || !text || (outcome?.key === key && outcome.result)) return;
    const stop = new AbortController();
    fetchPlaces(text, { lng: Number(lng), lat: Number(lat) }, stop.signal)
      .catch(() => ({ problem: "unavailable" as const }))
      .then((found) => {
        if (!stop.signal.aborted) setOutcome({ key, ...found });
      });
    return () => {
      stop.abort();
      // A problem is forgotten once its search ends, so searching again really tries again.
      setOutcome((last) => (last?.problem ? null : last));
    };
    // The key already covers the text, the place and the attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = key !== null && outcome?.key === key ? outcome : null;
  return {
    /** True while waiting, also for the location when that is not known yet. */
    loading: text !== null && !current,
    result: current?.result ?? null,
    problem: current?.problem ?? null,
    retry: () => setAttempt((count) => count + 1),
  };
}
