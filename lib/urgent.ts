/** Someone may be in danger, or may be thinking about ending their life. Help comes before any list. */
export type Urgent = "danger" | "crisis";

const DANGER =
  /\b(chest pain|heart attack|(can'?t|cannot|not|difficulty) breath(e|ing)|unconscious|stroke|overdose|snake ?bite|bleeding (heavily|badly|a lot))\b/;
const CRISIS =
  /\b(suicid(e|al)|(end|ending|take|taking) (my|his|her|their) (own )?life(?! insurance)|kill(ing)? (myself|himself|herself|themselves)|(want|wants|wanna) (to )?die|self[- ]?harm|khudkushi|aatm?ahatya|marna chaht[aei])\b|आत्महत्या|खुदकुशी|मरना चाहत/;

/** Lower case, with the straight apostrophe that our rules expect. */
export const plainText = (text: string) => text.toLowerCase().replaceAll("’", "'");

/** Recognizes the clearest wording. Runs in the browser too, so help shows without a connection or a location. */
export function urgentIn(text: string): Urgent | null {
  const plain = plainText(text);
  if (CRISIS.test(plain)) return "crisis";
  return DANGER.test(plain) ? "danger" : null;
}
