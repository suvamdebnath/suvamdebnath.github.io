/* Day Planner — extras service worker (offline support + install) */
const VERSION = "dlx-v1";

self.addEventListener("install", (event) => {
  const base = new URL(self.registration.scope).pathname;
  const CORE = [
    base,
    base + "extras/extras.css",
    base + "extras/extras.js",
    base + "manifest.webmanifest",
    base + "icons/icon-192.png",
    base + "icons/icon-512.png",
  ];
  event.waitUntil(
    caches.open(VERSION).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

const isStatic = (url) =>
  url.pathname.includes("/_next/") ||
  url.pathname.includes("/covers/") ||
  url.pathname.includes("/family/") ||
  url.pathname.includes("/yoga/") ||
  url.pathname.includes("/icons/") ||
  url.pathname.endsWith("/fav-sd.png") ||
  url.pathname.endsWith(".woff2") ||
  url.pathname.endsWith(".png") ||
  url.pathname.endsWith(".webmanifest");

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // weather API always goes to network

  // pages: network first, cached page as offline fallback
  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(url.pathname).then((r) => r || caches.match(new URL(self.registration.scope).pathname)))
    );
    return;
  }

  // static assets: cache first
  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          })
      )
    );
  }
});
