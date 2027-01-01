import type { Understood } from "@/lib/place";
import { plainText, urgentIn } from "@/lib/urgent";

export type Query =
  /** The place's main type must match, which keeps hospitals out of "Pharmacy". */
  | { mainTypes: string[] }
  /** Any of its types may match, which keeps in places like "Indian restaurant". */
  | { types: string[] }
  | { text: string };

export type Need = Understood & { query: Query };

type Rule = Need & { words: RegExp };

/** Words that say nothing about the kind of place. */
const FILLER =
  /^(i|i'm|im|we|me|my|a|an|the|some|any|is|am|are|to|for|of|in|at|on|and|need|want|find|show|get|buy|looking|look|where|can|please|near|nearby|nearest|closest|close|around|here|by|good|best|open|now|today|shop|shops|store|stores|place|places|somewhere|something)$/;

/** Used only when nothing else was typed, so "eye doctor" still searches for eye doctors. */
const categories: Rule[] = [
  {
    words: /^(pharmac(y|ies)|chemists?|drug ?stores?|medicines?|medical|tablets?)$/,
    query: { mainTypes: ["pharmacy", "drugstore"] },
    showing: "pharmacies",
    instead: "hospitals",
  },
  {
    words: /^(doctors?|clinics?|sick|ill|unwell|fever)$/,
    query: { mainTypes: ["doctor", "medical_clinic"] },
    showing: "doctors and clinics",
    instead: "hospitals",
  },
  {
    words: /^(grocer(y|ies)|supermarkets?|vegetables?|milk)$/,
    query: { mainTypes: ["supermarket", "grocery_store", "convenience_store"] },
    showing: "grocery stores",
    instead: "markets",
  },
  {
    words: /^(restaurants?|food|eat|hungry|lunch|dinner)$/,
    query: { types: ["restaurant"] },
    showing: "restaurants",
    instead: "cafes",
  },
  // Google has no general type for repair shops.
  { words: /^(repairs?|fix)$/, query: { text: "repair shop" }, showing: "repair shops", instead: "hardware stores" },
  {
    words: /^(salons?|haircuts?|hair|barbers?|parlou?rs?)$/,
    query: { mainTypes: ["hair_salon", "beauty_salon", "barber_shop", "hair_care"] },
    showing: "salons",
    instead: "spas",
  },
  { words: /^(atms?|cash)$/, query: { mainTypes: ["atm"] }, showing: "ATMs", instead: "banks" },
  {
    words: /^(petrol|fuel|diesel|pumps?|stations?|bunks?)$/,
    query: { mainTypes: ["gas_station"] },
    showing: "petrol stations",
  },
];

/** Problems where people name what happened, not the kind of place. */
const problems: Rule[] = [
  {
    words: /^(?=.*\b(phone|mobile|iphone)\b)(?=.*\b(crack(ed)?|broken?|broke|smashed|repairs?|fix|dead|screen)\b)/,
    query: { text: "mobile phone repair shop" },
    showing: "phone repair shops",
    instead: "electronics shops",
  },
  {
    words: /^(?=.*\b(tyres?|tires?|puncture(d)?)\b)/,
    query: { text: "tyre puncture repair shop" },
    showing: "tyre and puncture repair shops",
    instead: "car and bike repair shops",
  },
  {
    words: /^(?=.*\b(quiet|calm)\b)(?=.*\b(work|study|read)\b)/,
    query: { text: "quiet cafe or coworking space" },
    showing: "cafes and places to work",
    instead: "libraries",
  },
];

const needOf = ({ query, showing, instead }: Rule): Need => ({ query, showing, instead });

/** Recognizes the clearest emergencies without waiting for anything. */
export function urgentNeed(text: string): Need | null {
  const urgent = urgentIn(text);
  return urgent && { ...hospitals, urgent };
}

/** What we search for when someone may be in danger. */
export const hospitals: Need = { query: { mainTypes: ["hospital"] }, showing: "hospitals" };

/** Recognizes searches that only name one of our categories, such as "pharmacy near me". */
export function simpleNeed(text: string): Need | null {
  const words = (plainText(text).match(/[\p{L}\p{M}\p{N}']+/gu) ?? []).filter((word) => !FILLER.test(word));
  const rule = words.length > 0 && categories.find((category) => words.every((word) => category.words.test(word)));
  return rule ? needOf(rule) : null;
}

/** Works out what to search for without AI. Anything the rules don't know goes to Google in the person's own words. */
export function understandNeed(text: string): Need {
  const simple = simpleNeed(text);
  if (simple) return simple;
  const rule = problems.find((problem) => problem.words.test(plainText(text)));
  return rule ? needOf(rule) : { query: { text }, showing: `results for “${text}”` };
}
