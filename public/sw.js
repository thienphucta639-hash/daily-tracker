const CACHE = "jay-tracker-v3";
const SHELL = ["/", "/manifest.webmanifest", "/app-icon-512.png", "/app-icon-180.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// App sends {type:"WARM", urls:[...]} after load so everything is available offline
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "WARM" && Array.isArray(e.data.urls)) {
    e.waitUntil(
      caches.open(CACHE).then((c) => Promise.all(e.data.urls.slice(0, 80).map((u) => c.add(u).catch(() => {}))))
    );
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages: network-first, offline fallback to cached app shell
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || caches.match("/index.html").catch(() => Response.error())))
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  const cacheable = sameOrigin || url.hostname.endsWith("gstatic.com") || url.hostname.endsWith("googleapis.com");
  if (!cacheable) return;

  // Stale-while-revalidate: instant from cache, refresh in background
  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res && (res.status === 200 || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    })
  );
});
