// İnternet araması: Tavily (ücretsiz plan: ayda 1.000 kredi, gelişmiş arama 2 kredi → ~500 arama/ay).
// Anahtar yalnızca bu telefonda (Ayarlar) saklanır. Bulunan sayfa alıntıları Gemini'ye verilir;
// kaloriyi Gemini bu alıntılardan çıkarır (Gemini'nin kendi Google araması ücretsiz anahtarda kapalı).
import * as db from "./db.js";

const API = "https://api.tavily.com/search";

export const getSearchKey = () => db.getSetting("tavilyKey", "");

const NUM_LINE = /kcal|kalori|enerji|calor|protein|karbonhidrat|yağ|\bkj\b/i;
const lines = (raw) => String(raw ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
export const fold = (t) => String(t ?? "").toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");

const STOP = new Set(["yedim", "yedik", "ictim", "bir", "iki", "tane", "adet", "ile", "menu", "menusu", "kalori", "buyuk", "kucuk", "orta", "boy", "yarim", "porsiyon"]);

/** Yazıdaki ürün sözcükleri ("popeyesten" → "popeyes") */
export function wordsOf(text) {
  return [...new Set(fold(text).split(/[^a-z0-9]+/)
    .map((w) => (w.length >= 7 ? w.replace(/(?:d|t)(?:e|a)n$/, "") : w))
    .filter((w) => w.length >= 3 && !STOP.has(w)))];
}

/** Sayfa metninden besin değeri geçen satırları (± komşu satır) al */
function nutritionLines(raw, max) {
  const ls = lines(raw);
  const keep = new Set();
  ls.forEach((l, i) => {
    if (NUM_LINE.test(l) && /\d/.test(l)) for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < ls.length) keep.add(j);
  });
  let out = "";
  for (const i of [...keep].sort((a, b) => a - b)) {
    const l = ls[i].slice(0, 300);
    if (out.length + l.length > max) break;
    out += l + "\n";
  }
  return out.trim();
}

export const tokens = (l) => fold(l).split(/[^a-z0-9]+/).filter(Boolean);
export const same = (tok, w) => tok === w || (w.length >= 4 && tok.length >= 4 && (tok.startsWith(w) || w.startsWith(tok)));

/**
 * Uzun sayfada ürünün geçtiği yeri bul ve oradan sonraki ~45 satırı al (besin tablosu genelde ürün adının altında).
 * Sitenin adındaki sözcükler sayılmaz (packetburger.com'da "packet", "burger"); kısa (başlık) satırlar öne geçer.
 * Ürün adı bulunamazsa besin satırlarına düşer.
 */
function excerpt(raw, words, max = 2500, site = "") {
  if (!raw) return "";
  const label = siteLabel(site);
  const own = words.filter((w) => !label.includes(w));
  const ws = own.length ? own : words;
  const ls = lines(raw);
  const score = ls.map((l) => {
    if (l.length > 200) return 0;
    const t = tokens(l);
    const n = ws.filter((w) => t.some((x) => same(x, w))).length;
    if (!n) return 0;
    const compact = t.join("");
    // kısa başlık satırı öne; bitişik yazılan ad birebir geçiyorsa ("cheeseburger" ↔ "Cheese Burger") daha da öne
    return n + (l.length <= 60 ? 0.5 : 0) + (ws.some((w) => compact.includes(w)) ? 0.3 : 0) - l.length / 1000;
  });
  const best = Math.max(0, ...score);
  if (best > 0) {
    let out = "";
    const top = score.map((s, i) => [s, i]).filter(([s]) => s >= Math.floor(best)).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
    for (const i of top.slice(0, 4)) {
      const part = ls.slice(Math.max(0, i - 2), i + 45).map((l) => l.slice(0, 300)).join("\n");
      if (out && out.length + part.length > max) break;
      out += (out ? "\n…\n" : "") + part;
    }
    if (/\d/.test(out)) return out.slice(0, max);
  }
  return nutritionLines(raw, max);
}

const TLD = new Set(["com", "tr", "net", "org", "app", "co", "io", "info", "biz", "gen", "web", "shop", "online"]);
/** Sitenin marka adı: "www.packetburger.com.tr" → "packetburger", "tr.popeyes.com" → "popeyes" */
function siteLabel(h) {
  const parts = fold(h).split(".").filter(Boolean);
  while (parts.length > 1 && TLD.has(parts[parts.length - 1])) parts.pop();
  return (parts[parts.length - 1] ?? "").replace(/[^a-z0-9]/g, "");
}

/** Site, yazıda geçen markanın sitesi mi? ("packet burger" ↔ packetburger.com; tek harf yazım hatası olur: "popoyes" ↔ popeyes) */
function brandSite(h, text, place) {
  const label = siteLabel(h);
  if (label.length < 4) return false;
  const compact = fold(`${text} ${place ?? ""}`).replace(/[^a-z0-9]/g, "");
  if (compact.includes(label)) return true;
  if (label.length < 5) return false;
  for (let i = 0; i + label.length <= compact.length; i++) {
    let diff = 0;
    for (let j = 0; j < label.length && diff <= 1; j++) if (compact[i + j] !== label[j]) diff++;
    if (diff <= 1) return true;
  }
  return false;
}

export const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// Besin değeri toplayan / yemek siparişi / sosyal medya siteleri: "markanın kendi sitesi" sayılmaz
const AGGREGATOR = /fatsecret|neyediginibil|eatbetter|diyetkolik|diyetisyen|yemeksepeti|getir|trendyol|migros|carrefour|instagram|facebook|tiktok|youtube|twitter|x\.com|reddit|wikipedia|eksisozluk|tripadvisor|google|calorie|kalori|nutrition|myfitnesspal|yemek\.com|nefisyemek|lezzet|hurriyet|milliyet|sabah|haber|ntv|cnn/i;

/**
 * Sayfayı tarayıcı gibi açıp çizilmiş hâlini metin olarak getir (Jina Reader, anahtarsız: dakikada 20 sayfa).
 * Bazı siteler besin tablosunu JavaScript ile çiziyor; arama servisinin düz metninde o sayılar olmuyor.
 */
const PAGE_TTL = 7 * 24 * 60 * 60 * 1000;
const PAGE_MAX = 8;

/** Okunmuş besin sayfaları telefonda 7 gün saklanır: aynı markaya ikinci soru beklemesiz */
async function cachedPage(url) {
  const c = (await db.getSetting("pageCache", {})) || {};
  const e = c[url];
  return e && Date.now() - e.t < PAGE_TTL ? e.text : null;
}
async function savePage(url, text) {
  const c = (await db.getSetting("pageCache", {})) || {};
  c[url] = { t: Date.now(), text: text.slice(0, 120000) };
  const keep = Object.entries(c).sort((a, b) => b[1].t - a[1].t).slice(0, PAGE_MAX);
  await db.setSetting("pageCache", Object.fromEntries(keep));
}
/** Sitenin besin değerleri sayfası (host → adres), bir kez bulununca hatırlanır */
const nutriPages = async () => (await db.getSetting("nutriPages", {})) || {};
async function rememberNutriPage(url) {
  const m = await nutriPages();
  m[host(url)] = url;
  await db.setSetting("nutriPages", m);
}

export async function readPage(url, { links = false, timeout = links ? 15000 : 30000 } = {}) {
  if (!links) {
    const hit = await cachedPage(url);
    if (hit) return hit;
  }
  // Taze okuma (X-No-Cache): Jina'nın önbelleğindeki kopya bazen JavaScript çalışmadan alınmış oluyor (tablo yok).
  // Bağlantı listesi için onun önbelleği yeterli (menü bağlantıları JavaScript'siz de var) ve çok daha hızlı.
  const headers = links ? { Accept: "text/plain", "X-With-Links-Summary": "true" } : { Accept: "text/plain", "X-No-Cache": "true" };
  const res = await fetch(`https://r.jina.ai/${url}`, { headers, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`Jina ${res.status}`);
  const text = await res.text();
  if (!links && hasKcal(text)) await savePage(url, text);
  return text;
}

// "543 kcal" ya da tablo: "Enerji (kcal) | 543"
const hasKcal = (t) => /\d[\d.,]*\s*(?:kcal|kalori)\b|kcal\s*\)?[\s|:]*\d/i.test(t);
const NUTRI_LINK = /besin|beslenme|nutrition|kalori|calorie|alerjen|allergen/i;
const sameUrl = (a, b) => String(a).replace(/\/$/, "") === String(b).replace(/\/$/, "");

/** Sayfadaki aynı siteye ait "Besin Değerleri" bağlantısı (menü/ürün sayfasında kalori yoksa oraya bakılır) */
function nutritionLink(page, url) {
  const h = host(url);
  for (const [, label, href] of String(page).matchAll(/\[([^\]]{0,80})\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (host(href) === h && !sameUrl(href, url) && (NUTRI_LINK.test(label) || NUTRI_LINK.test(fold(href)))) return href;
  }
  return null;
}

/** Alıntıda ürün adı (sitenin adı dışındaki sözcükler) ve kalori geçiyor mu */
function productKcal(part, words, site) {
  if (!hasKcal(part)) return false;
  const label = siteLabel(site);
  const own = words.filter((w) => !label.includes(w));
  const t = tokens(part);
  return !own.length || own.some((w) => t.some((x) => same(x, w)));
}

/** Sayfayı oku, ürünün kalorili alıntısını döndür (yoksa null) */
async function tryPage(url, words) {
  const page = await readPage(url);
  const part = excerpt(page, words, 5000, host(url));
  return productKcal(part, words, host(url)) ? { part, url } : null;
}

/** Sözlerden ilk dolu sonucu ver (hepsi boşsa null) */
const firstHit = (promises) =>
  new Promise((resolve) => {
    let left = promises.length;
    for (const p of promises) p.then((v) => (v ? resolve(v) : --left || resolve(null)), () => --left || resolve(null));
  });

/**
 * Markanın sayfasını oku. Aynı anda sitenin besin değerleri sayfası da aranır ve okunur (sırayla değil);
 * hangisinde ürünün kalorisi önce çıkarsa o alınır. En fazla 25 sn;
 * daha uzun süren okuma arkada tamamlanıp saklanır, aynı markaya ikinci soruda hazır olur.
 */
async function readOfficial(url, words) {
  const known = (await nutriPages())[host(url)];
  const main = tryPage(url, words).then(async (r) => (r && (await rememberNutriPage(r.url)), r));
  const viaLink = (async () => {
    const link = known ?? nutritionLink(await readPage(url, { links: true }).catch(() => ""), url);
    if (!link || sameUrl(link, url)) return null;
    const r = await tryPage(link, words);
    if (r) await rememberNutriPage(link);
    return r;
  })();
  const timeout = new Promise((r) => setTimeout(() => r(null), 25000));
  return Promise.race([firstHit([main, viaLink]), timeout]);
}

/** Bu markanın besin sayfası daha önce bulunduysa (ör. "packet burger" → packetburger.com/besin-degerleri) */
async function knownPageFor(text, place) {
  for (const [h, url] of Object.entries(await nutriPages())) if (brandSite(h, text, place)) return url;
  return null;
}

/**
 * Tavily isteği → sonuç listesi. Anahtar yoksa err.noKey.
 * Hata: err.status (401 anahtar, 432/433 aylık hak bitti, 429 hız sınırı)
 */
export async function tavily(body, ms = 15000) {
  const key = await getSearchKey();
  if (!key) {
    const e = new Error("Tavily anahtarı yok");
    e.noKey = true;
    throw e;
  }
  let res;
  try {
    res = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(ms), // cevap gelmezse aramasız devam
      body: JSON.stringify({ include_answer: false, country: "turkey", ...body }),
    });
  } catch (err) {
    throw new Error(err.name === "TimeoutError" ? "Tavily zamanında cevap vermedi" : "Tavily'ye bağlanılamadı");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.detail?.error || json?.detail || json?.error || `HTTP ${res.status}`;
    const e = new Error(
      res.status === 401 ? "Tavily anahtarı geçersiz." :
      res.status === 432 || res.status === 433 ? "Tavily'nin bu ayki ücretsiz arama hakkı bitti." :
      res.status === 429 ? "Tavily: çok sık arama; biraz sonra tekrar dene." :
      `Tavily hatası: ${typeof msg === "string" ? msg : JSON.stringify(msg)}`,
    );
    e.status = res.status;
    throw e;
  }
  return (json.results ?? []).filter((r) => r.url);
}

/**
 * webSearch(text, place) → { text: Gemini'ye verilecek alıntılar, sources: [site], count }
 */
export async function webSearch(text, place, onStep = () => {}) {
  const words = wordsOf(text);
  // Bu marka daha önce bulunduysa: arama yapmadan kayıtlı besin sayfasına bak (hızlı, Tavily hakkı harcanmaz)
  const known = await knownPageFor(text, place);
  if (known) {
    onStep(`${host(known)} (kayıtlı besin sayfası) okunuyor…`);
    const r = await tryPage(known, words).catch(() => null);
    if (r) return { text: `[resmi site, sayfanın tamamından] ${host(known)} — ${known}\n${r.part}`, sources: [host(known)], count: 1, official: host(known) };
  }
  const query = `${text}${place && !/dışarı/i.test(place) ? ` ${place}` : ""} kalori besin değerleri`.slice(0, 380);
  const results = await tavily({ query, search_depth: "advanced", chunks_per_source: 3, max_results: 6, include_raw_content: "text" });
  const blocks = results.map((r, i) => {
    const body = [r.content, excerpt(r.raw_content, words, 1500, host(r.url))].filter(Boolean).join("\n").slice(0, 2000);
    return `[${i + 1}] ${host(r.url)} — ${r.title ?? ""}\n${body}`;
  });
  // Markanın kendi sitesi: Tavily'nin getirdiği metinde ürünün kalorisi zaten varsa yeter; yoksa sayfayı tam oku
  // (tablosu JavaScript ile çizilen siteler, ya da besin değerleri ayrı sayfada olanlar)
  let official = null;
  // Yalnızca yazıda geçen markanın kendi sitesi "resmi" sayılır (başka zincirin ya da alakasız sitenin değeri değil)
  const site = results.find((r) => !AGGREGATOR.test(host(r.url)) && brandSite(host(r.url), text, place));
  if (site) {
    const quick = excerpt(site.raw_content, words, 3000, host(site.url));
    if (productKcal(quick, words, host(site.url))) {
      official = host(site.url);
    } else {
      try {
        onStep(`${host(site.url)} okunuyor… (genelde 10–30 sn)`);
        const hit = await readOfficial(site.url, words);
        if (hit) {
          blocks.unshift(`[resmi site, sayfanın tamamından] ${host(hit.url)} — ${hit.url}\n${hit.part}`);
          official = host(hit.url);
        }
        console.info("Resmi sayfa:", site.url, hit ? `kalori bulundu (${hit.url})` : "kalori yok");
      } catch (err) {
        console.warn("Sayfa okunamadı:", site.url, err.message);
      }
    }
  }
  return {
    text: blocks.join("\n\n").slice(0, official ? 9000 : 8000),
    sources: [...new Set([official, ...results.map((r) => host(r.url))].filter(Boolean))],
    count: results.length,
    official,
  };
}
