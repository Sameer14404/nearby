"use client";

import { Search, X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { categories, exampleNeeds } from "@/lib/categories";

const chip = "flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium lg:min-h-9";

type Props = {
  /** During the opening flight only the heading and search box show. */
  opening: boolean;
  /** With results below it, only the search box stays. */
  searching: boolean;
  need: string;
  onNeed: (need: string) => void;
  onSearch: (need: string) => void;
  onClear: () => void;
};

export function NeedPanel({ opening, searching, need, onNeed, onSearch, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const typing = searching || need.trim() !== "";

  return (
    <>
      <Collapsible open={!typing}>
        <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">What do you need?</h1>
        <p className="mt-1.5 hidden text-muted lg:block">
          Describe what happened or what you are looking for in plain words.
        </p>
        <div className="h-4" />
      </Collapsible>

      <form
        role="search"
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          // Closes the keyboard on phones, so the results can be seen.
          if (need.trim().length >= 2) input.current?.blur();
          onSearch(need);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            ref={input}
            type="text"
            value={need}
            onChange={(event) => onNeed(event.target.value)}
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
                onClear();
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
              onClick={() => onSearch(label)}
              className={`${chip} border-line bg-canvas hover:border-line-strong hover:bg-subtle`}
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
              onClick={() => onSearch(example)}
              className={`${chip} border-line bg-card hover:border-line-strong hover:bg-subtle`}
            >
              {example}
            </button>
          ))}
        </div>
      </Collapsible>
    </>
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
