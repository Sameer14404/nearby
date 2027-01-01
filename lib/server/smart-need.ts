import "server-only";
import type { Question } from "@/lib/place";
import { readNeed } from "./gemini";
import { hospitals, simpleNeed, understandNeed, urgentNeed, type Need } from "./understand-need";

/** A kind of place the person picked from a suggestion, so there is nothing left to understand. */
export function pickedNeed(text: string): Need {
  const category = simpleNeed(text);
  return { query: category?.query ?? { text }, showing: text, instead: category?.instead };
}

/**
 * Works out what someone needs. Simple words such as "pharmacy" use our own rules, which are instant and free.
 * Sentences go to Gemini. When Gemini is missing, slow or wrong, the rules take over, so search always works.
 */
export async function smartNeed(text: string): Promise<Need | Question> {
  const certain = urgentNeed(text) ?? simpleNeed(text);
  if (certain) return certain;

  try {
    const reading = await readNeed(text);
    if (reading?.kind === "unclear") return { question: reading.question, options: reading.options };
    if (reading?.kind === "crisis") return { ...hospitals, urgent: "crisis" };
    if (reading) {
      const { kind, showing, because } = reading;
      // "Barbers" next to "hair salons" would find the same places again.
      const category = simpleNeed(showing)?.showing;
      const others = reading.others.filter((other) => !category || simpleNeed(other)?.showing !== category);
      const need = pickedNeed(showing);
      return {
        ...need,
        because: because || undefined,
        others: others.length > 0 ? others : undefined,
        instead: others[0] ?? need.instead,
        urgent: kind === "emergency" ? "danger" : undefined,
      };
    }
  } catch (error) {
    // Never logs what the person typed.
    console.error("Gemini could not help, so the rules took over:", error instanceof Error ? error.message : error);
  }
  return understandNeed(text);
}
