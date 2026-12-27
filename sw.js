// Service worker.
// Uygulama dosyaları (html/js/css): önbellekten, hep aynı sürüm birlikte. Yeni sürüm (CACHE adı değişince) arka planda
// eksiksiz indirilir, sonra devreye girer; böylece yavaş internette eski ve yeni dosyalar karışmaz.
// Veriler (data/): önce ağ, ağ yoksa önbellek. Bilgisayarda (localhost) uygulama dosyaları da önce ağdan gelir.
// Hareket görselleri (free-exercise-db): önce önbellek (salonda internet olmasa da görünür).
// Bildirimler: sunucu (worker/) saatinde kısa bir sinyal (push) gönderir; bildirim metni burada, telefondaki
// kayıtlara bakılarak oluşturulur (kişisel veri telefondan çıkmaz).
// Sinyal yalnızca saati taşır ({type:"due", times:["21:00"], evening:true}); ilaç adları burada, telefondan okunur.

const CACHE = "kalori-v28";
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
  "js/meds.js",
  "js/meds-ui.js",
  "js/menu-groups.js",
  "js/sport-week.js",
  "js/gemini.js",
  "js/websearch.js",
  "js/products.js",
  "js/push.js",
  "js/barcode.js",
  "js/ozel.js",
  "js/ozel-gun.js",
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
    // cache: "reload" → tarayıcının 10 dk'lık HTTP önbelleğindeki eski dosya alınmasın
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()),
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
      if (location.hostname !== "localhost" && !url.pathname.includes("/data/")) {
        const hit = await cache.match(req.mode === "navigate" ? "index.html" : req, { ignoreSearch: true });
        if (hit) return hit;
      }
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
  // Telefon kapalıysa bildirim geç gelir: gece 05:00'ten önce gelirse biten günü özetle
  const late = new Date().getHours() < 5;
  const today = late ? daysAgoISO(1) : localISO();
  const Day = late ? "Dün" : "Bugün";
  const data = await readDb(async (db) => {
    const names = [...db.objectStoreNames];
    if (!names.includes("entries") || !names.includes("settings")) return null;
    const tx = db.transaction(names.includes("workouts") ? ["entries", "settings", "workouts"] : ["entries", "settings"], "readonly");
    const entries = await getReq(tx.objectStore("entries"), (s) => s.index("date").getAll(today));
    const goal = (await getReq(tx.objectStore("settings"), (s) => s.get("todayGoal")))?.value ?? null;
    // spor hedefe son 7 günün ortalaması olarak eklenir (uygulamadaki exerciseFor ile aynı)
    const workouts = names.includes("workouts")
      ? await getReq(tx.objectStore("workouts"), (s) => s.index("date").getAll(IDBKeyRange.bound(daysAgoISO(late ? 7 : 6), today)))
      : [];
    return { entries, goal, workouts, missedMeds: await missedMedCount(db, today, late) };
  });
  if (!data) return { title: "BalımFit", body: "Bugünü kaydetmeyi unutma." };
  const { entries, goal, workouts, missedMeds } = data;
  const medNote = missedMeds ? ` · ${missedMeds} ilaç işaretlenmedi` : "";
  const kcal = entries.reduce((a, e) => a + (e.kcal || 0), 0);
  const protein = entries.reduce((a, e) => a + (e.proteinPer ?? 0) * (Number(e.qty) || 1), 0);
  const meals = [...new Set(entries.map((e) => e.meal))];
  if (meals.length < 2) {
    return {
      title: `${Day} kaydetmeyi unuttun mu?`,
      body: (meals.length ? `${Day} yalnızca ${MEAL_NAMES[meals[0]] ?? meals[0]} kaydedildi (${n0(kcal)} kcal).` : `${Day} hiç öğün kaydetmedin.`) + medNote,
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
  return { title: late ? "Dünün özeti" : "Günün özeti", body: body + medNote };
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

// ---------- ilaç bildirimi ----------
// js/meds.js'deki activeOn / dosesFor ile aynı kurallar (service worker modül yükleyemediği için kopya).

const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
const weekdayIdx = (iso) => { const [y, m, d] = iso.split("-").map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
function medActive(med, date) {
  if (!med?.times?.length) return false;
  if (med.start && date < med.start) return false;
  if (med.end && date > med.end) return false;
  if (Array.isArray(med.days) && med.days.length && !med.days.includes(weekdayIdx(date))) return false;
  return true;
}
const joinNames = (n) => (n.length <= 1 ? n[0] ?? "" : `${n.slice(0, -1).join(", ")} ve ${n[n.length - 1]}`);

/** Bugün verilen saatlerde alınacak ilaçlar ve içilmiş olanlar */
function readMeds(db, today) {
  const names = [...db.objectStoreNames];
  if (!names.includes("meds") || !names.includes("medLog")) return { meds: [], log: [] };
  const tx = db.transaction(["meds", "medLog"], "readonly");
  return Promise.all([
    getReq(tx.objectStore("meds"), (s) => s.getAll()),
    getReq(tx.objectStore("medLog"), (s) => s.index("date").getAll(today)),
  ]).then(([meds, log]) => ({ meds: meds.filter((m) => medActive(m, today)).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)), log }));
}

/** Akşam özeti için: bugün saati 30 dk'dan fazla geçmiş, işaretlenmemiş doz sayısı */
async function missedMedCount(db, today, dayOver = false) {
  const { meds, log } = await readMeds(db, today);
  const now = new Date(), nowMin = dayOver ? 48 * 60 : now.getHours() * 60 + now.getMinutes();
  let n = 0;
  for (const m of meds) for (const t of new Set(m.times)) {
    if (toMin(t) + 30 <= nowMin && !log.some((l) => l.medId === m.id && l.time === t)) n++;
  }
  return n;
}

async function medMessage(times) {
  const today = localISO();
  const data = await readDb((db) => readMeds(db, today));
  const out = [];
  for (const time of times) {
    const due = (data?.meds ?? []).filter((m) => m.times.includes(time));
    const left = due.filter((m) => !(data?.log ?? []).some((l) => l.medId === m.id && l.time === time));
    if (!due.length) out.push({ time, title: `İlaç saati · ${time}`, body: "İlacını içtin mi? Dokun, işaretle." });
    else if (!left.length) out.push({ time, title: `İlaç saati · ${time}`, body: `${joinNames(due.map((m) => m.name))} işaretli ✓` });
    else out.push({ time, title: `İlaç saati · ${time}`, body: `${joinNames(left.map((m) => m.name))}. İçtin mi? Dokun, işaretle.` });
  }
  return out;
}

async function showMed(times) {
  const list = await medMessage(times.length ? times : [""]);
  for (const { time, title, body } of list) {
    await self.registration.showNotification(title, {
      body,
      tag: `ilac-${time}`,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      data: { url: `${self.registration.scope}?ilac=${encodeURIComponent(time)}`, med: time },
    });
  }
}

const showTest = () => self.registration.showNotification("Bildirimler çalışıyor 🐝", {
  body: "Hatırlatmalar bu şekilde gelecek.", tag: "deneme", icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: self.registration.scope },
});

/** Sunucudan gelen sinyal → gösterilecek bildirim(ler) */
async function showPush(msg) {
  if (msg?.type === "test") return showTest();
  const times = Array.isArray(msg?.times) ? msg.times : [];
  if (times.length) await showMed(times);
  if (msg?.evening || !times.length) await showEvening();
}

self.addEventListener("push", (ev) => {
  let msg = null;
  try {
    msg = ev.data?.json();
  } catch {}
  ev.waitUntil(showPush(msg));
});
self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  ev.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => c.url.startsWith(self.registration.scope));
      const med = ev.notification.data?.med;
      if (open) {
        if (med != null) open.postMessage({ type: "open-med", time: med });
        return open.focus();
      }
      return self.clients.openWindow(ev.notification.data?.url || "./");
    })(),
  );
});
