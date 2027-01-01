"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Area, SavedLocation } from "@/lib/area";

type Props = {
  label?: string;
  placeholder: string;
  buttonClass: string;
  current: SavedLocation | null;
  onChoose: (area: Area) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
};

/** Looks up a typed area. Goes straight there when only one matches, and asks when there are several. */
export function LocationForm({ label, placeholder, buttonClass, current, onChoose, inputRef }: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [areas, setAreas] = useState<Area[]>([]);
  const [message, setMessage] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function lookUp() {
    request.current?.abort();
    setAreas([]);
    const wanted = text.trim();
    if (wanted.length < 2) {
      setLoading(false);
      setMessage("Type an area or city.");
      return;
    }

    const mine = new AbortController();
    request.current = mine;
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`/api/areas?text=${encodeURIComponent(wanted)}`, { signal: mine.signal });
      if (!response.ok) throw new Error(`Area lookup returned ${response.status}`);
      const found = ((await response.json()) as { areas: Area[] }).areas;
      if (mine.signal.aborted) return;
      if (found.length === 1) onChoose(found[0]!);
      else if (found.length > 1) setAreas(found);
      else setMessage(`We couldn't find “${wanted}”. Check the spelling, or try a bigger area.`);
    } catch {
      if (mine.signal.aborted) return;
      setMessage("We can't look up areas right now. Try again in a moment.");
    }
    setLoading(false);
  }

  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void lookUp();
        }}
      >
        <label className="min-w-0 flex-1">
          <span className={label ? "mb-1.5 block text-sm font-medium" : "sr-only"}>{label ?? "Area or city"}</span>
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={100}
            className="h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base text-ellipsis placeholder:text-muted"
          />
        </label>
        <button
          type="submit"
          className={`h-11 self-end rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap text-white ${buttonClass}`}
        >
          {loading ? "Looking…" : "Set location"}
        </button>
      </form>

      <p role="status" className={message ? "mt-3 text-sm text-accent-dark" : "sr-only"}>
        {message || (areas.length > 0 ? `${areas.length} matching areas` : "")}
      </p>

      {areas.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="mb-1 text-sm font-medium text-muted">Matching areas</h3>
          <ul>
            {areas.map((area) => {
              const chosen = area.lng === current?.lng && area.lat === current.lat;
              return (
                <li key={`${area.lng},${area.lat}`}>
                  <button
                    type="button"
                    aria-current={chosen || undefined}
                    onClick={() => onChoose(area)}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left hover:bg-subtle ${
                      chosen ? "bg-subtle" : ""
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-medium">
                        {area.name}
                        {area.city && `, ${area.city}`}
                      </span>
                      {area.region && <span className="block text-xs text-muted">{area.region}</span>}
                    </span>
                    {chosen && <Check className="size-4 shrink-0" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="mt-3 text-xs text-muted">
        Area names ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          OpenStreetMap contributors
        </a>
      </p>
    </>
  );
}
