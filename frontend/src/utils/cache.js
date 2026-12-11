// Small in-memory cache for list data so revisiting a page shows the last result instantly
// while a fresh copy loads in the background. Cleared whenever the signed-in user changes.
const store = new Map(); // key -> { data, at }
const inflight = new Map(); // key -> Promise

// Last saved value for `key`, or undefined.
export function peek(key) {
  return store.get(key)?.data;
}

// Always fetches fresh data (so live-update refreshes are never stale) and saves the result.
export function remember(key, fetcher) {
  const promise = fetcher().then((data) => {
    store.set(key, { data, at: Date.now() });
    return data;
  });
  inflight.set(key, promise);
  promise.finally(() => inflight.get(key) === promise && inflight.delete(key)).catch(() => {});
  return promise;
}

// Warms the cache (e.g. on link hover) by calling `load` (a service function that remembers `key`)
// unless a recent copy exists. Errors are ignored.
export function prefetch(key, load, maxAgeMs = 10000) {
  const hit = store.get(key);
  if ((hit && Date.now() - hit.at < maxAgeMs) || inflight.has(key)) return;
  load().catch(() => {});
}

export function clearCache() {
  store.clear();
  inflight.clear();
}
