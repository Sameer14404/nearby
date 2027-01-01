import { expect, test } from "vitest";
import { mapStyle } from "@/lib/map-style";

test("hides the map's own shops, so only results are marked", () => {
  expect(mapStyle).toContainEqual({
    featureType: "poi",
    elementType: "labels",
    stylers: [{ visibility: "off" }],
  });
});
