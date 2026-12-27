// Ambalajlı ürün araması: önce kalori yazan sitelere bakılır, yapay zekâ en son çare.
//  1) Open Food Facts: ücretsiz, anahtarsız ürün veritabanı (~0,3 sn)
//  2) Market ve kalori siteleri: tek Tavily aramasıyla hepsi birden (SITES). Sayfadaki besin tablosu burada okunur,
//     Gemini kullanılmaz.
// Etiketler sitelerde bazen yanlış girilmiş oluyor (kcal/kJ yer değiştirmiş, paket başı değer 100 g diye yazılmış);
// bu yüzden her değer makrolarla ve öteki sitelerle karşılaştırılır, tutmayan gösterilmez.
import { fold, wordsOf, tokens, same, host, tavily, readPage } from "./websearch.js";

/** Bakılan siteler (kendini otomatik okumaya kapatanlar yok: Diyetkolik, Getir, CarrefourSA…) */
export const SITES = [
  "migros.com.tr", "macrocenter.com.tr", "a101.com.tr", "sokmarket.com.tr", "ayazmamarket.com", "mopas.com.tr",
  "cimri.com", "akakce.com", "fatsecret.com.tr", "eatbetter.app", "openfoodfacts.org",
  "sutas.com.tr", "pinar.com.tr", "etietieti.com", "ulker.com.tr", "torku.com.tr",
];
/** Tablo aramada gelmediyse sayfası ayrıca okunabilenler (düz sayfa, 4–7 sn) */
const READABLE = /(^|\.)(migros\.com\.tr|macrocenter\.com\.tr|ayazmamarket\.com|mopas\.com\.tr)$/;

const r1 = (n) => Math.round(n * 10) / 10;
const NUM = "(\\d+(?:[.,]\\d+)*)";
const toNum = (s) => {
  if (s == null) return null;
  let t = String(s);
  if (t.includes(".") && t.includes(",")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

// ---------- besin tablosu ----------

/** 100 g değerleri kendi içinde tutarlı mı? (4×protein + 4×karbonhidrat + 9×yağ ≈ kcal) */
export function saneNutrition(n) {
  if (!n || !(n.kcal >= 0 && n.kcal <= 920)) return false;
  const macros = [n.p, n.c, n.f];
  if (macros.some((x) => x != null && (x < 0 || x > 100))) return false;
  if (macros.some((x) => x == null)) return true; // eksik makroyla sınanamaz
  if (n.p + n.c + n.f > 103) return false;
  const calc = 4 * n.p + 4 * n.c + 9 * n.f;
  return Math.abs(calc - n.kcal) <= Math.max(30, 0.3 * n.kcal); // lif, tatlandırıcı ve alkol için pay
}

/** Sayfa metninden besin değerleri: { kcal, p, c, f, per100: metinde "100 g / ml" yazıyor mu } ya da null */
export function parseNutrition(raw, url = "") {
  const t = fold(raw)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, " $1 ")
    .replace(/[|*#:·\s]+/g, " ")
    .replace(/(doymus|trans|doymamis) yag/g, "$1");
  let kcal = null, at = -1, kj = null;
  const take = (re, g) => {
    const m = kcal == null && re.exec(t);
    if (!m) return;
    kcal = toNum(m[g]);
    at = m.index;
    if (g === 2) kj = toNum(m[1]);
  };
  take(new RegExp(`(?:enerji|energy)[^0-9]{0,8}kj ?/ ?kcal ?\\)? ?${NUM} ?(?:kj)? ?/ ?${NUM}`), 2);
  take(new RegExp(`(?:enerji|energy|kalori)[^0-9/]{0,6}kcal ?\\)? ?${NUM}`), 1);
  take(new RegExp(`${NUM} ?(?:kcal|kilokalori)\\b`), 1);
  take(new RegExp(`\\b(?:kalori|kal) ${NUM}`), 1);
  if (kcal == null) return null;
  const win = t.slice(Math.max(0, at - 350), at + 600);
  kj ??= toNum((new RegExp(`kj ?\\)? ?${NUM}`).exec(win) ?? new RegExp(`${NUM} ?kj\\b`).exec(win))?.[1]);
  if (kj && kcal / kj > 3.8 && kcal / kj < 4.6) kcal = kj; // kcal ile kJ yer değiştirmiş
  const macro = (names) => toNum(new RegExp(`\\b(?:${names})(?: ?\\((?:g|gr)\\))? ${NUM}`).exec(win)?.[1]);
  const v = (x) => (x == null ? null : r1(x));
  return {
    kcal: Math.round(kcal), p: v(macro("proteinler|protein|prot")), c: v(macro("karbonhidratlar|karbonhidrat|karb")),
    f: v(macro("yaglar|yag")), per100: /\b100 ?(?:g|gr|gram|ml)\b/.test(win) || /\/100(?:g|ml)\b/.test(url),
  };
}

/** Addan paket boyu: "3 x 35 g" → { servingG: 35, packageG: 105 }, "200 ml" → { packageG: 200 } */
export function packageOf(name) {
  const s = fold(name).replace(/\s+/g, " ");
  const g = (n, u) => Math.round(toNum(n) * (/^(kg|l|lt|litre)$/.test(u) ? 1000 : u === "cl" ? 10 : 1));
  const U = "(kg|gram|gr|g|ml|cl|litre|lt|l)\\b";
  const multi = new RegExp(`(\\d+) ?(?:x|×|\\*) ?${NUM} ?${U}`).exec(s);
  if (multi) return { servingG: g(multi[2], multi[3]), packageG: g(multi[2], multi[3]) * Number(multi[1]) };
  const one = new RegExp(`${NUM} ?${U}`).exec(s);
  const packageG = one ? g(one[1], one[2]) : 0;
  return packageG > 0 && packageG <= 10000 ? { packageG } : {};
}

// ---------- ad ----------

const FILLER = new Set(["paket", "paketi", "poset", "kutu", "sise", "gram", "yedim", "ictim", "bardak", "bardagi", "dilim", "kase", "tabak", "kasik", "kasigi", "avuc", "fincan", "kepce"]);
/** Aranan adın anlamlı sözcükleri (sayılar ve "yedim, tane, paket…" hariç) */
export const productWords = (q) => wordsOf(q).filter((w) => !/^\d+(?:g|gr|ml|l|kg)?$/.test(w) && !FILLER.has(w));
/** Aramaya gidecek temiz yazı: "2 tane Albeni yedim" → "Albeni" */
export function cleanQuery(q) {
  const keep = new Set(productWords(q));
  const out = String(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w && wordsOf(w).some((x) => keep.has(x)));
  return out.join(" ").trim();
}

/** Yazı birden çok yiyecek mi anlatıyor? ("tost ve ayran", "köfte, pilav") */
export const splitItems = (q) => String(q).split(/[,;+\n]|\s(?:ve|ile)\s/i).map((s) => s.trim()).filter((s) => productWords(s).length);

function nameScore(words, name) {
  const t = tokens(name);
  return words.length ? words.filter((w) => t.some((x) => same(x, w))).length / words.length : 0;
}

const slugOf = (url) => {
  try {
    const parts = decodeURIComponent(new URL(url).pathname).split("/").filter((s) => /[a-z]/i.test(s) && s.length > 6);
    const last = parts.sort((a, b) => b.length - a.length)[0] ?? "";
    return last.replace(/[-_]p-[0-9a-f]+$|_p-\d+$/i, "").replace(/[-_+]+/g, " ").replace(/^en ucuz /, "").replace(/ fiyat(i|lari),?\d*.*$/, "").trim();
  } catch {
    return "";
  }
};

/** Sonucun ürün adı: başlık işe yaramıyorsa (Migros'ta "Anasayfa") sayfadaki aynı adlı satır, o da yoksa adres */
export function productName(title, url, raw = "") {
  const strip = (s) => String(s ?? "").replace(/^Title:\s*/, "").split(/\s[|–›]\s|\s-\s(?=Migros|Macro|A101|ŞOK)/)[0]
    .replace(/\s*(Kalorisi ve Besin|Kalori ve Besin|Kaç Kalori|Besin Değer|Fiyat(ı|ları)\b).*$/i, "").replace(/^[-\s]+/, "").replace(/\s+/g, " ").trim();
  const t = strip(title);
  if (t.length >= 4 && !/anasayfa|ana sayfa|sanal market|^migros$/i.test(t)) return t;
  const slug = slugOf(url);
  const want = tokens(slug).join("");
  const line = want && String(raw).split(/\n+/).map(strip).find((l) => l.length < 120 && tokens(l).join("") === want);
  return line || slug.replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase("tr"));
}

// ---------- kaynaklar ----------

const OFF = "https://search.openfoodfacts.org/search?";
const brandOf = (b) => String([b].flat()[0] ?? "").replace(/^[a-z]{2}:/, "").split(",")[0].trim();

/** Open Food Facts'te adla arama → ürün listesi */
export async function searchOFF(q) {
  const res = await fetch(OFF + new URLSearchParams({
    q, page_size: "20", langs: "tr", fields: "code,product_name,product_name_tr,brands,quantity,product_quantity,serving_quantity,nutriments",
  }), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  const { hits = [] } = await res.json();
  return hits.map((h) => {
    const n = h.nutriments ?? {};
    const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : r1(Number(v)));
    const base = h.product_name_tr || h.product_name || "";
    const brand = brandOf(h.brands);
    const flat = (t) => fold(t).replace(/[^a-z0-9]/g, "");
    const name = brand && !flat(base).includes(flat(brand)) ? `${brand} ${base}` : base;
    const pack = packageOf(h.quantity || base);
    return {
      name: name.trim(), site: "Open Food Facts", kcal: num(n["energy-kcal_100g"]), p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g),
      per100: true, packageG: num(h.product_quantity) || pack.packageG || null, servingG: num(h.serving_quantity) || pack.servingG || null, trust: 1,
    };
  }).filter((x) => x.name && x.kcal != null);
}

const LISTING = /\/(search|arama|kategori|category|markalar?)\b|[?&]q=|-c-[0-9a-f]+\/?$/i;

function fromPage(r, raw) {
  const n = parseNutrition(raw, r.url);
  const name = productName(r.title, r.url, raw);
  return { name, site: host(r.url), url: r.url, trust: 2, ...packageOf(name), ...(n ?? { kcal: null }) };
}

/** Kalori yazan sitelerde arama (Tavily, 1 kredi). Tablosu gelmeyen en yakın iki ürünün sayfası ayrıca okunur. */
export async function searchSites(q, words) {
  const results = (await tavily({
    query: `${q} besin değerleri enerji kcal 100 g`, search_depth: "basic", max_results: 12, include_domains: SITES, include_raw_content: "text",
  }, 9000)).filter((r) => !LISTING.test(r.url));
  const list = results.map((r) => {
    const full = fromPage(r, r.raw_content || r.content || "");
    return full.kcal == null && r.raw_content && r.content ? { ...full, ...(parseNutrition(r.content, r.url) ?? {}) } : full;
  });
  const isStrong = (x) => nameScore(words, x.name) === 1;
  if (!list.some((x) => x.kcal != null && x.per100 && isStrong(x))) {
    const todo = list.map((x, i) => ({ x, i })).filter(({ x }) => x.kcal == null && isStrong(x) && READABLE.test(x.site)).slice(0, 2);
    await Promise.all(todo.map(async ({ x, i }) => {
      const page = await readPage(x.url, { timeout: 9000 }).catch(() => "");
      if (page) list[i] = fromPage({ url: x.url, title: "" }, page);
    }));
  }
  return list.filter((x) => x.kcal != null);
}

// ---------- birleştirme ----------

const near = (a, b, tol = 0.1) => Math.abs(a - b) <= Math.max(3, tol * Math.max(a, b));

/** Ham sonuçları ele, doğrula, sırala → [{ name, site, per100:{kcal,p,c,f}, servingG, packageG, strong }] */
export function rankProducts(list, q) {
  const words = productWords(q);
  const size = packageOf(q).packageG;
  const scored = list.map((x) => ({ ...x, score: nameScore(words, x.name) })).filter((x) => x.score >= 0.6 && x.kcal > 0);
  const refs = scored.filter((x) => x.per100 && x.score === 1 && saneNutrition(x)).map((x) => x.kcal).sort((a, b) => a - b);
  const median = refs.length ? refs[Math.floor((refs.length - 1) / 2)] : null;
  const checked = [];
  for (const x of scored) {
    const k = x.packageG && x.packageG !== 100 ? 100 / x.packageG : null;
    // Paket başı değer: 100 g'a çevrilince ötekilerle uyuşuyor, olduğu gibi uyuşmuyorsa çevir
    const perPack = k && refs.some((r) => near(x.kcal * k, r)) && !refs.some((r) => r !== x.kcal && near(x.kcal, r));
    if (perPack && (!x.per100 || (refs.length >= 2 && !near(x.kcal, median, 0.35)))) {
      const m = (v) => (v == null ? null : r1(v * k));
      checked.push({ ...x, kcal: Math.round(x.kcal * k), p: m(x.p), c: m(x.c), f: m(x.f) });
    } else if (x.per100 || refs.some((r) => near(x.kcal, r))) checked.push(x); // dayanağı belirsiz ve doğrulanmayan değer atılır
  }
  const phrase = fold(q).replace(/\d+\S*/g, " ").replace(/\s+/g, " ").trim(); // "yarım yağlı" gibi elenen sözcükler de sayılsın
  const extra = (x) => tokens(x.name).filter((t) => !/^\d/.test(t) && !words.some((w) => same(t, w))).length;
  const rank = (x) => x.score * 100 + (size && x.packageG === size ? 20 : 0) + (x.p != null && x.c != null && x.f != null ? 10 : 0) + x.trust * 2 + (fold(x.name).includes(phrase) ? 5 : 0) - Math.min(extra(x), 8);
  const out = [];
  for (const x of checked.filter(saneNutrition).sort((a, b) => rank(b) - rank(a))) {
    const key = tokens(x.name).sort().join(" ");
    if (out.some((y) => y.key === key && near(y.per100.kcal, x.kcal, 0.03))) continue; // aynı ürün, aynı değer
    const serving = x.servingG === 100 && x.packageG !== 100 ? null : x.servingG; // "100 g" porsiyon değil, tablonun ölçüsü
    const servingG = serving || (x.packageG && x.packageG <= 100 ? x.packageG : null);
    out.push({
      key, name: x.name, site: x.site, strong: x.score === 1, trust: x.trust, servingG, packageG: x.packageG ?? null,
      per100: { kcal: Math.round(x.kcal), p: x.p ?? 0, c: x.c ?? 0, f: x.f ?? 0 }, noMacros: x.p == null || x.c == null || x.f == null,
    });
  }
  return out.slice(0, 12);
}

const memo = new Map(); // aynı oturumda aynı ürün ikinci kez aranmasın

/**
 * findProducts(yazı, { onPartial, sites }) → { items, problem }
 * onPartial: siteler gecikirse (2,5 sn) Open Food Facts sonuçları önceden verilir.
 * problem: site araması yapılamadıysa nedeni (anahtar yok, hak bitti…)
 */
export async function findProducts(text, { onPartial, sites = true } = {}) {
  const words = productWords(text);
  const q = cleanQuery(text);
  if (!words.length || !q) return { items: [], problem: null };
  const id = `${fold(text)}|${sites}`;
  if (memo.has(id)) return memo.get(id);
  let problem = null;
  const off = searchOFF(q).catch((err) => (console.warn("Open Food Facts:", err.message), []));
  const web = sites ? searchSites(q, words).catch((err) => {
    console.warn("Site araması:", err.message);
    problem = err.noKey ? "anahtaryok" : err.message;
    return [];
  }) : Promise.resolve([]);
  const timer = onPartial && setTimeout(async () => onPartial(rankProducts(await off, text)), 2500);
  const all = (await Promise.all([off, web])).flat();
  clearTimeout(timer);
  const res = { items: rankProducts(all, text), problem };
  if (res.items.length && !problem) memo.set(id, res);
  return res;
}

/** Bulunan ürünleri Gemini'ye verilecek kısa metne çevir */
export const productsText = (items) => items.map((x) =>
  `- ${x.name} (${x.site}): 100 g/ml = ${x.per100.kcal} kcal${x.noMacros ? "" : `, protein ${x.per100.p}, karbonhidrat ${x.per100.c}, yağ ${x.per100.f} g`}${x.packageG ? `; paket ${x.packageG} g/ml` : ""}`).join("\n");
