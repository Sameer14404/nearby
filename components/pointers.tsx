"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Point } from "@/lib/area";
import { groupClose } from "@/lib/camera";
import type { Layer } from "@/lib/google-maps";
import { directionsUrl, distanceText, type Place } from "@/lib/place";

/** Pointers closer together than this would cover each other. */
const TOO_CLOSE_PX = 30;
/** From here on places stay apart, because zooming in further would not separate them. */
const NO_GROUPS_ZOOM = 18.5;

const labelAction = "flex min-h-11 shrink-0 items-center px-3 text-xs font-medium text-ink underline";

/** Holds its content at a point on the map. */
export function Pinned({ layer, point, className, children }: {
  layer: Layer;
  point: Point;
  className: string;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  const { lng, lat } = point;
  useLayoutEffect(() => {
    const unpin = layer.pin(element.current!, { lng, lat });
    return () => void unpin();
  }, [layer, lng, lat]);
  return (
    <div ref={element} className={`absolute size-0 ${className}`}>
      {children}
    </div>
  );
}

type Props = {
  layer: Layer;
  places: Place[];
  selected: string | null;
  zoom: number;
  /** True while the details of the selected place are open. */
  detailsOpen: boolean;
  onSelect: (id: string) => void;
  onDetails: (id: string) => void;
  onOpenGroup: (places: Place[]) => void;
};

/**
 * Red pointers with the same numbers as the list. Ones that would overlap become a white circle with
 * a count, which looks different so that it is not mistaken for a number in the list.
 */
export function Pointers({ layer, places, selected, zoom, detailsOpen, onSelect, onDetails, onOpenGroup }: Props) {
  const numbered = places.map((place, index) => ({ ...place, number: index + 1 }));
  const chosen = numbered.find(({ id }) => id === selected);
  const others = numbered.filter((place) => place !== chosen);
  const groups = groupClose(others, zoom, zoom >= NO_GROUPS_ZOOM ? 0 : TOO_CLOSE_PX).map((group) =>
    group.map((index) => others[index]!),
  );

  return (
    <>
      {groups.map((group) => {
        const [place] = group;
        if (!place) return null;
        if (group.length > 1) {
          return (
            <Pinned key={`group ${place.id}`} layer={layer} point={place} className="z-10">
              <button
                type="button"
                aria-label={`${group.length} places close together. Zoom in`}
                onClick={() => onOpenGroup(group)}
                className="pointer-drop absolute grid size-9 -translate-1/2 place-items-center rounded-full border-[3px] border-accent bg-card text-sm font-bold text-accent-dark shadow-md hover:bg-accent-tint"
              >
                {group.length}
              </button>
            </Pinned>
          );
        }
        return (
          <Pinned key={place.id} layer={layer} point={place} className="z-10 hover:z-20">
            <Pointer place={place} number={place.number} onClick={() => onSelect(place.id)} />
          </Pinned>
        );
      })}

      {chosen && (
        <Pinned key={chosen.id} layer={layer} point={chosen} className="z-30">
          <div className="absolute bottom-[58px] left-0 flex w-max max-w-64 -translate-x-1/2 items-center rounded-lg border border-line bg-card font-sans shadow-sm">
            <div className="min-w-0 py-1.5 pl-3">
              <p className="truncate text-sm font-semibold text-ink">{chosen.name}</p>
              <p className="text-xs text-muted">{distanceText(chosen.meters)}</p>
            </div>
            {detailsOpen ? (
              <a href={directionsUrl(chosen)} target="_blank" rel="noreferrer" className={labelAction}>
                Directions
              </a>
            ) : (
              <button type="button" onClick={() => onDetails(chosen.id)} className={labelAction}>
                View details
              </button>
            )}
          </div>
          <Pointer place={chosen} number={chosen.number} isSelected onClick={() => onSelect(chosen.id)} />
        </Pinned>
      )}
    </>
  );
}

function Pointer({ place, number, isSelected = false, onClick }: {
  place: Place;
  number: number;
  isSelected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${number}. ${place.name}, ${distanceText(place.meters)}`}
      aria-pressed={isSelected}
      onClick={onClick}
      style={{ animationDelay: isSelected ? undefined : `${number * 35}ms` }}
      className={`pointer-drop absolute bottom-0 left-0 block -translate-x-1/2 font-sans ${
        isSelected ? "h-[54px] w-[42px] text-accent-dark" : "h-[40px] w-[31px] text-accent hover:text-accent-dark"
      }`}
    >
      <svg viewBox="0 0 28 36" className="size-full drop-shadow-md" aria-hidden>
        <path
          d="M14 1C6.8 1 1 6.8 1 14c0 9.3 13 21 13 21s13-11.7 13-21C27 6.8 21.2 1 14 1Z"
          fill="currentColor"
          stroke="#ffffff"
          strokeWidth="1.5"
        />
        <text x="14" y="18.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#ffffff">
          {number}
        </text>
      </svg>
    </button>
  );
}
