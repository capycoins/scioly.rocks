/* CapyCoins SciOly Service Worker
 * Scope: strictly ./ (e.g. /scioly/)
 * Cache namespace: scioly-* only
 * Never intercepts Supabase API/Auth or any URL outside this scope (except bounded caching of scioly.rocks JPEGs).
 */

const APP_CACHE = "scioly-app-v1";
// v2: drop caches populated by the old handler that re-fetched <img>
// requests with mode "cors" (throws/fails in some browsers, breaking photos).
const IMG_CACHE = "scioly-img-v2";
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

  // Bounded cache for verified scioly.rocks JPEG photos only.
  // Apex host (https://scioly.rocks) 301-redirects to www; cache it under the same rules.
  const isPhotoOrigin = url.origin === ALLOWED_IMAGE_ORIGIN || url.origin === "https://scioly.rocks";
  if (isPhotoOrigin && url.pathname.endsWith(".jpg") && !url.pathname.includes("/starter/")) {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(IMG_CACHE);
          const cached = await cache.match(req);
          if (cached) return cached;

          // <img> requests are mode "no-cors". Upgrading the existing Request
          // to mode "cors" throws in some browsers (notably Firefox/Safari),
          // which rejected respondWith and broke EVERY photo. Try the CORS
          // fetch only as a cacheable fast path, and always fall back to
          // fetching the request exactly as the page issued it.
          let networkRes;
          try {
            networkRes = await fetch(req, { mode: "cors", credentials: "omit" });
          } catch {
            networkRes = await fetch(req);
          }
          const ct = (networkRes.headers.get("content-type") || "").toLowerCase();
          if (networkRes.ok && ct.startsWith("image/jpeg")) {
            const clone = networkRes.clone();
            cache.put(req, clone).then(() => enforceImageCacheBudget(cache)).catch(() => {});
          }
          return networkRes;
        } catch {
          // Cache storage failed — deliver the photo straight from the network.
          return fetch(req);
        }
      })()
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
