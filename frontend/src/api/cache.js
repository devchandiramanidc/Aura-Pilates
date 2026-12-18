import api from './axios';

/**
 * O(1) In-Memory Stale-While-Revalidate (SWR) & Request Deduplication Cache.
 * Eliminates redundant network round-trips across tab switches and component mounts.
 */
const cacheStore = new Map();
const inflightStore = new Map();

const buildKey = (url, params) => {
  if (!params || Object.keys(params).length === 0) return url;
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k] ?? ''}`)
    .join('&');
  return `${url}?${sorted}`;
};

export const getCachedSync = (url, params) => {
  const key = buildKey(url, params);
  return cacheStore.get(key)?.data ?? null;
};

export const cachedGet = async (url, { params = {}, ttlMs = 30000, force = false } = {}) => {
  const key = buildKey(url, params);
  const entry = cacheStore.get(key);
  const now = Date.now();

  if (!force && entry && now - entry.timestamp < ttlMs) {
    return entry.data;
  }

  if (inflightStore.has(key)) {
    return inflightStore.get(key);
  }

  const requestPromise = api
    .get(url, { params })
    .then((res) => {
      cacheStore.set(key, { data: res.data, timestamp: Date.now() });
      return res.data;
    })
    .finally(() => {
      inflightStore.delete(key);
    });

  inflightStore.set(key, requestPromise);
  return requestPromise;
};

export const invalidateCache = (prefix = '') => {
  if (!prefix) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('aura:cache-invalidate', () => {
    cacheStore.clear();
  });
}
