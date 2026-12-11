// IndexedDB sarmalayıcı. Tüm kişisel veriler sadece bu cihazda tutulur.
//
// entries:  { id, date: "YYYY-MM-DD", meal: "kahvalti"|"ogle"|"aksam"|"ara",
//             name, kcalPer, qty, kcal, source: "kyk"|"uni"|"elle"|"db", createdAt }
// settings: { key, value }

const DB_NAME = "kalori-takibi";
const DB_VERSION = 1;
let dbPromise;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("entries")) {
        const s = db.createObjectStore("entries", { keyPath: "id" });
        s.createIndex("date", "date");
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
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

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// ---------- öğün kayıtları ----------

export function addEntries(list) {
  const now = Date.now();
  return tx("entries", "readwrite", (s) => {
    for (const e of list) {
      const qty = Number(e.qty) || 1;
      const kcalPer = Math.max(0, Number(e.kcalPer) || 0);
      s.put({
        id: uid(),
        date: e.date,
        meal: e.meal,
        name: String(e.name).trim(),
        kcalPer,
        qty,
        kcal: Math.round(kcalPer * qty),
        source: e.source || "elle",
        createdAt: now,
      });
    }
  });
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

export function deleteEntry(id) {
  return tx("entries", "readwrite", (s) => s.delete(id));
}

export function entriesFor(date) {
  return tx("entries", "readonly", (s) => reqP(s.index("date").getAll(date))).then((list) =>
    list.sort((a, b) => a.createdAt - b.createdAt),
  );
}

export function allEntries() {
  return tx("entries", "readonly", (s) => reqP(s.getAll()));
}

/** Son N günün günlük toplamları: { "YYYY-MM-DD": kcal } */
export async function dailyTotals() {
  const totals = {};
  for (const e of await allEntries()) totals[e.date] = (totals[e.date] || 0) + e.kcal;
  return totals;
}

/** Sık eklenenler (hızlı ekleme için) */
export async function frequentFoods(limit = 12) {
  const counts = new Map();
  for (const e of await allEntries()) {
    const k = e.name.toLocaleLowerCase("tr-TR");
    const c = counts.get(k) || { name: e.name, kcal: e.kcalPer, n: 0, last: 0 };
    c.n++;
    if (e.createdAt > c.last) Object.assign(c, { kcal: e.kcalPer, last: e.createdAt, name: e.name });
    counts.set(k, c);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, limit);
}

// ---------- ayarlar ----------

export function getSetting(key, fallback) {
  return tx("settings", "readonly", (s) => reqP(s.get(key))).then((r) => (r ? r.value : fallback));
}

export function setSetting(key, value) {
  return tx("settings", "readwrite", (s) => s.put({ key, value }));
}

// ---------- yedek ----------

export async function exportAll() {
  const [entries, settings] = await Promise.all([
    allEntries(),
    tx("settings", "readonly", (s) => reqP(s.getAll())),
  ]);
  return { app: "kalori-takibi", version: 1, exportedAt: new Date().toISOString(), entries, settings };
}

/** Yedeği içe aktarır. Aynı id'li kayıtlar üzerine yazılır, diğerleri korunur. */
export async function importAll(data) {
  if (!data || data.app !== "kalori-takibi" || !Array.isArray(data.entries)) {
    throw new Error("Bu dosya Kalori Takibi yedeği değil.");
  }
  await tx("entries", "readwrite", (s) => {
    for (const e of data.entries) if (e && e.id && e.date) s.put(e);
  });
  await tx("settings", "readwrite", (s) => {
    for (const st of data.settings || []) if (st && st.key) s.put(st);
  });
  return data.entries.length;
}

export async function wipeAll() {
  await tx("entries", "readwrite", (s) => s.clear());
  await tx("settings", "readwrite", (s) => s.clear());
}
