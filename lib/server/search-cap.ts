import type { CountStore } from "./count-store";

export class CapReachedError extends Error {}

type Usage = { month: string; monthCount: number; day: string; dayCount: number };

// Google's free amount starts again at midnight Pacific time.
const pacificDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", dateStyle: "short" });

function toUsage(text: string): Usage {
  const usage = JSON.parse(text) as Usage;
  if (!Number.isInteger(usage.monthCount) || !Number.isInteger(usage.dayCount)) {
    throw new Error("The search counter is broken");
  }
  return usage;
}

/** How often to count again when other servers keep counting at the same moment. */
const MOST_TRIES = 5;

/**
 * Counts paid searches and refuses them once a cap is reached. Each search is counted before it is sent.
 * If counting fails, the search is not sent, because an uncounted search could cost money.
 */
export function createSearchCap(store: CountStore, caps: { perDay: number; perMonth: number }) {
  let line: Promise<unknown> = Promise.resolve();
  // Remembered, because asking the store again for every refused search could use up its free reads.
  let full: { period: string; message: string } | null = null;

  function refuse(period: string, message: string): never {
    full = { period, message };
    throw new CapReachedError(message);
  }

  async function count() {
    for (let tries = 0; tries < MOST_TRIES; tries++) {
      const day = pacificDay.format(new Date());
      const month = day.slice(0, 7);
      if (full && (full.period === day || full.period === month)) throw new CapReachedError(full.message);
      const found = await store.read();
      const saved = found && toUsage(found.text);
      const monthCount = saved?.month === month ? saved.monthCount : 0;
      const dayCount = saved?.day === day ? saved.dayCount : 0;
      if (dayCount >= caps.perDay) refuse(day, "Daily search cap reached");
      if (monthCount >= caps.perMonth) refuse(month, "Monthly search cap reached");

      const next: Usage = { month, monthCount: monthCount + 1, day, dayCount: dayCount + 1 };
      if (await store.write(JSON.stringify(next), found?.version)) return;
    }
    throw new Error("The search could not be counted");
  }

  return function takeSearch(): Promise<void> {
    // One at a time, so two searches on this server can't read the same count.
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
