import { expect, test } from "vitest";
import { categories, exampleNeeds } from "@/lib/categories";
import { understandNeed } from "@/lib/server/understand-need";

test.each([
  ["Pharmacy", "pharmacies"],
  ["pharmacy near me", "pharmacies"],
  ["I need medicine", "pharmacies"],
  ["find the nearest ATM", "ATMs"],
  ["petrol pump", "petrol stations"],
  ["I'm hungry", "restaurants"],
  ["my phone screen cracked", "phone repair shops"],
  ["My bike has a flat tyre", "tyre and puncture repair shops"],
  ["Somewhere quiet to work", "cafes and places to work"],
])("understands “%s”", (text, showing) => {
  expect(understandNeed(text).showing).toBe(showing);
});

test.each(["eye doctor", "vegetarian restaurant", "car repair", "biryani", "near me", "दवा"])(
  "keeps the person's own words for “%s”",
  (text) => {
    expect(understandNeed(text).query).toEqual({ text });
  },
);

test("knows every category and example on the home screen", () => {
  for (const text of [...categories.map(({ label }) => label), ...exampleNeeds]) {
    expect(understandNeed(text).showing).not.toContain("results for");
  }
});
