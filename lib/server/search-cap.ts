import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export class CapReachedError extends Error {}

type Usage = { month: string; monthCount: number; day: string; dayCount: number };

// Google's free amount starts again at midnight Pacific time.
const pacificDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", dateStyle: "short" });

async function readUsage(file: string): Promise<Usage | null> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const usage = JSON.parse(text) as Usage;
  if (!Number.isInteger(usage.monthCount) || !Number.isInteger(usage.dayCount)) {
    throw new Error(`The search counter in ${file} is broken`);
  }
  return usage;
}

/**
 * Counts paid searches in a small JSON file and refuses them once a cap is reached.
 * Each search is counted before it is sent. If counting fails, the search is not sent,
 * because an uncounted search could cost money.
 */
export function createSearchCap(file: string, caps: { perDay: number; perMonth: number }) {
  let line: Promise<unknown> = Promise.resolve();

  async function count() {
    const day = pacificDay.format(new Date());
    const month = day.slice(0, 7);
    const saved = await readUsage(file);
    const monthCount = saved?.month === month ? saved.monthCount : 0;
    const dayCount = saved?.day === day ? saved.dayCount : 0;
    if (dayCount >= caps.perDay) throw new CapReachedError("Daily search cap reached");
    if (monthCount >= caps.perMonth) throw new CapReachedError("Monthly search cap reached");

    const next: Usage = { month, monthCount: monthCount + 1, day, dayCount: dayCount + 1 };
    await mkdir(dirname(file), { recursive: true });
    // Written beside the real file first, so a crash can't leave half a file.
    await writeFile(`${file}.new`, JSON.stringify(next));
    await rename(`${file}.new`, file);
  }

  return function takeSearch(): Promise<void> {
    // One at a time, so two searches can't read the same count.
    const mine = line.then(count);
    line = mine.catch(() => undefined);
    return mine;
  };
}

/** Allows each visitor a few searches per minute, so one person can't use up the day's searches. */
export function createVisitorLimit(perMinute: number) {
  let minute = 0;
  let counts = new Map<string, number>();
  return function allow(visitor: string): boolean {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) {
      minute = now;
      counts = new Map();
    }
    const used = counts.get(visitor) ?? 0;
    if (used >= perMinute) return false;
    counts.set(visitor, used + 1);
    return true;
  };
}
