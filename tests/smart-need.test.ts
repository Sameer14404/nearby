import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// A made-up Gemini, and counters in a temporary folder.
const gemini = vi.fn<typeof fetch>();
let folder: string;
let smart: typeof import("@/lib/server/smart-need");
let toReading: (typeof import("@/lib/server/gemini"))["toReading"];

const empty = { showing: "", because: "", others: [], question: "", options: [] };
const vets = { ...empty, kind: "place", showing: "vets", because: "Your dog is sick.", others: ["pet shops"] };
const says = (answer: unknown) => async () =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "nearby-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubEnv("GEMINI_API_KEY", "test");
  vi.stubGlobal("fetch", gemini);
  vi.resetModules();
  smart = await import("@/lib/server/smart-need");
  ({ toReading } = await import("@/lib/server/gemini"));
});
afterEach(async () => {
  gemini.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(folder, { recursive: true });
});

test.each(["Pharmacy", "pharmacy is nearby me", "find the nearest ATM", "petrol"])("does not ask Gemini about “%s”", async (text) => {
  expect(await smart.smartNeed(text)).toHaveProperty("query.mainTypes");
  expect(gemini).not.toHaveBeenCalled();
});

test("asks Gemini about a sentence, and only once", async () => {
  gemini.mockImplementation(says(vets));
  const need = await smart.smartNeed("my dog is sick");
  expect(need).toEqual({
    query: { text: "vets" },
    showing: "vets",
    because: "Your dog is sick",
    others: ["pet shops"],
    instead: "pet shops",
    urgent: undefined,
  });
  expect(await smart.smartNeed("My dog is sick")).toEqual(need);
  expect(gemini).toHaveBeenCalledTimes(1);

  const [, request] = gemini.mock.calls[0]!;
  expect(JSON.parse(request!.body as string).contents).toEqual([{ role: "user", parts: [{ text: "my dog is sick" }] }]);
  expect(JSON.parse(await readFile(join(folder, ".data", "gemini-requests.json"), "utf8"))).toMatchObject({ dayCount: 1 });
});

test("searches by category when Gemini names one we know", async () => {
  gemini.mockImplementation(says({ ...empty, kind: "place", showing: "pharmacies", because: "You have a fever" }));
  expect(await smart.smartNeed("bukhar hai dawai chahiye")).toMatchObject({
    query: { mainTypes: ["pharmacy", "drugstore"] },
    because: "You have a fever",
  });
});

test("keeps our own suggestion for no results when Gemini has none", async () => {
  gemini.mockImplementation(says({ ...empty, kind: "place", showing: "ATMs", because: "You need cash" }));
  expect(await smart.smartNeed("paise nikalne hai")).toMatchObject({ others: undefined, instead: "banks" });
  expect(smart.pickedNeed("ATMs")).toMatchObject({ showing: "ATMs", instead: "banks" });
});

test("asks back when the need is unclear", async () => {
  const options = [
    { label: "Phone", search: "phone repair shops" },
    { label: "Car", search: "car repair shops" },
  ];
  gemini.mockImplementation(says({ ...empty, kind: "unclear", question: "What is broken?", options }));
  expect(await smart.smartNeed("it's broken")).toEqual({ question: "What is broken?", options });
});

test.each<[string, typeof fetch]>([
  ["is down", async () => new Response("", { status: 503 })],
  ["is too slow", async () => Promise.reject(new DOMException("Timed out", "TimeoutError"))],
  ["refuses to answer", async () => Response.json({ promptFeedback: { blockReason: "SAFETY" } })],
  ["sends broken JSON", async () => Response.json({ candidates: [{ content: { parts: [{ text: "{\"because\": \"Your tap is leaking" }] } }] })],
  ["sends an unusable answer", says({ ...empty, kind: "place" })],
])("uses the rules when Gemini %s", async (_problem, answer) => {
  gemini.mockImplementation(answer);
  expect(await smart.smartNeed("my phone screen cracked")).toMatchObject({ showing: "phone repair shops" });
  expect(await smart.smartNeed("my tap is leaking")).toMatchObject({ query: { text: "my tap is leaking" } });
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/tap|phone/);
});

test("uses the rules without a key", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  expect(await smart.smartNeed("my phone screen cracked")).toMatchObject({ showing: "phone repair shops" });
  expect(gemini).not.toHaveBeenCalled();
});

test("recognizes a clear emergency without waiting for Gemini", async () => {
  expect(await smart.smartNeed("my father has chest pain")).toMatchObject({ urgent: "danger", showing: "hospitals" });
  expect(await smart.smartNeed("She can’t breathe")).toMatchObject({ urgent: "danger" });
  expect(await smart.smartNeed("I feel like ending my life")).toMatchObject({ urgent: "crisis", showing: "hospitals" });
  expect(gemini).not.toHaveBeenCalled();
});

test("shows help instead of a reason when Gemini recognizes a crisis", async () => {
  gemini.mockImplementation(says({ ...empty, kind: "crisis", because: "You are in danger" }));
  expect(await smart.smartNeed("there is no point in going on")).toEqual({
    query: { mainTypes: ["hospital"] },
    showing: "hospitals",
    urgent: "crisis",
  });
});

test("leaves out suggestions that would find the same places", async () => {
  gemini.mockImplementation(says({ ...empty, kind: "place", showing: "pharmacies", others: ["chemists", "clinics"] }));
  expect(await smart.smartNeed("sir dard ki dawai")).toMatchObject({ others: ["clinics"], instead: "clinics" });
});

test("checks Gemini's answers before using them", () => {
  const read = (more: object) => toReading({ ...empty, ...more });
  expect(read({ kind: "place", showing: "Vets", others: ["vets", 5, "pet shops", "pet shops", "zoos", "farms"] })).toEqual({
    kind: "place",
    showing: "Vets",
    because: "",
    others: ["pet shops", "zoos"],
  });
  expect(read({ kind: "place", showing: "x".repeat(200) })).toBeNull();
  expect(read({ kind: "place", showing: "vets", because: "y".repeat(200) })).toMatchObject({ because: "" });
  expect(read({ kind: "unclear", question: "What?", options: [{ label: "Phone", search: "phone shops" }, null] })).toBeNull();
  const twice = [{ label: "Phone", search: "phone shops" }, { label: "phone", search: "phone repair shops" }];
  expect(read({ kind: "unclear", question: "What?", options: twice })).toBeNull();
  expect(read({ kind: "joke", showing: "vets" })).toBeNull();
  expect(toReading("vets")).toBeNull();
});
