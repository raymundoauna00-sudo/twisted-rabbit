const CACHE_NAME = "palu-101x-20270101f";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=20270101f",
  "./sprites.js?v=20270101f",
  "./audio.js?v=20270101f",
  "./game.js?v=20270101f",
  "./assets/stick-bob-front.png?v=20270101f",
  "./assets/stick-bob-portrait.png?v=20270101f",
  "./assets/stick-bob-wood.png?v=20270101f",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/logo-twisted-rabbit-studios.png?v=20270101f",
  "./assets/favicon.png?v=20270101f"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("palu-101x-") && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML & JS so fresh updates always arrive immediately, falling back to cache offline
  const isCode = event.request.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith(".webmanifest");
  if (isCode) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
  } else {
    event.respondWith(
      caches.match(event.request).then((cached) =>
        cached || fetch(event.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
      )
    );
  }
});
