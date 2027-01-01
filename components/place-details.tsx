"use client";

import { ArrowLeft, Clock, Globe, MapPin, Navigation, Phone, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { callUrl, directionsUrl, distanceText, hoursToday, websiteLink, type Place } from "@/lib/place";
import { PlaceFacts } from "./place-facts";

/** Everything we know about one place. What the source doesn't list is said plainly, never left out. */
export function PlaceDetails({ place, onBack }: { place: Place; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  const { id, name, type, meters, address, phone, googleMapsUrl, credits } = place;
  const website = websiteLink(place.website);

  // Keyboards and screen readers continue from here, because the list they were in is gone.
  useEffect(() => title.current?.focus({ preventScroll: true }), [id]);

  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className="-mt-2 -ml-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-subtle lg:min-h-9"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to results
      </button>

      <h2 ref={title} tabIndex={-1} className="mt-1 text-2xl font-bold tracking-tight wrap-anywhere outline-none">
        {name}
      </h2>
      <p className="text-muted">
        {type && type !== name && `${type} · `}
        {distanceText(meters)} away
      </p>
      <PlaceFacts place={place} />

      <dl className="mt-4 divide-y divide-line rounded-card border border-line text-sm">
        <Row icon={MapPin} label="Address" missing="Address not listed.">
          {address}
        </Row>
        <Row icon={Phone} label="Phone" missing="Phone number not listed.">
          {phone}
        </Row>
        <Row
          icon={Clock}
          label="Opening hours"
          missing={`Opening hours not listed.${phone ? " Call before you go." : ""}`}
        >
          {place.hours?.length && <Hours key={id} hours={place.hours} timeZone={place.timeZone} />}
        </Row>
        <Row icon={Globe} label="Website" missing="Website not listed.">
          {website && (
            <a href={website.href} target="_blank" rel="noreferrer" className="-my-3 inline-block py-3 underline wrap-anywhere lg:my-0 lg:py-0">
              {website.name}
            </a>
          )}
        </Row>
      </dl>

      {/* Stays in sight while the details scroll, because this is what people come for. */}
      <div className="sticky -bottom-4 -mx-1 mt-1 flex gap-2 bg-card px-1 py-3">
        <a
          href={directionsUrl(place)}
          target="_blank"
          rel="noreferrer"
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
        >
          <Navigation className="size-4" aria-hidden />
          Get directions
        </a>
        {phone && (
          <a
            href={callUrl(phone)}
            className="flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-canvas px-5 text-sm font-semibold hover:bg-subtle"
          >
            <Phone className="size-4" aria-hidden />
            Call
          </a>
        )}
      </div>

      <p className="border-t border-line pt-3 text-xs text-muted">
        Details from{" "}
        {googleMapsUrl ? (
          <a href={googleMapsUrl} target="_blank" rel="noreferrer" translate="no" className="underline">
            Google Maps
          </a>
        ) : (
          <span translate="no">Google Maps</span>
        )}
        {credits && ` and ${credits.join(", ")}`}. They may be out of date.
      </p>
    </>
  );
}

function Row({ icon: Icon, label, missing, children }: {
  icon: LucideIcon;
  label: string;
  missing: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex gap-3 px-3.5 py-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 wrap-anywhere">{children || <span className="text-muted">{missing}</span>}</dd>
      </div>
    </div>
  );
}

/** Today's hours, with the other days one click away. */
function Hours({ hours, timeZone }: { hours: string[]; timeZone?: string }) {
  const today = hoursToday(hours, timeZone);
  const week = (
    <ul className="space-y-1">
      {hours.map((day) => (
        <li key={day} className={day === today?.line ? "font-semibold" : ""}>
          {day}
        </li>
      ))}
    </ul>
  );
  if (!today) return week;
  return (
    <>
      <p>Today: {today.times}</p>
      <details className="mt-0.5">
        <summary className="w-fit cursor-pointer py-3 font-medium text-muted hover:text-ink lg:py-0.5">All days</summary>
        <div className="pt-1">{week}</div>
      </details>
    </>
  );
}
