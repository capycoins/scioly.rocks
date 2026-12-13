/**
 * Strict same-origin storage namespace wrapper (Part 4.2).
 * Enforces:
 *  - localStorage keys prefixed with "scioly_v1:" ONLY
 *  - IndexedDB database name "scioly-v1" ONLY
 *  - Cache Storage names prefixed with "scioly-" ONLY
 * Never accesses or clears any key outside the scioly_v1: namespace.
 */

export const STORAGE_PREFIX = "scioly_v1:";
export const IDB_NAME = "scioly-v1";
export const CACHE_PREFIX = "scioly-";

const SAFE_SUFFIX_RE = /^[a-z0-9_-]+$/i;

function resolveNamespacedKey(key: string): string {
  if (!key || typeof key !== "string") {
    throw new Error("Storage key must be a non-empty string.");
  }
  const suffix = key.startsWith(STORAGE_PREFIX) ? key.slice(STORAGE_PREFIX.length) : key;
  if (!SAFE_SUFFIX_RE.test(suffix)) {
    throw new Error(`Invalid scioly storage key suffix: ${key}`);
  }
  return `${STORAGE_PREFIX}${suffix}`;
}

export function getStoredJson<T>(key: string, fallback: T): T {
  const fullKey = resolveNamespacedKey(key);
  try {
    const raw = window.localStorage.getItem(fullKey);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setStoredJson<T>(key: string, value: T): void {
  const fullKey = resolveNamespacedKey(key);
  try {
    window.localStorage.setItem(fullKey, JSON.stringify(value));
  } catch {
    // Quota exceeded or private browsing — fail gracefully
  }
}

export function clearStoredKey(key: string): void {
  const fullKey = resolveNamespacedKey(key);
  try {
    window.localStorage.removeItem(fullKey);
  } catch {
    // Ignore storage errors
  }
}

export function listSciolyKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k);
    }
  } catch {
    // Ignore
  }
  return keys;
}

export function resetSciolyLocalData(): void {
  for (const k of listSciolyKeys()) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // Ignore
    }
  }
}
