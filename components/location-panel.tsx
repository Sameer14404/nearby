"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Area, SavedLocation } from "@/lib/area";
import { CurrentLocationButton, locationProblems } from "./current-location-button";
import { LocationForm } from "./location-form";
import type { LocationProblem } from "./use-location";

type Props = {
  current: SavedLocation | null;
  /** Set when the person asked for their position and it was not available. */
  problem: LocationProblem | null;
  onUseCurrent: () => Promise<void>;
  onChoose: (area: Area) => void;
  onClose: () => void;
};

export function LocationPanel({ current, problem, onUseCurrent, onChoose, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // On phones, focusing the text box would open the keyboard over the panel.
  useEffect(() => {
    const laptop = window.matchMedia("(min-width: 64rem)").matches;
    (laptop ? input : panel).current?.focus();
  }, []);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-labelledby="location-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-x-0 bottom-0 z-10 max-h-[85dvh] overflow-y-auto rounded-t-2xl border border-line bg-card p-4 outline-none lg:top-[84px] lg:right-4 lg:bottom-auto lg:left-auto lg:max-h-[calc(100dvh-100px)] lg:w-[360px] lg:rounded-card"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 id="location-title" className="text-lg font-bold">
          Change location
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid size-11 place-items-center rounded-lg border border-line hover:bg-subtle lg:size-9"
        >
          <X className="size-4.5" aria-hidden />
        </button>
      </div>

      {problem && (
        <div role="alert" className="mb-3 text-sm">
          <p className="font-medium text-accent-dark">{locationProblems[problem].title}</p>
          <p className="mt-1 text-muted">{locationProblems[problem].help}</p>
        </div>
      )}

      <div className="mb-4">
        <CurrentLocationButton onFind={onUseCurrent} />
      </div>

      <LocationForm
        label="Area or city"
        placeholder="e.g. Indiranagar"
        buttonClass="bg-ink hover:bg-ink/90"
        current={current}
        onChoose={onChoose}
        inputRef={input}
      />
    </div>
  );
}
