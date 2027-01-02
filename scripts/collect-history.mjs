// Geçmiş menüleri toplar (tek seferlik + ayda bir güncelleme).
//   SAÜ: 2023-01'den bugüne aylık menü (normal + diyet), site kalorileriyle
//   KYK: kepce.org açık API'sinden Sakarya'nın tüm ayları (kahvaltı + akşam)
// Çıktı: data/raw/sau-history.json, data/raw/kyk-history.json
//
// Çalıştırma:  node scripts/collect-history.mjs
// Daha önce çekilmiş (geçmiş) aylar tekrar istenmez; yalnızca eksik aylar ve
// içinde bulunulan/gelecek ay yenilenir. İstekler yavaş atılır (SAÜ sunucusu
// art arda ~60 istekten sonra bir süre cevap vermiyor).

import { load } from "cheerio";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RAW = resolve(ROOT, "data", "raw");
const SAU_FILE = resolve(RAW, "sau-history.json");
const KYK_FILE = resolve(RAW, "kyk-history.json");

const UA = "Mozilla/5.0 (compatible; KaloriTakibi/1.0; kisisel kullanim)";
const SAU_URL = "https://menu.sabis.sakarya.edu.tr/Home/GetirAylikMenu";
const KEPCE = "https://kepce.org/api/v1";
const KYK_CITY = "sakarya";
const SAU_START = "2023-01";
const SAU_DELAY = 2500;
const KEPCE_DELAY = 1500;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => s.replace(/\s+/g, " ").trim();
const TR_MONTHS = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz",
  "ağustos", "eylül", "ekim", "kasım", "aralık"];

function nowTR() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

function monthRange(from, to) {
  const out = [];
  let [y, m] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

async function fetchWithRetry(url, options = {}, tries = 4) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: { "User-Agent": UA, ...(options.headers || {}) },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return res;
    } catch (err) {
      lastErr = err;
      if ([401, 403, 404].includes(err.status)) break; // site izin vermiyor / sayfa yok: beklemek bir şey değiştirmez
      const wait = 15000 * (i + 1); // sunucu yavaşlattıysa bekle
      console.warn(`  tekrar denenecek (${err.cause?.code ?? err.message}), ${wait / 1000} sn`);
      await sleep(wait);
    }
  }
  throw Object.assign(new Error(`${url}: ${lastErr?.cause?.code ?? lastErr?.message}`), { status: lastErr?.status });
}

async function readJson(file, fallback) {
  try { return JSON.parse(await readFile(file, "utf8")); } catch { return fallback; }
}

// ---------- SAÜ ----------

/** "2 Kasım Pazartesi" + "2026-11" -> "2026-11-02" */
function sauDate(header, ym) {
  const m = clean(header).toLocaleLowerCase("tr-TR").match(/^(\d{1,2})\s+(\S+)/);
  if (!m) return null;
  const mi = TR_MONTHS.indexOf(m[2]);
  if (mi < 0) return null;
  const [y, mo] = ym.split("-").map(Number);
  // Aralık sayfasında Ocak günleri olabilir (ve tersi) -> yılı ayarla
  let year = y;
  if (mo === 12 && mi === 0) year++;
  if (mo === 1 && mi === 11) year--;
  return `${year}-${String(mi + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

async function fetchSauMonth(ym, diyet) {
  const [y, m] = ym.split("-").map(Number);
  const res = await fetchWithRetry(SAU_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: new URLSearchParams({ year: y, month: m, diyetMi: diyet }).toString(),
  });
  const $ = load(await res.text());
  const days = {};
  const dishes = {};
  $(".card").each((_, card) => {
    const iso = sauDate($(card).find(".card-header").first().text(), ym);
    if (!iso) return;
    const ids = [];
    $(card).find("li[data-yemekid]").each((_, li) => {
      const id = $(li).attr("data-yemekid");
      const name = clean($(li).clone().children("small").remove().end().text());
      const kcal = Number(($(li).attr("title") || "").match(/Kalori:\s*(\d+)/)?.[1] ?? 0);
      if (!id || !name) return;
      ids.push(id);
      dishes[id] = { name, kcal: kcal > 0 ? kcal : null };
    });
    if (ids.length) days[iso] = ids;
  });
  return { days, dishes };
}

async function collectSau() {
  const db = await readJson(SAU_FILE, { source: SAU_URL, months: {}, dishes: {} });
  const today = nowTR();
  const thisMonth = today.slice(0, 7);
  const [ty, tm] = thisMonth.split("-").map(Number);
  const nextMonth = tm === 12 ? `${ty + 1}-01` : `${ty}-${String(tm + 1).padStart(2, "0")}`;
  const failed = [];
  let requests = 0;

  for (const ym of monthRange(SAU_START, nextMonth)) {
    for (const kind of ["normal", "diyet"]) {
      const have = db.months[ym]?.[kind];
      const isPast = ym < thisMonth;
      if (have && isPast) continue; // geçmiş ay zaten var
      try {
        const { days, dishes } = await fetchSauMonth(ym, kind === "diyet");
        requests++;
        (db.months[ym] ??= {})[kind] = days;
        for (const [id, d] of Object.entries(dishes)) {
          const prev = db.dishes[id];
          // Ad/kalori sonradan düzeltilmiş olabilir: en yeni bilgiyi tut, eski kaloriyi de sakla
          const kcals = new Set(prev?.kcals ?? []);
          if (d.kcal) kcals.add(d.kcal);
          db.dishes[id] = { name: d.name, kcal: d.kcal ?? prev?.kcal ?? null, kcals: [...kcals] };
        }
        console.log(`SAÜ ${ym} ${kind}: ${Object.keys(days).length} gün`);
      } catch (err) {
        failed.push(`${ym} ${kind}`);
        console.error(`SAÜ ${ym} ${kind} HATA: ${err.message}`);
      }
      await sleep(SAU_DELAY);
    }
  }
  db.updated = new Date().toISOString();
  await writeFile(SAU_FILE, JSON.stringify(db) + "\n", "utf8");
  console.log(`SAÜ: ${requests} istek, ${Object.keys(db.dishes).length} farklı yemek` +
    (failed.length ? `, başarısız: ${failed.join(", ")} (tekrar çalıştırınca denenir)` : ""));
}

// ---------- KYK (kepce.org) ----------

const MEAL = { breakfast: "kahvalti", dinner: "aksam" };

async function collectKyk() {
  const db = await readJson(KYK_FILE, {
    source: "https://kepce.org (açık API, github.com/koder-cog/kepce)", months: {}, days: {},
  });
  const thisMonth = nowTR().slice(0, 7);
  const res = await fetchWithRetry(`${KEPCE}/menus/months?city=${KYK_CITY}`);
  const months = await res.json();
  let requests = 0;

  for (const ym of months) {
    if (db.months[ym] && ym < thisMonth) continue;
    const [y, m] = ym.split("-").map(Number);
    await sleep(KEPCE_DELAY);
    const data = await (await fetchWithRetry(
      `${KEPCE}/menus?city=${KYK_CITY}&year=${y}&month=${m}`)).json();
    requests++;
    let n = 0;
    for (const meal of data) {
      const key = MEAL[meal.meal_type];
      if (!key || !meal.serve_date) continue;
      const items = (meal.items ?? []).map((it) => ({
        name: clean(it.name ?? ""),
        cat: it.category ?? null,
        alt: !!it.is_alternative,
        slot: it.order_index ?? null,
        dishId: it.master_data?.dish_id ?? null,
        ...(it.raw_name && it.raw_name !== it.name ? { raw: clean(it.raw_name) } : {}),
      })).filter((it) => it.name);
      (db.days[meal.serve_date] ??= {})[key] = items;
      n++;
    }
    db.months[ym] = { meals: n, fetched: new Date().toISOString() };
    console.log(`KYK ${ym}: ${n} öğün`);
  }
  db.updated = new Date().toISOString();
  db.days = Object.fromEntries(Object.entries(db.days).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(KYK_FILE, JSON.stringify(db) + "\n", "utf8");
  console.log(`KYK: ${requests} istek, ${Object.keys(db.days).length} gün`);
}

// ---------- KYK site kalorileri (kontrol için) ----------
// kykyurtmenu.com akşam yemeği için yemek başı kcal veriyor (yalnızca içinde bulunulan ay).
// kykyemek.com'un kahvaltı değerleri data/menu.json'dan (fetch-menus.mjs) okunur.

const KCAL_FILE = resolve(RAW, "kyk-site-kcal.json");

async function collectKykKcal() {
  const db = await readJson(KCAL_FILE, { sources: {}, dishes: {} });
  const add = (name, kcal, src, date) => {
    if (!name || !(kcal > 0)) return;
    const d = (db.dishes[name] ??= {});
    (d[src] ??= {})[String(kcal)] = date;
  };

  const today = nowTR();
  const [y, m] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let ok = 0;
  for (let d = 1; d <= lastDay; d++) {
    const iso = `${today.slice(0, 7)}-${String(d).padStart(2, "0")}`;
    try {
      const html = await (await fetchWithRetry(`https://kykyurtmenu.com/${KYK_CITY}?date=${iso}`)).text();
      const $ = load(html);
      $("span.text-sm").each((_, s) => {
        const kcal = Number(clean($(s).next("span").text()).match(/^(\d+)\s*kcal/i)?.[1] ?? 0);
        add(clean($(s).text()), kcal, "kykyurtmenu", iso);
      });
      ok++;
    } catch (err) {
      console.error(`kykyurtmenu ${iso} HATA: ${err.message}`);
      if (err.status === 401 || err.status === 403) {
        console.error("kykyurtmenu otomatik okumaya izin vermiyor; bu kaynak atlandı, eldeki değerler korunur.");
        break;
      }
    }
    await sleep(KEPCE_DELAY);
  }
  db.sources.kykyurtmenu = "https://kykyurtmenu.com (akşam, yemek başı kcal)";

  const menu = await readJson(resolve(ROOT, "data", "menu.json"), { days: {} });
  for (const [iso, day] of Object.entries(menu.days)) {
    for (const meal of ["kahvalti", "aksam"]) {
      for (const it of day.kyk?.[meal]?.items ?? []) if (!it.est) add(it.name, it.kcal, "kykyemek", iso);
    }
  }
  db.sources.kykyemek = "https://kykyemek.com (kahvaltı, bazı günler data-foods)";
  db.updated = new Date().toISOString();
  await writeFile(KCAL_FILE, JSON.stringify(db, null, 1) + "\n", "utf8");
  console.log(`KYK site kcal: ${ok} gün, ${Object.keys(db.dishes).length} yemek`);
}

await mkdir(RAW, { recursive: true });
const only = process.argv[2]; // "sau" | "kyk" | "kcal" | yok
const jobs = [];
const run = (name, fn) => jobs.push(fn().catch((e) => { console.error(`${name} HATA:`, e); process.exitCode = 1; }));
if (!only || only === "kyk") run("KYK", collectKyk);
if (!only || only === "sau") run("SAÜ", collectSau);
if (!only || only === "kcal") run("KYK kcal", collectKykKcal);
await Promise.all(jobs);
