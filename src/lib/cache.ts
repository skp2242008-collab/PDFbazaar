interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const catalogCache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 250;

export async function withCatalogCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = catalogCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const value = await loader();
  if (catalogCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = catalogCache.keys().next().value;
    if (firstKey) catalogCache.delete(firstKey);
  }
  catalogCache.set(key, { value, expiresAt: now + ttlMs });
  return value;
}

export function invalidateCatalogCache(prefix?: string): void {
  if (!prefix) {
    catalogCache.clear();
    return;
  }
  for (const key of catalogCache.keys()) {
    if (key.startsWith(prefix)) {
      catalogCache.delete(key);
    }
  }
}
