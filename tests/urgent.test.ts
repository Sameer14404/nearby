import { expect, test } from "vitest";
import { urgentIn } from "@/lib/urgent";

test.each([
  ["my father has chest pain", "danger"],
  ["She can’t breathe", "danger"],
  ["I want to die", "crisis"],
  ["marna chahta hu", "crisis"],
  ["मुझे आत्महत्या के विचार आ रहे हैं", "crisis"],
  ["I want to dye my hair", null],
  ["this traffic is killing me, need coffee", null],
  ["a place to take my life insurance papers", null],
  ["pharmacy near me", null],
])("“%s” is %s", (text, urgent) => expect(urgentIn(text)).toBe(urgent));
