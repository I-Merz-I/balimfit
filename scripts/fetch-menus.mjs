// Sakarya Üniversitesi yemekhane menüsü + Sakarya KYK menüsü toplayıcı.
// Çıktı: data/menu.json  (PWA bu dosyayı okur)
//
// Çalıştırma:  node scripts/fetch-menus.mjs
// GitHub Actions günde birkaç kez çalıştırır (.github/workflows/menus.yml). Sonraki çalışmalar --eksikse ile gelir:
// bugünün ve yarının KYK menüsü varsa ve veri bugünküyse hiçbir siteye istek atılmaz. KYK yeni ayın menüsünü bazen
// ayın 1'inde gün içinde yayınlıyor (Ocak 2027'de böyle oldu); eksikken birkaç saatte bir yeniden bakılır.
//
// KYK menü adları: kepce.org açık API (birincil, ay başına 1 istek). kykyemek.com sayfası
// (kahvaltı + akşam, 2 istek) yedek kaynak + sitenin kalori/aralık bilgisi + "Al Götür" menüleri.
// Üniversite için 7 gün = 7 istek.

import { load } from "cheerio";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compute, dishKey } from "./lib/estimate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "data", "menu.json");
const FOODS_DB = resolve(ROOT, "data", "foods-db.json");

const UNI_URL = "https://menu.sabis.sakarya.edu.tr/Home/GetirGunlukMenu";
const KYK_URL = "https://kykyemek.com/";
const KEPCE = "https://kepce.org/api/v1";
const KYK_CITY = "Sakarya";
const DAYS_AHEAD = 7; // bugün + 6 gün
const KEEP_PAST_DAYS = 14; // eski günleri bu kadar sakla
const UA = "Mozilla/5.0 (compatible; KaloriTakibi/1.0; kisisel kullanim)";

const TR_MONTHS = {
  ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6,
  temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12,
};

// ---------- yardımcılar ----------

/** Türkiye saatine göre YYYY-MM-DD */
function isoDateTR(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const clean = (s) => s.replace(/\s+/g, " ").trim();

/** "Tutmaç Çorba" ile "TUTMAÇ ÇORBA" eşleşsin diye */
const norm = (s) => clean(s).toLocaleLowerCase("tr-TR");

async function fetchText(url, options = {}, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: { "User-Agent": UA, ...(options.headers || {}) },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw new Error(`${url}: ${lastErr?.message ?? lastErr}`);
}

// ---------- Sakarya Üniversitesi ----------

function parseUniList($, container) {
  const items = [];
  $(container).find("li[data-yemekid]").each((_, li) => {
    const $li = $(li);
    const id = Number($li.attr("data-yemekid")) || undefined;
    const kcalText = $li.find("small").text(); // " - 185 kcal"
    const m = kcalText.match(/(\d+)\s*kcal/i);
    const kcal = m ? Number(m[1]) : null;
    const name = clean($li.clone().children("small").remove().end().text());
    if (!name) return;
    items.push({ name, kcal: kcal > 0 ? kcal : null, ...(id ? { id } : {}) });
  });
  return items;
}

async function fetchUniDay(iso) {
  const [y, mo, d] = iso.split("-").map(Number);
  const html = await fetchText(UNI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: new URLSearchParams({ year: y, month: mo, day: d }).toString(),
  });
  const $ = load(html);
  const normal = parseUniList($, ".normalmenu");
  const diyet = parseUniList($, ".diyetmenu");
  if (!normal.length && !diyet.length) return null; // hafta sonu / tatil
  return { normal, diyet };
}

async function fetchUni(dates) {
  const out = {};
  for (const iso of dates) {
    const day = await fetchUniDay(iso);
    if (day) out[iso] = day;
    await new Promise((r) => setTimeout(r, 400)); // sunucuyu yormamak için
  }
  return out;
}

// ---------- KYK (kykyemek.com) ----------

/** "11 Aralık 2026 Cuma" -> "2026-12-11" */
function parseTrDate(text) {
  const m = clean(text).match(/^(\d{1,2})\s+(\S+)\s+(\d{4})/);
  if (!m) return null;
  const month = TR_MONTHS[m[2].toLocaleLowerCase("tr-TR")];
  if (!month) return null;
  return `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function parseKykPage(html) {
  const $ = load(html);
  const days = {};
  $(".card.cardStyle").each((_, card) => {
    const $card = $(card);
    const iso = parseTrDate($card.find("p.cardDate").first().text());
    if (!iso) return;

    // Sitenin verdiği yemek başı kaloriler (her gün yok)
    const kcalByName = new Map();
    const foodsAttr = $card.find("[data-foods]").attr("data-foods");
    if (foodsAttr) {
      try {
        for (const f of JSON.parse(foodsAttr)) {
          if (f?.name && f.calori > 0) kcalByName.set(norm(f.name), f.calori);
        }
      } catch { /* bozuk JSON: yok say */ }
    }
    const kcalOf = (name) => kcalByName.get(norm(name)) ?? null;

    const items = [];
    let group = 0;
    const body = $card.find(".card-body").first();
    let algotur = null;
    const fm = body.find("[data-fastmenus]").attr("data-fastmenus");
    if (fm) {
      try {
        algotur = JSON.parse(fm).map((m) => clean(m.name ?? "")).filter(Boolean);
      } catch { /* yok say */ }
    }
    body.children("div").first().children("p").each((_, p) => {
      const $p = $(p);
      if ($p.attr("data-fastmenus") !== undefined) return; // "Al Götür Menü" linki
      if ($p.hasClass("food-detail-text")) {
        const name = clean($p.text());
        if (name) items.push({ name, kcal: kcalOf(name), extra: true });
        return;
      }
      if (!$p.hasClass("food-main-text")) return;
      const spans = $p.children("span.food-main-text");
      if (spans.length > 1) {
        // "Mercimek Çorba / Tavuk Çorba" -> alternatifler (biri seçilir)
        group++;
        spans.each((_, s) => {
          const name = clean($(s).text());
          if (name) items.push({ name, kcal: kcalOf(name), group });
        });
      } else {
        const name = clean($p.text());
        if (name) items.push({ name, kcal: kcalOf(name) });
      }
    });

    const kcalText = clean(body.find(".fa-fire-flame-curved").first().parent().text());
    const rm = kcalText.match(/~?\s*(\d+)(?:\s*-\s*(\d+))?\s*kcal/i);
    const range = rm ? (rm[2] ? `${rm[1]}-${rm[2]}` : rm[1]) : null;

    if (items.length) {
      days[iso] = { items, range, ...(algotur?.length ? { algotur } : {}) };
      Object.defineProperty(days[iso], "kcalOf", { value: kcalOf, enumerable: false });
    }
  });
  return days;
}

async function fetchKykMeal(isDinner) {
  const html = await fetchText(KYK_URL, {
    headers: { Cookie: `city=${KYK_CITY}; mealType=${isDinner}` },
  });
  if (!html.includes("cardStyle")) throw new Error("sayfada hiç menü yok (yeni ay henüz yayınlanmamış olabilir)");
  if (!html.includes(`'${KYK_CITY}')`)) {
    throw new Error(`KYK sayfası ${KYK_CITY} için gelmedi (site yapısı değişmiş olabilir)`);
  }
  return parseKykPage(html);
}

// ---------- KYK (kepce.org) ----------

const KEPCE_MEAL = { breakfast: "kahvalti", dinner: "aksam" };
const KYK_EXTRA_CATS = new Set(["SU", "EKMEK"]);

/** kepce öğünü -> menu.json biçimi: aynı sıradaki (order_index) yemekler alternatif (biri seçilir) */
function kepceItems(list) {
  const bySlot = new Map();
  for (const it of list ?? []) {
    const name = clean(it.raw_name || it.name || "");
    if (!name) continue;
    const slot = it.order_index ?? bySlot.size;
    if (!bySlot.has(slot)) bySlot.set(slot, []);
    bySlot.get(slot).push({ name, cat: it.category ?? null });
  }
  const items = [];
  let group = 0;
  for (const [, arr] of [...bySlot.entries()].sort((a, b) => a[0] - b[0])) {
    const g = arr.length > 1 ? ++group : null;
    for (const it of arr) {
      items.push({
        name: it.name, kcal: null,
        ...(g ? { group: g } : {}),
        ...(KYK_EXTRA_CATS.has(it.cat) ? { extra: true } : {}),
      });
    }
  }
  return items;
}

async function fetchKepce(dates) {
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const out = {};
  for (const ym of months) {
    const [y, m] = ym.split("-").map(Number);
    const data = JSON.parse(await fetchText(`${KEPCE}/menus?city=${KYK_CITY.toLocaleLowerCase("tr-TR")}&year=${y}&month=${m}`,
      { headers: { Accept: "application/json" } }));
    for (const meal of Array.isArray(data) ? data : []) {
      const key = KEPCE_MEAL[meal.meal_type];
      if (!key || !meal.serve_date) continue;
      const items = kepceItems(meal.items);
      if (items.length) (out[meal.serve_date] ??= {})[key] = { items };
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  return out;
}

async function fetchKykyemek() {
  const kahvalti = await fetchKykMeal(false);
  await new Promise((r) => setTimeout(r, 1000));
  const aksam = await fetchKykMeal(true);
  const out = {};
  for (const [iso, v] of Object.entries(kahvalti)) (out[iso] ??= {}).kahvalti = v;
  for (const [iso, v] of Object.entries(aksam)) (out[iso] ??= {}).aksam = v;
  return out;
}

/** Menü adları kepce'den; kykyemek'ten site kalorisi, kalori aralığı ve Al Götür. kepce yoksa kykyemek. */
async function fetchKyk(dates) {
  const [kepce, site] = await Promise.allSettled([fetchKepce(dates), fetchKykyemek()]);
  if (kepce.status === "rejected") console.error("kepce HATA:", kepce.reason?.message ?? kepce.reason);
  if (site.status === "rejected") console.error("kykyemek HATA:", site.reason?.message ?? site.reason);
  if (kepce.status === "rejected" && site.status === "rejected") throw new Error("KYK: iki kaynak da alınamadı");
  const k = kepce.status === "fulfilled" ? kepce.value : {};
  const s = site.status === "fulfilled" ? site.value : {};
  const out = {};
  let fromKepce = 0, fromSite = 0;
  for (const iso of new Set([...Object.keys(k), ...Object.keys(s)])) {
    for (const meal of ["kahvalti", "aksam"]) {
      const kv = k[iso]?.[meal], sv = s[iso]?.[meal];
      if (!kv && !sv) continue;
      let v;
      if (kv) {
        fromKepce++;
        v = { items: kv.items };
        if (sv?.kcalOf) for (const it of v.items) it.kcal = sv.kcalOf(it.name);
      } else {
        fromSite++;
        v = { items: sv.items };
      }
      if (sv?.range) v.range = sv.range;
      if (sv?.algotur) v.algotur = sv.algotur;
      (out[iso] ??= {})[meal] = v;
    }
  }
  console.log(`KYK: kepce ${fromKepce} öğün, kykyemek yedeği ${fromSite} öğün`);
  return { days: out, via: kepce.status === "fulfilled" ? "kepce" : "kykyemek" };
}

// ---------- ana akış ----------

async function readPrevious() {
  try {
    return JSON.parse(await readFile(OUT, "utf8"));
  } catch {
    return { days: {}, sources: {} };
  }
}

/** Yeniden bakmaya gerek var mı? (bugün ya da yarın KYK yok, son deneme hatalı, ya da veri bugünün değil) */
export function needsFetch(prev, today) {
  const full = (iso) => prev.days?.[iso]?.kyk?.kahvalti && prev.days[iso].kyk.aksam;
  const fresh = (s) => s?.ok && s.updated && isoDateTR(new Date(s.updated)) === today;
  return !(full(today) && full(addDays(today, 1)) && fresh(prev.sources?.uni) && fresh(prev.sources?.kyk));
}

async function main() {
  const today = isoDateTR();
  if (process.argv.includes("--eksikse") && !needsFetch(await readPrevious(), today)) {
    return console.log("Menüler tam ve güncel; siteler yeniden sorulmadı.");
  }
  const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const prev = await readPrevious();
  const days = prev.days ?? {};
  const sources = prev.sources ?? {};
  const now = new Date().toISOString();

  const results = await Promise.allSettled([fetchUni(dates), fetchKyk(dates)]);
  const [uni, kyk] = results;

  if (uni.status === "fulfilled") {
    for (const iso of dates) {
      if (uni.value[iso]) (days[iso] ??= {}).uni = uni.value[iso];
      else if (days[iso]) delete days[iso].uni;
    }
    sources.uni = { ok: true, updated: now };
    console.log(`Üni: ${Object.keys(uni.value).length} gün menü bulundu`);
  } else {
    sources.uni = { ...sources.uni, ok: false, error: String(uni.reason?.message ?? uni.reason), failed: now };
    console.error("Üni HATA:", uni.reason);
  }

  if (kyk.status === "fulfilled") {
    // KYK sayfası tüm ayı verir; yalnızca bugünden itibaren olanları ve yakın geçmişi tut
    for (const [iso, v] of Object.entries(kyk.value.days)) {
      if (iso >= addDays(today, -KEEP_PAST_DAYS)) (days[iso] ??= {}).kyk = v;
    }
    sources.kyk = { ok: true, updated: now, via: kyk.value.via };
    console.log(`KYK: ${Object.keys(kyk.value.days).length} gün menü bulundu (${kyk.value.via})`);
    if (!days[today]?.kyk) console.warn(`::warning::Bugünün KYK menüsü henüz yayınlanmamış; birkaç saat sonra yeniden bakılacak.`);
  } else {
    sources.kyk = { ...sources.kyk, ok: false, error: String(kyk.reason?.message ?? kyk.reason), failed: now };
    console.error("KYK HATA:", kyk.reason);
  }

  // Eski günleri temizle, boş günleri at, tarihe göre sırala
  const cutoff = addDays(today, -KEEP_PAST_DAYS);
  const sorted = Object.fromEntries(
    Object.entries(days)
      .filter(([iso, v]) => iso >= cutoff && Object.keys(v).length)
      .sort(([a], [b]) => a.localeCompare(b)),
  );

  // Sitelerin verdiği kalorileri biriktir; kalorisi yazmayan günlerde aynı yemeğe uygula.
  const kcalDb = { ...(prev.kcalDb ?? {}) };
  const allItems = (day) => [
    ...(day.uni?.normal ?? []), ...(day.uni?.diyet ?? []),
    ...(day.kyk?.kahvalti?.items ?? []), ...(day.kyk?.aksam?.items ?? []),
  ];
  for (const day of Object.values(sorted)) {
    for (const it of allItems(day)) {
      const site = it.site ?? (!it.st && !it.est ? it.kcal : null); // yalnızca sitenin kendi değeri
      if (site) kcalDb[norm(it.name)] = site;
    }
  }
  for (const day of Object.values(sorted)) {
    for (const it of allItems(day)) {
      if (it.kcal == null && kcalDb[norm(it.name)]) {
        it.kcal = kcalDb[norm(it.name)];
        it.est = true; // başka günden alınmış değer
      }
    }
  }

  await annotateFromFoodsDb(sorted);

  await mkdir(dirname(OUT), { recursive: true });
  const sortedDb = Object.fromEntries(Object.entries(kcalDb).sort(([a], [b]) => a.localeCompare(b, "tr")));
  await writeFile(OUT, JSON.stringify({ updated: now, sources, days: sorted, kcalDb: sortedDb }, null, 1) + "\n", "utf8");
  console.log(`Yazıldı: ${OUT}`);

  // İki kaynak da başarısızsa workflow kırmızı görünsün
  if (uni.status === "rejected" && kyk.status === "rejected") process.exit(1);
}

// ---------- yemek veritabanı (data/foods-db.json) ----------
// Her menü satırına doğrulanmış kalori + makro ekler:
//   kcal, p (protein g), c (karbonhidrat g), f (yağ g), g (porsiyon g), st (durum)
//   st: dogrulandi | supheli | duzeltildi | hesaplandi | elle | yeni (veritabanında yok, tabloyla hesaplandı)
const OK_DIFF = 0.25, BAD_DIFF = 0.6;

async function annotateFromFoodsDb(days) {
  let db;
  try { db = JSON.parse(await readFile(FOODS_DB, "utf8")); } catch { return; }
  const bySau = new Map(), byKey = new Map();
  for (const f of db.foods) {
    if (f.saüId) bySau.set(f.saüId, f);
    const k = dishKey(f.name);
    if (!byKey.has(`${f.source}:${k}`)) byKey.set(`${f.source}:${k}`, f);
    if (!byKey.has(`any:${k}`)) byKey.set(`any:${k}`, f);
  }
  const put = (it, v, st) => {
    Object.assign(it, { kcal: v.kcal, p: v.protein, c: v.carb, f: v.fat, g: v.grams, st });
    delete it.est;
  };
  const annotate = (it, source, diet) => {
    // sitenin kendi değeri (önceki çalıştırmada işlendiyse it.site içinde saklı)
    const site = it.site ?? (!it.st && !it.est && it.kcal ? it.kcal : null);
    if (site) it.site = site;
    const k = dishKey(it.name);
    const hit = (source === "sau" && it.id && bySau.get(it.id)) || byKey.get(`${source}:${k}`) || byKey.get(`any:${k}`);
    if (hit) return put(it, hit, hit.status);
    // Yeni yemek: aynı tablo + porsiyonlarla hesapla
    const r = compute(it.name, { diet, calib: source === "sau" ? db.sauCalib : null });
    if (!r.lines.length || r.missing.length) return; // hesaplanamadı: uygulama yerel tahmin gösterir
    if (site && r.kcal) {
      const diff = Math.abs(site - r.kcal) / r.kcal;
      const s = site / r.kcal;
      if (diff <= OK_DIFF) {
        return put(it, { ...r, kcal: site, protein: +(r.protein * s).toFixed(1),
          carb: +(r.carb * s).toFixed(1), fat: +(r.fat * s).toFixed(1) }, "dogrulandi");
      }
      return put(it, r, diff > BAD_DIFF ? "duzeltildi" : "supheli");
    }
    put(it, r, "yeni");
  };
  for (const day of Object.values(days)) {
    const normalIds = new Set((day.uni?.normal ?? []).map((n) => n.id).filter(Boolean));
    for (const it of day.uni?.normal ?? []) annotate(it, "sau", false);
    for (const it of day.uni?.diyet ?? []) annotate(it, "sau", !normalIds.has(it.id));
    for (const meal of ["kahvalti", "aksam"]) for (const it of day.kyk?.[meal]?.items ?? []) annotate(it, "kyk", false);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
