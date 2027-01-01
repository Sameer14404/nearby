"use client";

import { LocateFixed } from "lucide-react";
import { useState } from "react";
import type { LocationProblem } from "./use-location";

/** What went wrong, and what the person can do about it. */
export const locationProblems: Record<LocationProblem, { title: string; help: string }> = {
  denied: {
    title: "We can't see your location. Type your area instead.",
    help: "To use your current location, allow it for this site in your browser's settings. We'll find you as soon as you do.",
  },
  unavailable: {
    title: "Your device couldn't find its position. Type your area instead.",
    help: "Check that location is switched on for your device and your browser, then try again.",
  },
};

export function CurrentLocationButton({ onFind }: { onFind: () => Promise<void> }) {
  const [finding, setFinding] = useState(false);
  return (
    <button
      type="button"
      disabled={finding}
      onClick={async () => {
        setFinding(true);
        await onFind();
        setFinding(false);
      }}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-canvas text-sm font-medium hover:bg-subtle"
    >
      <LocateFixed className="size-4.5" aria-hidden />
      {finding ? "Finding you…" : "Use my current location"}
    </button>
  );
}
