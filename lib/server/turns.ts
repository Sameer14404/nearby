export class BusyError extends Error {}

/**
 * Spaces out calls to a service that limits how often we may ask.
 * Fails straight away when the line is too long, instead of leaving someone waiting.
 */
export function createTurns(gapMs: number, longestWaitMs: number) {
  let nextFree = 0;
  return async function takeTurn() {
    const now = Date.now();
    const wait = Math.max(0, nextFree - now);
    if (wait > longestWaitMs) throw new BusyError("Too many requests are waiting");
    nextFree = now + wait + gapMs;
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  };
}
