export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

/**
 * Fixed-window, in-memory limiter. Per server instance — good enough for a single
 * Node server; swap for a shared store (e.g. Redis) if the app is scaled horizontally.
 */
export function createRateLimiter(now: () => number = Date.now) {
  const windows = new Map<string, { start: number; count: number }>();
  return function limit(key: string, max: number, windowMs: number): RateLimitResult {
    const t = now();
    const w = windows.get(key);
    if (!w || t - w.start >= windowMs) {
      windows.set(key, { start: t, count: 1 });
      if (windows.size > 10_000) {
        for (const [k, v] of windows) if (t - v.start >= windowMs) windows.delete(k);
      }
      return { ok: true };
    }
    if (w.count >= max) return { ok: false, retryAfterMs: w.start + windowMs - t };
    w.count++;
    return { ok: true };
  };
}

export const rateLimit = createRateLimiter();
