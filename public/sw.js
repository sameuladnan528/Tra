/// EdgeFX Service Worker — offline shell + API cache
const CACHE_NAME = "edgefx-v2";
const SHELL_ASSETS = ["/", "/fonts/inter.woff2"];
const API_CACHE    = "edgefx-api-v1";
const API_MAX_AGE  = 60 * 1000; // 1 minute for API responses

// Install — cache the app shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== API_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and chrome-extension requests
  if (request.method !== "GET" || !url.protocol.startsWith("http")) return;

  // API routes — network first, cache fallback
  if (url.pathname.startsWith("/api/")) {
    // Don't cache mutation-like API calls
    if (url.pathname.includes("/trades") || url.pathname.includes("/strategies") || url.pathname.includes("/analyze")) return;

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || new Response('{"error":"Offline"}', { status: 503, headers: { "Content-Type": "application/json" } })))
    );
    return;
  }

  // Binance live candles — network only (they change every second)
  if (url.hostname.includes("binance")) return;

  // App shell — cache first, network fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok && (url.pathname.endsWith(".js") || url.pathname.endsWith(".css") || url.pathname === "/" || url.pathname.endsWith(".woff2"))) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached || new Response("Offline", { status: 503 }));
      return cached || networkFetch;
    })
  );
});

// Background sync for when user comes back online
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});
