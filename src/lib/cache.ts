/**
 * In-memory TTL cache with stale window, in-flight dedup, and LRU cap.
 *
 * Data stays in process memory only. Switching user or logging out drops
 * every entry so one account cannot paint another account's lists or chat.
 */

interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
}

export interface CachedFetchOptions<T> {
  /** Skip a fresh hit and read from the network. In-flight calls are still shared. */
  force?: boolean;
  /** How long a value may still be shown after `ttlMs`. Defaults to `ttlMs`. */
  staleTtlMs?: number;
  /** Return false to skip storing this result (empty signed URLs, missing rows). */
  cacheIf?: (value: T) => boolean;
}

const MAX_ENTRIES = 200;

const memoryStore = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

let boundUserId: string | null | undefined;
let epoch = 0;

function readEntry(key: string): CacheEntry<unknown> | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.staleUntil) {
    memoryStore.delete(key);
    return null;
  }
  // Refresh LRU order.
  memoryStore.delete(key);
  memoryStore.set(key, entry);
  return entry;
}

function remember<T>(key: string, value: T, ttlMs: number, staleTtlMs: number): void {
  const now = Date.now();
  memoryStore.delete(key);
  memoryStore.set(key, {
    value,
    freshUntil: now + ttlMs,
    staleUntil: now + ttlMs + Math.max(0, staleTtlMs),
  });
  while (memoryStore.size > MAX_ENTRIES) {
    const oldest = memoryStore.keys().next().value;
    if (oldest === undefined) break;
    memoryStore.delete(oldest);
  }
}

/** Drop cached rows when the signed-in user changes. First bind does not wipe. */
export function bindCacheUser(userId: string | null): void {
  if (boundUserId === userId) return;
  const previous = boundUserId;
  boundUserId = userId;
  if (previous !== undefined) {
    epoch += 1;
    memoryStore.clear();
    inFlight.clear();
  }
}

export function cacheUserId(): string | null {
  return boundUserId ?? null;
}

/** Fresh value only. Expired-but-present entries count as a miss. */
export function getCached<T>(key: string): T | null {
  const entry = readEntry(key);
  if (!entry || Date.now() > entry.freshUntil) return null;
  return entry.value as T;
}

/** Fresh or stale value, for painting the last screen before the network returns. */
export function peekCached<T>(key: string): T | null {
  const entry = readEntry(key);
  if (!entry) return null;
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number, staleTtlMs = ttlMs): void {
  remember(key, value, ttlMs, staleTtlMs);
}

export function invalidateCache(prefix?: string): void {
  epoch += 1;
  if (!prefix) {
    memoryStore.clear();
    inFlight.clear();
    return;
  }
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) memoryStore.delete(key);
  }
  for (const key of inFlight.keys()) {
    if (key.startsWith(prefix)) inFlight.delete(key);
  }
}

export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  options?: CachedFetchOptions<T>,
): Promise<T> {
  if (!options?.force) {
    const fresh = getCached<T>(key);
    if (fresh !== null) return fresh;
  }

  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;

  const ticket = epoch;
  const staleTtlMs = options?.staleTtlMs ?? ttlMs;

  const promise = fetcher()
    .then((result) => {
      if (ticket !== epoch) return result;
      if (options?.cacheIf && !options.cacheIf(result)) return result;
      remember(key, result, ttlMs, staleTtlMs);
      return result;
    })
    .catch((error: unknown) => {
      if (!options?.force) {
        const stale = peekCached<T>(key);
        if (stale !== null) return stale;
      }
      throw error;
    })
    .finally(() => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}
