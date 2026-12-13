// Service worker.
// Uygulama dosyaları: önce ağ, ağ yoksa önbellek (güncellemeler hemen gelir, internet yokken de açılır).
// Hareket görselleri (free-exercise-db): önce önbellek (salonda internet olmasa da görünür).
// Akşam bildirimi: GitHub Actions içeriksiz bir sinyal (push) gönderir; bildirim metni burada, telefondaki
// kayıtlara bakılarak oluşturulur (kişisel veri telefondan çıkmaz).

const CACHE = "kalori-v19";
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
  "js/regl.js",
  "js/cycle.js",
  "js/menu-groups.js",
  "js/sport-week.js",
  "js/gemini.js",
  "js/websearch.js",
  "js/push.js",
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

// ---------- akşam bildirimi ----------

const MEAL_NAMES = { kahvalti: "kahvaltı", ogle: "öğle", aksam: "akşam", ara: "ara öğün" };
const n0 = (x) => Math.round(x).toLocaleString("tr-TR");

function localISO(d = new Date()) {
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const daysAgoISO = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localISO(d);
};

/** Uygulamanın veritabanından oku (sürüm verilmez: uygulama hangi sürümdeyse o açılır) */
function readDb(fn) {
  return new Promise((resolve) => {
    const open = indexedDB.open("kalori-takibi");
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const db = open.result;
      Promise.resolve(fn(db)).then((v) => { db.close(); resolve(v); }, () => { db.close(); resolve(null); });
    };
  });
}
const getReq = (store, op) => new Promise((res, rej) => { const r = op(store); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

async function eveningSummary() {
  const today = localISO();
  const data = await readDb(async (db) => {
    const names = [...db.objectStoreNames];
    if (!names.includes("entries") || !names.includes("settings")) return null;
    const tx = db.transaction(names.includes("workouts") ? ["entries", "settings", "workouts"] : ["entries", "settings"], "readonly");
    const entries = await getReq(tx.objectStore("entries"), (s) => s.index("date").getAll(today));
    const goal = (await getReq(tx.objectStore("settings"), (s) => s.get("todayGoal")))?.value ?? null;
    // spor hedefe son 7 günün ortalaması olarak eklenir (uygulamadaki exerciseFor ile aynı)
    const workouts = names.includes("workouts")
      ? await getReq(tx.objectStore("workouts"), (s) => s.index("date").getAll(IDBKeyRange.bound(daysAgoISO(6), today)))
      : [];
    return { entries, goal, workouts };
  });
  if (!data) return { title: "Kalori Takibi", body: "Bugünü kaydetmeyi unutma." };
  const { entries, goal, workouts } = data;
  const kcal = entries.reduce((a, e) => a + (e.kcal || 0), 0);
  const protein = entries.reduce((a, e) => a + (e.proteinPer ?? 0) * (Number(e.qty) || 1), 0);
  const meals = [...new Set(entries.map((e) => e.meal))];
  if (meals.length < 2) {
    return {
      title: "Bugün kaydetmeyi unuttun mu?",
      body: meals.length ? `Bugün yalnızca ${MEAL_NAMES[meals[0]] ?? meals[0]} kaydedildi (${n0(kcal)} kcal).` : "Bugün hiç öğün kaydetmedin.",
    };
  }
  // hedef: uygulama bugün açıldıysa o günün hedefi (spor dahil); değilse son bilinen hedef + son 7 günün spor ortalaması
  let target = goal?.goal ?? null;
  if (goal && goal.date !== today) target = (goal.base ?? goal.goal) + Math.round(workouts.reduce((a, w) => a + (w.kcal || 0), 0) / 7);
  let body = `${n0(kcal)} kcal`;
  if (target) {
    const left = target - kcal;
    body = `${n0(kcal)} / ${n0(target)} kcal · ${left >= 0 ? `${n0(left)} kcal kaldı` : `${n0(-left)} kcal fazla`}`;
  }
  if (goal?.protein) body += ` · protein ${n0(protein)}/${n0(goal.protein)} g`;
  else if (protein) body += ` · protein ${n0(protein)} g`;
  return { title: "Günün özeti", body };
}

async function showEvening() {
  const { title, body } = await eveningSummary();
  await self.registration.showNotification(title, {
    body,
    tag: "aksam",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    data: { url: self.registration.scope },
  });
}

self.addEventListener("push", (ev) => ev.waitUntil(showEvening()));
self.addEventListener("message", (ev) => {
  if (ev.data?.type === "evening-test") ev.waitUntil(showEvening());
});
self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  ev.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => c.url.startsWith(self.registration.scope));
      if (open) return open.focus();
      return self.clients.openWindow(ev.notification.data?.url || "./");
    })(),
  );
});
