// Gemini (Google) ile yazı + fotoğraftan kalori tahmini. Anahtar yalnızca bu telefonda (Ayarlar) saklanır.
// Model adı sabit yazılmaz: anahtarla erişilebilen modeller listelenir, en yeni sürümden başlanır;
// ücretsiz anahtarın kullanamadığı model atlanır, çalışan ilk model saklanır.
import * as db from "./db.js";
import { webSearch } from "./websearch.js";
import { findProducts, productsText, productWords, splitItems } from "./products.js";
import { searchAll } from "./search.js";

const API = "https://generativelanguage.googleapis.com/v1beta";
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

export const getKey = () => db.getSetting("geminiKey", "");
export const setKey = (k) => db.setSetting("geminiKey", String(k || "").trim());

async function call(path, key, body, ms = 60000) {
  let res;
  try {
    res = await fetch(`${API}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "x-goog-api-key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(body ? ms : 10000), // takılıp kalmasın
    });
  } catch (e) {
    const err = new Error(e.name === "TimeoutError" ? "Gemini zamanında cevap vermedi; biraz sonra tekrar dene." : "Gemini'ye bağlanılamadı; internetini kontrol et.");
    err.status = 0;
    err.detail = e.message;
    throw err;
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    const err = new Error(res.status === 400 && /api key/i.test(msg) ? "Gemini anahtarı geçersiz." : res.status === 429 ? "Gemini'nin ücretsiz hakkı doldu; biraz sonra tekrar dene." : res.status === 503 ? "Gemini şu an çok yoğun; birkaç dakika sonra tekrar dene." : `Gemini hatası: ${msg}`);
    err.status = res.status;
    err.detail = msg;
    throw err;
  }
  return json;
}

function versionOf(name) {
  const m = name.match(/gemini-(\d+)(?:\.(\d+))?/);
  return m ? Number(m[1]) + Number(m[2] ?? 0) / 10 : 0;
}

const SKIP = /(image|tts|audio|live|embedding|robotics|computer|gemma|native|veo|imagen|learnlm|aqa|exp)/;

/** Anahtarın erişebildiği metin+görsel modelleri, tercih sırasıyla */
async function candidates(key) {
  const { models = [] } = await call("models?pageSize=200", key);
  const list = models
    .map((m) => ({ name: m.name.replace(/^models\//, ""), methods: m.supportedGenerationMethods ?? [] }))
    .filter((m) => m.methods.includes("generateContent") && /^gemini-/.test(m.name) && !SKIP.test(m.name))
    .map((m) => m.name);
  const lite = (n) => (/lite/.test(n) ? 1 : 0);
  const prev = (n) => (/preview/.test(n) ? 1 : 0);
  const latest = (n) => (/latest/.test(n) ? 1 : 0);
  list.sort((a, b) => versionOf(b) - versionOf(a) || prev(a) - prev(b) || lite(a) - lite(b) || latest(a) - latest(b) || a.length - b.length);
  return [...new Set([...list, ...FALLBACK_MODELS])];
}

/** Saklanan model; yoksa listenin ilki */
export async function pickModel(key, { refresh = false } = {}) {
  const cached = await db.getSetting("geminiModel", null);
  if (cached && !refresh) return cached;
  try {
    const chosen = (await candidates(key))[0];
    await db.setSetting("geminiModel", chosen);
    return chosen;
  } catch (err) {
    if (err.status === 400 || err.status === 403) throw err;
    return FALLBACK_MODELS[0];
  }
}

/**
 * Yardımcı modeller (ağır model Hydrogen ücretsiz katmanda 1–2 dk sürebiliyor):
 *  lite: Flash-Lite — resmi değer bulunduğunda (iş yalnızca tablodan okumak), düşük düşünme
 *  mid:  Flash (lite olmayan) — tahmin gerektiğinde "Hızlı" modda, orta düşünme
 */
const TIERS = {
  lite: (list) => list.find((m) => /flash-lite/.test(m) && !/preview/.test(m)) || list.find((m) => /flash-lite/.test(m)) ||
    list.find((m) => /flash/.test(m) && !/preview/.test(m)),
  mid: (list) => list.find((m) => /flash/.test(m) && !/lite|preview/.test(m)) || list.find((m) => /flash/.test(m) && !/lite/.test(m)),
};
const tierKey = (tier) => (tier === "lite" ? "geminiFastModel" : "geminiMidModel");

async function pickTierModel(key, tier) {
  if ((Number(await db.getSetting(`${tierKey(tier)}Off`, 0)) || 0) > Date.now()) return null;
  const cached = await db.getSetting(tierKey(tier), null);
  if (cached) return cached;
  const m = TIERS[tier](await candidates(key).catch(() => [])) || null;
  if (m) await db.setSetting(tierKey(tier), m);
  return m;
}

/** Model bu anahtarla hiç kullanılamıyor (yok / izin yok / ücretsiz hakkı 0) */
const unusable = (err) => err.status === 404 || err.status === 403 || (err.status === 429 && /limit: ?0\b/i.test(err.detail ?? ""));
const badKey = (err) => err.status === 401 || (err.status === 400 && /api key/i.test(err.detail ?? ""));

const SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING", description: "Yiyeceğin Türkçe adı" },
          portion: { type: "STRING", description: "Porsiyon açıklaması, ör. '1 dürüm', '200 ml'" },
          grams: { type: "NUMBER" },
          kcal: { type: "NUMBER" },
          protein: { type: "NUMBER" },
          carb: { type: "NUMBER" },
          fat: { type: "NUMBER" },
          source: { type: "STRING", description: "Değerin kaynağı: resmi site/tablo adı ya da 'tahmin'" },
        },
        required: ["name", "portion", "kcal", "protein", "carb", "fat"],
      },
    },
    note: { type: "STRING", description: "Kullanıcıya gösterilecek tek cümlelik Türkçe not (varsayımlar). Düşünce, iç ses, İngilizce yazma." },
  },
  required: ["items"],
};

const PROMPT = `Sen bir beslenme uzmanısın. Kullanıcı Türkiye'de yaşıyor ve kilo veriyor; yediğini kaydetmek istiyor.
Yazısına ve (varsa) fotoğrafa bakarak yediği HER yiyecek ve içeceği ayrı kalem olarak ver: Türkçe ad, porsiyon,
gram (tahmini), kalori ve protein/karbonhidrat/yağ (gram), kaynak.
- Aşağıda "İnternet araması sonuçları" verildiyse: bir kalemin resmi/güvenilir değeri orada geçiyorsa (markanın
  Türkiye sitesi, resmi besin tablosu) değerleri oradaki gibi aktar, yuvarlama dışında değiştirme; porsiyonu da oradan al.
  "source" alanına sitenin adını yaz (ör. "burgerking.com.tr"). Farklı siteler çelişiyorsa markanın kendi sitesini seç.
- Resmi değer bulamazsan Türkiye'deki tipik işletme porsiyonuna göre tahmin et ve "source" alanına "tahmin" yaz.
- Yazıda geçen hiçbir kalemi atlama: sıfır kalorili içecekler de ayrı kalem olur (ör. Zero kola 330 ml ≈ 1 kcal).
- Yazıda miktar varsa ("yarım", "2 tane", "büyük boy") ona uy; menü yazılmışsa menüdeki her parçayı ayrı yaz.
- Fotoğraf varsa porsiyon büyüklüğünü fotoğraftan tahmin et. Gerçekçi ol; düşük ya da yüksek göstermeye çalışma.
- "note" alanı kullanıcıya gösterilir: en fazla bir kısa Türkçe cümle; düşüncelerini oraya yazma.`;

/** Dosyayı (fotoğraf) küçültüp base64 JPEG'e çevir (istek boyutu ve kota için) */
export async function imageToBase64(file, maxSide = 1024) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.82));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Cevabın metni (modelin "düşünce" parçaları hariç) */
const textOf = (cand) => cand?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";

/** Modelin metne sızdırdığı iç sesi / biçim artığını kes ("... ``` Wait - DO NOT ...") */
function clean(v) {
  let s = String(v ?? "").split(/```|\n|\s(?:Wait|Note|Actually|Hmm|Let me|DO NOT)\b/)[0];
  s = s.replace(/\s*\.{3}\s*$/, "").replace(/\s{2,}/g, " ").trim();
  return s.length > 120 ? s.slice(0, 120) : s;
}

/** Düşünme ayarı: "high" dikkatli tahmin, "medium" hızlı tahmin, "low" yalnızca hazır tablodan okumak */
const BUDGET = { low: 1024, medium: 8192, high: 24576 };
const thinkingFor = (model, level) => (/^gemini-2\.5/.test(model) ? { thinkingBudget: BUDGET[level] } : { thinkingLevel: level });

/** Tek model, süre sınırıyla; düşünme ayarını tanımıyorsa (400) ayarsız */
async function callModel(key, body, model, level, ms) {
  const path = `models/${model}:generateContent`;
  try {
    return await call(path, key, { ...body, generationConfig: { ...body.generationConfig, thinkingConfig: thinkingFor(model, level) } }, ms);
  } catch (err) {
    if (err.status === 400 && /thinking/i.test(err.detail ?? "")) return call(path, key, body, ms);
    throw err;
  }
}

/** Denenecek modeller [katman, düşünme, süre]. Yoğunluk, kota ya da gecikmede beklemeden sıradaki modele geçilir. */
const PLANS = {
  tablo: [["lite", "low", 20000], ["mid", "low", 20000]],
  hizli: [["mid", "medium", 25000], ["lite", "low", 20000]],
  dikkatli: [["main", "high", 120000], ["mid", "medium", 25000], ["lite", "low", 20000]],
};

/** Plandaki modelleri sırayla dene; hiçbiri olmazsa anahtarın öteki modellerinden en çok 3'ünü. Döner { json, model } */
async function runPlan(key, body, plan, onStep) {
  const tried = new Set();
  let last = null;
  const attempt = async (model, level, ms) => {
    tried.add(model);
    try {
      return { json: await callModel(key, body, model, level, ms), model };
    } catch (err) {
      if (badKey(err)) throw err;
      console.warn("Gemini modeli olmadı:", model, err.status, err.detail);
      last = err;
      return null;
    }
  };
  for (const [tier, level, ms] of PLANS[plan]) {
    const model = tier === "main" ? await pickModel(key) : await pickTierModel(key, tier);
    if (!model || tried.has(model)) continue;
    if (last) onStep("Gemini yoğun, başka model deneniyor…");
    const r = await attempt(model, level, ms);
    if (r) return r;
    if (tier === "main") {
      if (unusable(last)) await db.setSetting("geminiModel", null);
    } else if (unusable(last) || last.status === 429) {
      // Model yoksa 1 gün, hakkı dolduysa 1 saat deneme
      await db.setSetting(tierKey(tier), null);
      await db.setSetting(`${tierKey(tier)}Off`, Date.now() + (unusable(last) ? 24 : 1) * 60 * 60 * 1000);
    }
  }
  if (!last || unusable(last) || last.status === 429) {
    onStep("Başka model deneniyor…");
    for (const m of (await candidates(key).catch(() => FALLBACK_MODELS)).filter((x) => !tried.has(x)).slice(0, 3)) {
      const r = await attempt(m, "low", 20000);
      if (r) {
        await db.setSetting("geminiModel", m);
        return r;
      }
    }
  }
  throw last ?? new Error("Gemini'de kullanılabilir model bulunamadı.");
}

/**
 * estimateFood({ text, place, imageFile }) →
 *   { items: [{name, portion, grams, kcal, protein, carb, fat, source}], note, model, searched, search, sources, searchLog }
 */
/** Ev yemeği mi? "Nereden" alanı "ev / evde / annemin…" ya da yazıda "ev yemeği / evde yaptım" geçiyorsa. */
export const isHomeMeal = (text, place) =>
  /^\s*(ev|evde|evden|evim|evimiz|ev yeme[ğg]i|anne|annem|annemin|annemde)\b/i.test(place ?? "") ||
  /\bev yeme[ğg]|\bevde (yap|pişir|yedi)/i.test(text ?? "");

const HOME_NOTE = `
Bu bir EV YEMEĞİ: marka ya da işletme değeri arama. Türk ev usulü tarife ve ev porsiyonuna göre tahmin et
(ör. 1 kepçe sulu yemek ≈ 200–250 g, 1 yemek kaşığı pilav ≈ 20–25 g, 1 dilim ekmek ≈ 25–30 g). Yağ belirtilmemişse
ev usulü orta yağ say. "source" alanına "tahmin (ev yemeği)" yaz.`;

/** Markasız, genel bir yiyecek mi? (uygulamanın kendi yemek listelerinde aynı sözcüklerle var) */
export const isGenericFood = async (q) => (await searchAll(productWords(q).join(" "), { myFoods: [], limit: 1 })).length > 0;

/** Yazıdaki her kalem için sitelerdeki en yakın ürünler; hepsi bulunduysa complete */
async function productFacts(text) {
  const items = [];
  for (const q of splitItems(text).slice(0, 5)) if (!(await isGenericFood(q))) items.push(q); // "ayran", "mercimek çorbası" paketli ürün sayılmaz
  if (!items.length) return null;
  // Site araması (Tavily hakkı) yalnızca tek kalemde; çok kalemde ücretsiz Open Food Facts, kalanına genel arama
  const lists = await Promise.all(items.map((q) => findProducts(q, { sites: items.length === 1 }).then((r) => r.items.filter((x) => x.strong).slice(0, 3))));
  const all = lists.flat();
  if (!all.length) return null;
  return { text: productsText(all), sources: [...new Set(all.map((x) => x.site))], complete: lists.every((l) => l.length) };
}

export async function estimateFood({ text, place, imageFile, skipProducts = false, onStep = () => {} }) {
  const key = await getKey();
  if (!key) throw new Error("Önce Ayarlar'dan Gemini anahtarını gir.");
  const home = isHomeMeal(text, place);
  const parts = [{ text: `${PROMPT}${home ? HOME_NOTE : ""}\n\nKullanıcının yazdığı: ${text || "(yazı yok, yalnızca fotoğraf)"}${place ? `\nNereden: ${place}` : ""}` }];
  if (imageFile) parts.push({ inline_data: { mime_type: "image/jpeg", data: await imageToBase64(imageFile) } });
  // 1) İnternet araması (Tavily, ücretsiz): bulunan sayfa alıntıları istemle birlikte Gemini'ye verilir
  let sources = [], search = home ? "ev" : "yok", searchLog = [], official = null; // search: ok | sonucyok | anahtaryok | ev | hata: …
  // 0) Ambalajlı ürünler: kalori yazan sitelerden (her kalem bulunduysa genel aramaya gerek yok)
  let found = null;
  if (text && !home && !place && !skipProducts) {
    onStep("Kalori yazan sitelere bakılıyor…");
    found = await productFacts(text).catch(() => null);
    if (found) parts[0].text += `\n\nKalori sitelerindeki etiket değerleri (100 g/ml için; yenen miktara göre hesapla, "source" alanına sitenin adını yaz):\n${found.text}`;
    if (found?.complete) {
      search = "ok";
      sources = found.sources;
      official = found.sources[0];
    }
  }
  if (text && !home && !official) {
    try {
      onStep("İnternette aranıyor…");
      const r = await webSearch(text, place, onStep);
      sources = [...new Set([...(found?.sources ?? []), ...r.sources])].slice(0, 4);
      official = r.official;
      if (r.count && r.text) {
        search = "ok";
        parts[0].text += `\n\nİnternet araması sonuçları (sayfalardan alıntılar; resmi değer bulunan kalemlerde bunları AYNEN kullan, bulunmayanlarda tahmin et ve "source" alanına "tahmin" yaz):\n${r.text}`;
      } else search = "sonucyok";
      console.info("İnternet araması:", { sources: r.sources, chars: r.text.length });
    } catch (err) {
      if (err.noKey) search = "anahtaryok";
      else {
        console.warn("İnternet araması hatası:", err.status, err.message);
        search = `hata: ${err.message}`;
        searchLog = [`${err.status ?? "?"} ${err.message}`];
      }
    }
  }

  // 2) Kalıplı (şemalı) istek: kalemleri JSON olarak çıkar
  onStep(official ? "Değerler bulundu, hesaplanıyor…" : "Yapay zekâ tahmin ediyor…");
  const req = {
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.2 },
  };
  const careful = (await db.getSetting("aiMode", "hizli")) === "dikkatli";
  const { json, model } = await runPlan(key, req, official ? "tablo" : careful ? "dikkatli" : "hizli", onStep);
  const textOut = textOf(json?.candidates?.[0]);
  let data;
  try {
    data = JSON.parse(textOut);
  } catch {
    try {
      data = JSON.parse(textOut.slice(textOut.indexOf("{"), textOut.lastIndexOf("}") + 1));
    } catch {
      throw new Error("Gemini anlaşılır bir cevap vermedi; tekrar dene.");
    }
  }
  const items = (data.items ?? [])
    .filter((it) => it?.name)
    .map((it) => ({
      name: clean(it.name),
      portion: clean(it.portion),
      grams: Number(it.grams) || null,
      kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
      protein: Math.max(0, Math.round((Number(it.protein) || 0) * 10) / 10),
      carb: Math.max(0, Math.round((Number(it.carb) || 0) * 10) / 10),
      fat: Math.max(0, Math.round((Number(it.fat) || 0) * 10) / 10),
      source: clean(it.source),
    }));
  if (!items.length) throw new Error("Gemini yiyecek bulamadı; daha açık yaz.");
  const note = clean(data.note);
  const usedOfficial = items.some((it) => it.source && !/tahmin/i.test(it.source));
  if (search === "ok" && !usedOfficial) search = "bulunamadi";
  return { items, note, model, searched: search === "ok" || search === "bulunamadi", search, sources, searchLog };
}
