import { Phone } from "lucide-react";
import type { Urgent } from "@/lib/urgent";

/** India's emergency number, and its free government line for mental health (Tele-MANAS). */
const help: Record<Urgent, { title: string; text: string; numbers: string[] }> = {
  danger: {
    title: "Is someone in danger?",
    text: "Call your local emergency number now. In India, call 112.",
    numbers: ["112"],
  },
  crisis: {
    title: "You can talk to someone right now.",
    text: "In India, call Tele-MANAS on 14416. It is free, day and night, in many languages. If someone is in danger, call 112.",
    numbers: ["14416", "112"],
  },
};

/** Shown above everything else, even when the search itself fails. */
export function UrgentCard({ urgent }: { urgent: Urgent }) {
  const { title, text, numbers } = help[urgent];
  return (
    <div role="alert" className="mb-4 rounded-card border border-accent bg-accent-tint p-3.5">
      <p className="font-bold">{title}</p>
      <p className="mt-0.5 text-sm">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {numbers.map((number) => (
          <a
            key={number}
            href={`tel:${number}`}
            className="flex h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            <Phone className="size-4" aria-hidden />
            Call {number}
          </a>
        ))}
      </div>
    </div>
  );
}
