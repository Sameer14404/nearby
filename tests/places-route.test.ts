import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Never reaches Google, and counts in a temporary folder instead of the real counter.
const google = vi.fn<typeof fetch>();
let folder: string;
let POST: (request: Request) => Promise<Response>;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "nearby-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubEnv("GOOGLE_PLACES_API_KEY", "test");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubGlobal("fetch", google);
  vi.resetModules();
  ({ POST } = await import("@/app/api/places/route"));
});
afterEach(async () => {
  google.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(folder, { recursive: true });
});

const search = (body: object = { text: "pharmacy", lng: 77.64, lat: 12.97 }) =>
  POST(new Request("http://localhost/api/places", { method: "POST", body: JSON.stringify(body) }));

test("says what to try when nothing is found", async () => {
  google.mockImplementation(async () => Response.json({}));
  const response = await search();
  expect(await response.json()).toEqual({ places: [], radius: 10_000, showing: "pharmacies", instead: "hospitals" });
});

test.each([
  ["Google is down", () => Promise.resolve(new Response("", { status: 500 })), 503, "unavailable"],
  ["the connection fails", () => Promise.reject(new TypeError("fetch failed")), 503, "unavailable"],
  ["Google's own limit is reached", () => Promise.resolve(new Response("", { status: 429 })), 429, "cap-reached"],
])("explains when %s", async (_name, answer, status, error) => {
  google.mockImplementation(answer);
  const response = await search();
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error });
});

test("still says that someone needs help when the search fails", async () => {
  const urgent = { text: "my father has chest pain", lng: 77.64, lat: 12.97 };
  google.mockImplementation(async () => new Response("", { status: 500 }));
  expect(await (await search(urgent)).json()).toEqual({ error: "unavailable", urgent: "danger" });
  for (let i = 0; i < 9; i++) await search();
  expect(await (await search({ ...urgent, text: "I want to die" })).json()).toEqual({ error: "too-fast", urgent: "crisis" });
});

test("says how long to wait after too many searches", async () => {
  vi.useFakeTimers({ now: new Date("2027-01-01T10:00:20Z"), toFake: ["Date"] });
  google.mockImplementation(async () => Response.json({}));
  for (let i = 0; i < 10; i++) expect((await search()).status).toBe(200);
  const calls = google.mock.calls.length;

  const refused = await search();
  expect(refused.status).toBe(429);
  expect(refused.headers.get("Retry-After")).toBe("40");
  expect(await refused.json()).toEqual({ error: "too-fast" });
  expect(google).toHaveBeenCalledTimes(calls);

  vi.setSystemTime(new Date("2027-01-01T10:01:00Z"));
  expect((await search()).status).toBe(200);
  vi.useRealTimers();
});

test("refuses a search without words or a place", async () => {
  expect((await search({ text: "a", lng: 77.64, lat: 12.97 })).status).toBe(400);
  expect((await search({ text: "pharmacy" })).status).toBe(400);
  expect(google).not.toHaveBeenCalled();
});
