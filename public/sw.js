/* CapyCoins SciOly Service Worker
 * Scope: strictly ./ (e.g. /scioly/)
 * Cache namespace: scioly-* only
 * Never intercepts Supabase API/Auth or any URL outside this scope (except bounded caching of scioly.rocks JPEGs).
 */

const APP_CACHE = "scioly-app-v1";
const IMG_CACHE = "scioly-img-v1";
const MAX_IMG_ENTRIES = 250;
const MAX_IMG_BYTES = 50 * 1024 * 1024; // 50 MB cap
const ALLOWED_IMAGE_ORIGIN = "https://www.scioly.rocks";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(["./", "./index.html", "./favicon.svg"]).catch(() => {}))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("scioly-") && k !== APP_CACHE && k !== IMG_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function enforceImageCacheBudget(cache) {
  const keys = await cache.keys();
  let totalBytes = 0;
  const entries = [];

  for (const req of keys) {
    const res = await cache.match(req);
    if (!res) continue;
    const lenHeader = res.headers.get("content-length");
    const size = lenHeader ? Number(lenHeader) || 100000 : 100000;
    totalBytes += size;
    entries.push({ req, size });
  }

  let idx = 0;
  while ((entries.length - idx > MAX_IMG_ENTRIES || totalBytes > MAX_IMG_BYTES) && idx < entries.length) {
    await cache.delete(entries[idx].req);
    totalBytes -= entries[idx].size;
    idx += 1;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never intercept Supabase Auth, REST, Storage, or Edge Functions
  if (url.hostname.endsWith(".supabase.co") || url.hostname.endsWith(".supabase.in")) {
    return;
  }

  // Bounded cache for verified scioly.rocks JPEG photos only
  if (url.origin === ALLOWED_IMAGE_ORIGIN && url.pathname.endsWith(".jpg") && !url.pathname.includes("/starter/")) {
    event.respondWith(
      caches.open(IMG_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;

        const networkRes = await fetch(req, { mode: "cors", credentials: "omit" });
        const ct = (networkRes.headers.get("content-type") || "").toLowerCase();
        if (networkRes.ok && ct.startsWith("image/jpeg")) {
          const clone = networkRes.clone();
          cache.put(req, clone).then(() => enforceImageCacheBudget(cache)).catch(() => {});
        }
        return networkRes;
      })
    );
    return;
  }

  // Only handle same-origin requests strictly inside this service worker's registration scope
  const scopeUrl = new URL(self.registration.scope);
  if (url.origin !== scopeUrl.origin || !url.pathname.startsWith(scopeUrl.pathname)) {
    return;
  }

  // Network-first for app assets & JSON data under /scioly/ so updates appear quickly, falling back to cache offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(APP_CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
