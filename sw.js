// Service worker.
// Uygulama dosyaları: önce ağ, ağ yoksa önbellek (güncellemeler hemen gelir, internet yokken de açılır).
// Hareket görselleri (free-exercise-db): önce önbellek (salonda internet olmasa da görünür).

const CACHE = "kalori-v11";
const IMG_CACHE = "kalori-img-v1";
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "js/app.js",
  "js/core.js",
  "js/db.js",
  "js/foods.js",
  "js/goal.js",
  "js/search.js",
  "js/outside-foods.js",
  "js/add.js",
  "js/weight.js",
  "js/sport.js",
  "js/gemini.js",
  "js/websearch.js",
  "js/barcode.js",
  "js/vendor/zxing.min.js",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "data/menu.json",
  "data/foods-lite.json",
  "data/exercises.json",
  "data/kyk-algotur.json",
];
const NETWORK_TIMEOUT = 4000;
const IMG_PREFIX = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/";

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== IMG_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.url.startsWith(IMG_PREFIX)) {
    ev.respondWith(
      (async () => {
        const cache = await caches.open(IMG_CACHE);
        const hit = await cache.match(req.url);
        if (hit) return hit;
        const res = await fetch(req.url, { mode: "cors" });
        if (res.ok) cache.put(req.url, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // menu.json?t=123 gibi sorguları tek kayıtta tut
  const cacheKey = url.pathname.endsWith("/data/menu.json") ? new Request(url.origin + url.pathname) : req;

  ev.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          // her seferinde sunucuya sor (değişmediyse 304, hızlı); sayfa açılışı isteğine ayar verilemez
          req.mode === "navigate" ? fetch(req) : fetch(req, { cache: "no-cache" }),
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
