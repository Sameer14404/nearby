import { Star } from "lucide-react";
import type { Place } from "@/lib/place";

/** The rating, and whether the place is open. Shows nothing when neither is known. */
export function PlaceFacts({ place: { rating, ratingCount, openNow } }: { place: Place }) {
  if (rating === undefined && openNow === undefined) return null;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
      {rating !== undefined && (
        <span className="flex items-center gap-1">
          <Star className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">Rated</span>
          {rating.toFixed(1)}
          {ratingCount !== undefined && (
            <span className="text-muted">({ratingCount.toLocaleString("en")} ratings)</span>
          )}
        </span>
      )}
      {openNow !== undefined && (
        <span className={openNow ? "font-medium" : "text-muted"}>{openNow ? "Open now" : "Closed now"}</span>
      )}
    </span>
  );
}
