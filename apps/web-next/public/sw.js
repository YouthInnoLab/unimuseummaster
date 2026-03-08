const VERSION = "unimuseum-pwa-v1";
const STATIC_CACHE = `${VERSION}-static`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        cache.addAll([
          "/",
          OFFLINE_URL,
          "/manifest.webmanifest",
          "/icon.svg",
        ])
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req)
          .then((res) => {
            const clone = res.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(req, clone));
            return res;
          })
          .catch(() => caches.match(OFFLINE_URL));
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).catch(() =>
      new Response(
        JSON.stringify({
          error: "offline",
          message: "Network unavailable. Retry when online.",
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }
      )
    )
  );
});
