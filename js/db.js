// IndexedDB sarmalayıcı. Tüm kişisel veriler sadece bu cihazda tutulur.
//
// entries:  { id, date: "YYYY-MM-DD", meal: "kahvalti"|"ogle"|"aksam"|"ara",
//             name, kcalPer, proteinPer?, carbPer?, fatPer?, qty, kcal,
//             source: "kyk"|"uni"|"elle"|"db"|"my"|"ai"|"barkod",
//             place?: "kyk"|"sau"|"disarida", swapOf?: "menüdeki ad", foodId?, createdAt }
// settings: { key, value }   (profil: key "profile")
// myFoods:  { id, key, name, place?, kcal, p, c, f, portion?, per100?, barcode?, source, uses, lastUsed, createdAt }
// meals:    { id, name, items: [entry benzeri] }                 kayıtlı öğünler
// weights:  { date, kg }
// periods:  { id, start, end? }
// program:  { id, name, order, items: [...] }                    spor programı günleri
// workouts: { id, date, programId?, name, items, minutes, kcal, finishedAt }
// cycleDays: { date, flow?, symptoms?: [], moods?: [], note? }    regl günlük kaydı (v3)
// meds:     { id, name, times: ["09:00"], days: null|[0..6] (Pt=0), start, end?, notify, createdAt }   ilaçlar (v4)
// medLog:   { key: "tarih|medId|saat", date, medId, time, takenAt }                                  içildi işaretleri (v4)

const DB_NAME = "kalori-takibi";
const DB_VERSION = 4;
const STORES = ["entries", "settings", "myFoods", "meals", "weights", "periods", "program", "workouts", "cycleDays", "meds", "medLog"];
let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const has = (n) => db.objectStoreNames.contains(n);
      // v1
      if (!has("entries")) db.createObjectStore("entries", { keyPath: "id" }).createIndex("date", "date");
      if (!has("settings")) db.createObjectStore("settings", { keyPath: "key" });
      // v2
      if (!has("myFoods")) db.createObjectStore("myFoods", { keyPath: "id" }).createIndex("key", "key", { unique: true });
      if (!has("meals")) db.createObjectStore("meals", { keyPath: "id" });
      if (!has("weights")) db.createObjectStore("weights", { keyPath: "date" });
      if (!has("periods")) db.createObjectStore("periods", { keyPath: "id" });
      if (!has("program")) db.createObjectStore("program", { keyPath: "id" });
      if (!has("workouts")) db.createObjectStore("workouts", { keyPath: "id" }).createIndex("date", "date");
      // v3
      if (!has("cycleDays")) db.createObjectStore("cycleDays", { keyPath: "date" });
      // v4
      if (!has("meds")) db.createObjectStore("meds", { keyPath: "id" });
      if (!has("medLog")) db.createObjectStore("medLog", { keyPath: "key" }).createIndex("date", "date");
    };
    req.onsuccess = () => {
      const db = req.result;
      // başka sekmede yeni sürüm açılırsa bağlantıyı bırak (yükseltme beklemesin)
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        let result;
        Promise.resolve(fn(s)).then((r) => (result = r));
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

const reqP = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const getAll = (store) => tx(store, "readonly", (s) => reqP(s.getAll()));
const put = (store, obj) => tx(store, "readwrite", (s) => s.put(obj)).then(() => obj);
const del = (store, key) => tx(store, "readwrite", (s) => s.delete(key));

export const foodKey = (name, place = "") => `${String(name).trim().toLocaleLowerCase("tr-TR")}|${place || ""}`;
const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));

// ---------- öğün kayıtları ----------

function normEntry(e, now) {
  const qty = Number(e.qty) || 1;
  const kcalPer = Math.max(0, Number(e.kcalPer) || 0);
  const out = {
    id: e.id || uid(),
    date: e.date,
    meal: e.meal,
    name: String(e.name).trim(),
    kcalPer,
    qty,
    kcal: Math.round(kcalPer * qty),
    source: e.source || "elle",
    createdAt: e.createdAt || now,
  };
  for (const k of ["proteinPer", "carbPer", "fatPer"]) if (num(e[k]) != null) out[k] = num(e[k]);
  for (const k of ["place", "swapOf", "foodId", "portion"]) if (e[k]) out[k] = e[k];
  return out;
}

/** Kayıtları ekler; eklenenlerin id'lerini döndürür (geri al için) */
export function addEntries(list) {
  const now = Date.now();
  const ids = [];
  return tx("entries", "readwrite", (s) => {
    for (const e of list) {
      const n = normEntry(e, now);
      ids.push(n.id);
      s.put(n);
    }
  }).then(() => ids);
}

export function updateEntry(id, patch) {
  return tx("entries", "readwrite", async (s) => {
    const e = await reqP(s.get(id));
    if (!e) return;
    Object.assign(e, patch);
    e.kcal = Math.round((Number(e.kcalPer) || 0) * (Number(e.qty) || 0));
    s.put(e);
  });
}

export const deleteEntry = (id) => del("entries", id);

export function entriesFor(date) {
  return tx("entries", "readonly", (s) => reqP(s.index("date").getAll(date))).then((list) =>
    list.sort((a, b) => a.createdAt - b.createdAt),
  );
}

export const allEntries = () => getAll("entries");

/** Bir kaydın makroları (porsiyon sayısıyla çarpılmış) */
export function entryMacros(e) {
  const q = Number(e.qty) || 1;
  return { p: (e.proteinPer ?? 0) * q, c: (e.carbPer ?? 0) * q, f: (e.fatPer ?? 0) * q, known: e.proteinPer != null };
}

/** Günlük özetler: { date: { kcal, p, c, f, meals, mealSet, exercise } } */
export async function dailyStats() {
  const out = {};
  for (const e of await allEntries()) {
    const d = (out[e.date] ??= { kcal: 0, p: 0, c: 0, f: 0, meals: 0, mealSet: new Set(), exercise: 0 });
    d.kcal += e.kcal;
    const m = entryMacros(e);
    d.p += m.p;
    d.c += m.c;
    d.f += m.f;
    d.mealSet.add(e.meal);
  }
  for (const w of await allWorkouts()) {
    const d = (out[w.date] ??= { kcal: 0, p: 0, c: 0, f: 0, meals: 0, mealSet: new Set(), exercise: 0 });
    d.exercise += w.kcal || 0;
  }
  for (const d of Object.values(out)) d.meals = d.mealSet.size;
  return out;
}

/** Geriye uyumluluk: { date: kcal } */
export async function dailyTotals() {
  const s = await dailyStats();
  return Object.fromEntries(Object.entries(s).map(([d, v]) => [d, v.kcal]));
}

// ---------- benim yiyeceklerim ----------

export const allMyFoods = () => getAll("myFoods");

/** Sıklık + yakınlık puanı: her kullanım 1 puan, 30 günde yarıya iner */
export function myFoodScore(f, now = Date.now()) {
  const days = (now - (f.lastUsed || f.createdAt || now)) / 86400000;
  return (f.uses || 0) * 0.5 ** (days / 30);
}

export async function rankedMyFoods(limit = 50) {
  const now = Date.now();
  return (await allMyFoods()).sort((a, b) => myFoodScore(b, now) - myFoodScore(a, now)).slice(0, limit);
}

/**
 * Yiyeceği kaydet / güncelle (aynı ad + mekân tek kayıt). countUse: kullanım sayısını artır.
 * food: { name, place?, kcal, p?, c?, f?, portion?, per100?, barcode?, source }
 */
export function saveMyFood(food, { countUse = true } = {}) {
  const key = foodKey(food.name, food.place);
  const now = Date.now();
  return tx("myFoods", "readwrite", async (s) => {
    const old = await reqP(s.index("key").get(key));
    const rec = {
      ...(old ?? { id: uid(), createdAt: now, uses: 0 }),
      ...Object.fromEntries(Object.entries(food).filter(([, v]) => v !== undefined)),
      key,
      name: String(food.name).trim(),
    };
    if (countUse) {
      rec.uses = (old?.uses || 0) + 1;
      rec.lastUsed = now;
    }
    s.put(rec);
    return rec;
  });
}

export async function useMyFood(id) {
  return tx("myFoods", "readwrite", async (s) => {
    const f = await reqP(s.get(id));
    if (!f) return;
    f.uses = (f.uses || 0) + 1;
    f.lastUsed = Date.now();
    s.put(f);
  });
}

export const deleteMyFood = (id) => del("myFoods", id);

// ---------- kayıtlı öğünler ----------

export const allMeals = () => getAll("meals");
export const saveMeal = (m) => put("meals", { id: m.id || uid(), name: String(m.name).trim(), items: m.items });
export const deleteMeal = (id) => del("meals", id);

// ---------- tartı + regl ----------

export const allWeights = () => getAll("weights").then((l) => l.sort((a, b) => a.date.localeCompare(b.date)));
export const saveWeight = (date, kg) => put("weights", { date, kg: Math.round(Number(kg) * 10) / 10 });
export const deleteWeight = (date) => del("weights", date);

export const allPeriods = () => getAll("periods").then((l) => l.sort((a, b) => a.start.localeCompare(b.start)));
export const savePeriod = (p) => put("periods", { id: p.id || uid(), start: p.start, ...(p.end ? { end: p.end } : {}) });
export const deletePeriod = (id) => del("periods", id);

/** Regl günlük kayıtları: { [date]: kayıt } */
export const allCycleDays = () => getAll("cycleDays").then((l) => Object.fromEntries(l.map((d) => [d.date, d])));
/** Günlük kaydı yaz; içi boşsa sil */
export function saveCycleDay(d) {
  const rec = { date: d.date };
  if (d.flow) rec.flow = d.flow;
  if (d.symptoms?.length) rec.symptoms = d.symptoms;
  if (d.moods?.length) rec.moods = d.moods;
  if (d.note?.trim()) rec.note = d.note.trim();
  return Object.keys(rec).length > 1 ? put("cycleDays", rec) : del("cycleDays", d.date);
}

// ---------- spor ----------

export const allProgram = () => getAll("program").then((l) => l.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
export const saveProgramDay = (d) => put("program", { ...d, id: d.id || uid() });
export const deleteProgramDay = (id) => del("program", id);

export const allWorkouts = () => getAll("workouts").then((l) => l.sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0)));
export const workoutsFor = (date) => tx("workouts", "readonly", (s) => reqP(s.index("date").getAll(date)));
/** from..to (dahil) arasındaki antrenmanlar */
export const workoutsBetween = (from, to) =>
  tx("workouts", "readonly", (s) => reqP(s.index("date").getAll(IDBKeyRange.bound(from, to))));
export const saveWorkout = (w) => put("workouts", { ...w, id: w.id || uid() });
export const deleteWorkout = (id) => del("workouts", id);

// ---------- ilaçlar ----------

export const allMeds = () => getAll("meds").then((l) => l.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)));
export const saveMed = (m) => put("meds", { createdAt: Date.now(), ...m, id: m.id || uid() });
export const deleteMed = (id) => del("meds", id);
export const medLogFor = (date) => tx("medLog", "readonly", (s) => reqP(s.index("date").getAll(date)));
export const medKey = (date, medId, time) => `${date}|${medId}|${time}`;
/** İçildi işaretini koy (on) ya da kaldır */
export function setTaken(date, medId, time, on, takenAt = Date.now()) {
  const key = medKey(date, medId, time);
  return on ? put("medLog", { key, date, medId, time, takenAt }) : del("medLog", key);
}

// ---------- ayarlar ----------

export function getSetting(key, fallback) {
  return tx("settings", "readonly", (s) => reqP(s.get(key))).then((r) => (r ? r.value : fallback));
}

export function setSetting(key, value) {
  return tx("settings", "readwrite", (s) => s.put({ key, value }));
}

// ---------- yedek ----------

/** Yalnızca bu telefona ait ayarlar (bildirim kaydı): yedeğe girmez, yedekten gelmez */
const LOCAL_KEYS = new Set(["pushDevice", "pushSync", "pushSub"]);

export async function exportAll() {
  const data = { app: "kalori-takibi", version: 4, exportedAt: new Date().toISOString() };
  for (const st of STORES) data[st] = await getAll(st);
  data.settings = data.settings.filter((s) => !LOCAL_KEYS.has(s.key));
  return data;
}

/** Yedeği içe aktarır. Aynı anahtarlı kayıtlar üzerine yazılır, diğerleri korunur. v1 yedekleri de okunur. */
export async function importAll(data) {
  if (!data || data.app !== "kalori-takibi" || !Array.isArray(data.entries)) {
    throw new Error("Bu dosya BalımFit yedeği değil.");
  }
  const valid = {
    entries: (e) => e?.id && e.date,
    settings: (s) => s?.key && !LOCAL_KEYS.has(s.key),
    myFoods: (f) => f?.id && f.key,
    meals: (m) => m?.id,
    weights: (w) => w?.date && w.kg > 0,
    periods: (p) => p?.id && p.start,
    program: (p) => p?.id,
    workouts: (w) => w?.id && w.date,
    cycleDays: (d) => d?.date,
    meds: (m) => m?.id && m.name && Array.isArray(m.times),
    medLog: (l) => l?.key && l.date,
  };
  for (const st of STORES) {
    const list = Array.isArray(data[st]) ? data[st] : [];
    if (!list.length) continue;
    await tx(st, "readwrite", (s) => {
      for (const x of list) if (valid[st](x)) s.put(x);
    });
  }
  return data.entries.length;
}

export async function wipeAll() {
  for (const st of STORES) await tx(st, "readwrite", (s) => s.clear());
}
