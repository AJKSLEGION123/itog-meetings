/**
 * A small fixed-window limiter kept in the server instance's memory. It stops
 * one visitor from hammering the paid model endpoint by accident. It is not a
 * hard guarantee: each serverless instance keeps its own counts. For real
 * traffic use a shared store or the platform firewall (see README).
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;

const hits = new Map<string, { count: number; resetAt: number }>();

export function takeToken(key: string, now = Date.now()): { ok: boolean; retryAfterS: number } {
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    if (hits.size > 5_000) prune(now);
    return { ok: true, retryAfterS: 0 };
  }
  if (entry.count >= MAX_REQUESTS) {
    return { ok: false, retryAfterS: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { ok: true, retryAfterS: 0 };
}

function prune(now: number) {
  for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
}

/** Test helper. */
export function resetRateLimit() {
  hits.clear();
}
