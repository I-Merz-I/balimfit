// Service worker: önce ağ, ağ yoksa önbellek.
// Böylece her güncelleme hemen gelir, internet yokken de uygulama açılır.

const CACHE = "kalori-v2";
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "js/app.js",
  "js/db.js",
  "js/foods.js",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "data/menu.json",
];
const NETWORK_TIMEOUT = 4000;

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  // menu.json?t=123 gibi sorguları tek kayıtta tut
  const cacheKey = url.pathname.endsWith("/data/menu.json") ? new Request(url.origin + url.pathname) : req;

  ev.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          fetch(req),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), NETWORK_TIMEOUT)),
        ]);
        if (res.ok) cache.put(cacheKey, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(cacheKey, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === "navigate") {
          const shell = await cache.match("index.html");
          if (shell) return shell;
        }
        throw err;
      }
    })(),
  );
});
