"use client";

import { CloudOff, ExternalLink, Hourglass, type LucideIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import type { SearchProblem } from "./use-search";

const messages: Record<SearchProblem["kind"], { icon: LucideIcon; title: string; help: string }> = {
  unavailable: {
    icon: CloudOff,
    title: "We can't load places right now. Your search is saved.",
    help: "Check your connection, or try again in a moment.",
  },
  "too-fast": {
    icon: Hourglass,
    title: "That was a lot of searches at once.",
    help: "Your search is saved. There is nothing you need to do.",
  },
  "cap-reached": {
    icon: Hourglass,
    title: "We've used all the searches for now.",
    help: "This free version has a daily and a monthly limit. Please come back later, or continue on Google Maps.",
  },
};

export function SearchProblemCard({ problem, mapsUrl, onRetry }: {
  problem: SearchProblem;
  /** The same search on Google Maps, for when we can't help. */
  mapsUrl: string;
  onRetry: () => void;
}) {
  const { icon: Icon, title, help } = messages[problem.kind];
  return (
    <div>
      <div role="alert">
        <Icon className="mb-2 size-5" aria-hidden />
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-muted">{help}</p>
      </div>
      {problem.kind === "too-fast" ? (
        <Countdown until={problem.until} onDone={onRetry} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {problem.kind === "unavailable" && (
            <button
              type="button"
              onClick={onRetry}
              className="h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
            >
              Try again
            </button>
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-2 rounded-lg border border-line bg-canvas px-4 text-sm font-semibold hover:bg-subtle"
          >
            Search on Google Maps
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
      )}
    </div>
  );
}

const secondsUntil = (time: number) => Math.max(Math.ceil((time - Date.now()) / 1000), 0);

function Countdown({ until, onDone }: { until: number; onDone: () => void }) {
  const [left, setLeft] = useState(() => secondsUntil(until));
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    // Measured against the clock, because browsers slow down timers in the background.
    const timer = setInterval(() => {
      const now = secondsUntil(until);
      setLeft(now);
      if (now > 0) return;
      clearInterval(timer);
      finish();
    }, 250);
    return () => clearInterval(timer);
  }, [until]);

  return (
    <p className="mt-4 rounded-lg bg-subtle px-3.5 py-3 text-sm font-medium tabular-nums">
      Searching again in {left} {left === 1 ? "second" : "seconds"}…
    </p>
  );
}
