// Yemek veritabanını kurar ve site kalorilerini kontrol eder.
//   Girdi: data/raw/*.json (collect-history.mjs), data/kyk-gramaj.json, scripts/lib/nutrition.mjs,
//          data/overrides.json (elle düzeltmeler, en yüksek öncelik)
//   Çıktı: data/foods-db.json   (uygulama okur)
//          data/kalori-kontrol.md (kontrol raporu)
//
// Çalıştırma:  node scripts/build-food-db.mjs        (ağ kullanmaz)
//              node scripts/build-food-db.mjs --check (yalnızca eşleşmeyenleri listeler)

import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { splitDish, normalize } from "./lib/dish-parse.mjs";
import { compute, officialPortion, DIET_FACTOR } from "./lib/estimate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const P = (...p) => resolve(ROOT, ...p);
const readJson = async (f, fb) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return fb; } };

const OK_DIFF = 0.25;         // site ile fark bu kadarsa site değeri doğrulandı sayılır
const BAD_DIFF = 0.6;         // bundan büyük fark: düzeltildi

// ---------- ana akış ----------

const sau = await readJson(P("data", "raw", "sau-history.json"), { months: {}, dishes: {} });
const kyk = await readJson(P("data", "raw", "kyk-history.json"), { days: {} });
const kykKcal = await readJson(P("data", "raw", "kyk-site-kcal.json"), { dishes: {} });
const gramaj = await readJson(P("data", "kyk-gramaj.json"), {});
const overrides = await readJson(P("data", "overrides.json"), {});

const entries = [];

// SAÜ: kimlik (data-yemekid) başına
const sauKind = {}, sauSeen = {}, sauCount = {};
for (const [ym, m] of Object.entries(sau.months)) {
  for (const kind of ["normal", "diyet"]) {
    for (const ids of Object.values(m[kind] ?? {})) {
      for (const id of ids) {
        (sauKind[id] ??= new Set()).add(kind);
        (sauSeen[id] ??= new Set()).add(ym);
        sauCount[id] = (sauCount[id] ?? 0) + 1;
      }
    }
  }
}
for (const [id, d] of Object.entries(sau.dishes)) {
  const kinds = [...(sauKind[id] ?? [])];
  const dietOnly = kinds.length === 1 && kinds[0] === "diyet";
  entries.push({
    id: `sau-${id}`, source: "sau", saüId: Number(id), name: d.name,
    menu: kinds.sort().join("+"), diet: dietOnly,
    site: d.kcal ? { kcal: d.kcal, from: "SAÜ menü sitesi" } : null,
    seen: [...(sauSeen[id] ?? [])].sort(), count: sauCount[id] ?? 0,
  });
}

// KYK: normalize ad başına (kepce kategori + öğün)
const kykMap = new Map();
for (const [date, day] of Object.entries(kyk.days)) {
  for (const meal of ["kahvalti", "aksam"]) {
    for (const it of day[meal] ?? []) {
      const key = normalize(it.name);
      const e = kykMap.get(key) ?? { names: new Map(), cats: new Map(), meals: new Set(), seen: new Set(), count: 0, dishId: it.dishId, raw: new Set() };
      e.names.set(it.name, (e.names.get(it.name) ?? 0) + 1);
      if (it.cat) e.cats.set(it.cat, meal);
      e.meals.add(meal);
      e.seen.add(date.slice(0, 7));
      if (it.raw) e.raw.add(it.raw);
      e.count++;
      kykMap.set(key, e);
    }
  }
}
// Site kcal: kykyurtmenu / kykyemek adları (ör. "Ezogelin Çorba") -> kepce adı ("Ezogelin Çorbası")
const siteByCanon = new Map();
for (const [name, srcs] of Object.entries(kykKcal.dishes)) {
  const vals = [];
  for (const [src, kv] of Object.entries(srcs)) for (const k of Object.keys(kv)) vals.push({ kcal: Number(k), src });
  siteByCanon.set(splitDish(name).main[0], vals);
}
for (const [key, e] of kykMap) {
  const name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const [cat, catMeal] = [...e.cats.entries()][0] ?? [null, null];
  const siteVals = siteByCanon.get(splitDish(name).main[0]) ??
    [...e.raw].map((r) => siteByCanon.get(splitDish(r).main[0])).find(Boolean) ?? null;
  const site = siteVals?.length
    ? { kcal: Math.round(siteVals.reduce((s, v) => s + v.kcal, 0) / siteVals.length),
        values: siteVals.map((v) => v.kcal), from: [...new Set(siteVals.map((v) => v.src))].join(", ") }
    : null;
  entries.push({
    id: `kyk-${e.dishId ?? key}`, source: "kyk", name, cat, catMeal,
    meals: [...e.meals].sort(), site, seen: [...e.seen].sort(), count: e.count,
  });
}

// SAÜ porsiyon kalibrasyonu: SAÜ resmi gramaj yayımlamıyor; sitedeki değerleri diyetisyenleri kendi
// porsiyonlarıyla hesaplamış. Yemek türü başına site/hesap oranının ORTANCASI o türün SAÜ porsiyon
// katsayısı olur (ortanca tekil hatalardan etkilenmez; tekil hatalar yine yakalanır).
const CALIB_MIN_N = 4;
const sauCalib = {};
const calibInfo = {};
{
  const groups = {};
  for (const e of entries) {
    if (e.source !== "sau" || e.diet || !e.site) continue;
    if (e.site.kcal < 30 || e.site.kcal > 2000) continue;
    const r = compute(e.name, {});
    if (!r.kcal || r.missing.length || r.lines.length !== 1 || r.lines[0].key === "ortalama") continue; // yalnızca tek parça yemekler
    (groups[r.mainCat] ??= []).push(e.site.kcal / r.kcal);
  }
  for (const [cat, arr] of Object.entries(groups)) {
    arr.sort((a, b) => a - b);
    const med = arr[Math.floor(arr.length / 2)];
    if (arr.length >= CALIB_MIN_N && cat !== "sabit" && cat !== "karisik") {
      sauCalib[cat] = Math.min(1.6, Math.max(0.6, +med.toFixed(2)));
    }
    calibInfo[cat] = { n: arr.length, median: +med.toFixed(2), used: sauCalib[cat] ?? 1 };
  }
}

// Hesapla + karşılaştır
const unmatched = new Map();
for (const e of entries) {
  const portion = e.source === "kyk" ? officialPortion(gramaj, e.catMeal ?? e.meals?.[0], e.cat, e.name) : null;
  const r = compute(e.name, { diet: e.diet, portion, calib: e.source === "sau" ? sauCalib : null });
  if (e.source === "sau" && sauCalib[r.mainCat]) e.calib = sauCalib[r.mainCat];
  for (const m of r.missing) unmatched.set(m, (unmatched.get(m) ?? []).concat(e.name));
  e.claude = { kcal: r.kcal, protein: r.protein, carb: r.carb, fat: r.fat, grams: r.grams, type: r.mainCat };
  e.calc = r.lines.map((l) => `${l.key}${l.role === "yan" ? " (yan)" : ""} ${l.grams}g=${Math.round(l.kcal)}`);
  const mult = (e.diet ? DIET_FACTOR : 1) * (e.calib ?? 1);
  if (mult !== 1) e.calc.push(`×${+mult.toFixed(2)}${e.diet ? " (diyet" + (e.calib ? ", SAÜ porsiyon)" : ")") : " (SAÜ porsiyon)"}`);
  e.portionFrom = portion ? `KYK resmi gramaj: ${e.cat} ${portion} g` : null;
  if (r.missing.length) e.missing = r.missing;
}

if (process.argv.includes("--check")) {
  const list = [...unmatched.entries()].sort((a, b) => b[1].length - a[1].length);
  console.log(`Eşleşmeyen bileşen: ${list.length}`);
  for (const [comp, names] of list) console.log(`  ${comp}  <-  ${[...new Set(names)].slice(0, 3).join(" | ")}`);
  process.exit(0);
}

// Durum
for (const e of entries) {
  const ov = overrides[e.id] ?? overrides[normalize(e.name)];
  const mine = e.claude.kcal;
  let status, kcal, note;
  if (ov) {
    status = "elle"; kcal = ov.kcal; note = ov.note ?? "kullanıcı düzeltmesi";
  } else if (e.missing?.length && !mine) {
    status = "bilinmiyor"; kcal = e.site?.kcal ?? null;
  } else if (!e.site) {
    status = "hesaplandi"; kcal = mine;
  } else {
    const diff = (e.site.kcal - mine) / mine;
    e.diff = Math.round(diff * 100);
    const spread = e.site.values && Math.max(...e.site.values) / Math.min(...e.site.values) > 1 + OK_DIFF;
    if (Math.abs(diff) <= OK_DIFF && !spread) { status = "dogrulandi"; kcal = e.site.kcal; }
    else if (Math.abs(diff) > BAD_DIFF || e.site.kcal < 30 || e.site.kcal > 2000) {
      status = "duzeltildi"; kcal = mine;
      note = e.site.kcal > 2000 ? "sitede yazım hatası" : e.site.kcal < 30 ? "sitedeki değer imkânsız derecede düşük" : "site değeri standart porsiyonla uyuşmuyor";
    } else { status = "supheli"; kcal = mine; note = "site değeri %25'ten fazla farklı; hesaplanan kullanıldı"; }
  }
  // Makroları seçilen kaloriye ölçekle (oranlar korunur)
  const scale = kcal && mine ? kcal / mine : 1;
  e.kcal = kcal;
  e.protein = +(e.claude.protein * scale).toFixed(1);
  e.carb = +(e.claude.carb * scale).toFixed(1);
  e.fat = +(e.claude.fat * scale).toFixed(1);
  e.status = status;
  if (note) e.note = note;
}

// ---------- çıktı ----------

const db = {
  updated: new Date().toISOString(),
  about: "Yemekhane yemekleri: kalori + makro (porsiyon başına). status: dogrulandi = site değeri hesapla uyumlu; " +
    "supheli/duzeltildi = site değeri yerine hesaplanan kullanıldı; hesaplandi = sitede değer yok; elle = data/overrides.json.",
  portions: "KYK: GSB resmi gramaj listesi (data/kyk-gramaj.json). SAÜ: resmi gramaj yok; aynı porsiyonlar × sauCalib (SAÜ site değerlerinden yemek türü başına ortanca); yalnızca diyet menüsünde çıkanlar ×" + DIET_FACTOR + ".",
  sauCalib,
  foods: entries
    .sort((a, b) => a.source.localeCompare(b.source) || a.name.localeCompare(b.name, "tr"))
    .map((e) => ({
      id: e.id, source: e.source, name: e.name,
      ...(e.saüId ? { saüId: e.saüId } : {}),
      ...(e.cat ? { cat: e.cat } : {}),
      ...(e.menu ? { menu: e.menu } : {}), ...(e.meals ? { meals: e.meals } : {}),
      kcal: e.kcal, protein: e.protein, carb: e.carb, fat: e.fat, grams: e.claude.grams,
      status: e.status, ...(e.site ? { siteKcal: e.site.kcal } : {}), claudeKcal: e.claude.kcal,
      ...(e.note ? { note: e.note } : {}),
      calc: e.calc, seen: e.seen, count: e.count,
    })),
};
await writeFile(P("data", "foods-db.json"), JSON.stringify(db) + "\n", "utf8");

// Telefon için küçük sürüm (menüde "değiştir" araması): aynı ad tek kayıt, en sık görülen
const lite = new Map();
for (const f of db.foods) {
  if (!f.kcal) continue;
  const k = f.name.toLocaleLowerCase("tr-TR");
  const e = entries.find((x) => x.id === f.id);
  const rec = { n: f.name, s: f.source === "sau" ? "u" : "k", t: e?.claude.type ?? "karisik", k: f.kcal,
    p: f.protein, c: f.carb, f: f.fat, g: f.grams, x: f.count };
  const old = lite.get(k);
  if (!old || rec.x > old.x) lite.set(k, rec);
}
await writeFile(P("data", "foods-lite.json"), JSON.stringify({ updated: db.updated, foods: [...lite.values()] }) + "\n", "utf8");

// Rapor
const by = (s) => entries.filter((e) => e.status === s);
const fmt = (e) => `| ${e.source.toUpperCase()} | ${e.name}${e.diet ? " *(diyet)*" : ""} | ${e.site?.values && e.site.values.length > 1 ? e.site.values.join(" / ") : e.site?.kcal ?? "–"} | ${e.claude.kcal} | **${e.kcal}** | ${e.diff != null ? (e.diff > 0 ? "+" : "") + e.diff + "%" : ""} | ${e.calc.join(" + ")} | ${e.note ?? ""} |`;
const head = "| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |\n|---|---|---|---|---|---|---|---|";
const sauN = entries.filter((e) => e.source === "sau").length;
const kykN = entries.length - sauN;
const withSite = entries.filter((e) => e.site).length;
const md = `# Kalori kontrol raporu

Oluşturma: ${new Date().toISOString().slice(0, 10)} — \`node scripts/build-food-db.mjs\`

## Özet
- Toplam **${entries.length}** yemek (SAÜ ${sauN}, KYK ${kykN}); sitede kalorisi olan: **${withSite}**.
- Doğrulandı (site değeri hesapla ±%${OK_DIFF * 100} uyumlu): **${by("dogrulandi").length}**
- Şüpheli (fark %${OK_DIFF * 100}–${BAD_DIFF * 100}, hesaplanan kullanıldı): **${by("supheli").length}**
- Düzeltildi (fark > %${BAD_DIFF * 100} veya açık hata): **${by("duzeltildi").length}**
- Sitede değer yok, hesaplandı: **${by("hesaplandi").length}**
- Elle düzeltilen: **${by("elle").length}** · Bilinmeyen: **${by("bilinmiyor").length}**

## Nasıl hesaplandı
- Her yemek için standart tarife göre pişmiş yemeğin 100 gramındaki kalori/protein/karbonhidrat/yağ
  (\`scripts/lib/nutrition.mjs\`) × porsiyon gramı.
- **Porsiyon:** KYK'nın resmi gramaj listesi (GSB, 2026-2027: çorba 250 g, pirinç pilavı 150 g, bulgur 200 g,
  makarna 200 g, sebze/baklagil 200 g, et/tavuk 250 g, ızgara köfte/tavuk 200 g, salata 150 g, yoğurt 120 g,
  baklava 100 g, sütlü tatlı 150 g, ekmek 80 g…). KYK yemeklerinde porsiyon, kepce'nin verdiği kategoriye göre
  doğrudan listeden alınır. SAÜ için aynı porsiyonlardan başlanıp SAÜ verisine göre kalibre edildi (aşağıda).
- "A + B" birleşimlerinde ve parantez içi garnitürlerde yan ürün küçük porsiyonla eklenir
  (patates/püre/sebze 100 g, salata 50–60 g, ezme 50 g, lavaş 60 g…).
- **SAÜ porsiyonu:** SAÜ resmi gramaj yayımlamıyor. Sitedeki değerleri kendi porsiyonlarıyla hesaplanmış; bu yüzden
  yemek türü başına "site ÷ hesap" oranının ortancası SAÜ porsiyon katsayısı olarak kullanıldı (en az ${CALIB_MIN_N} örnek;
  0,6–1,6 arası). Ortanca tek tek hatalı değerlerden etkilenmez; hatalılar aşağıda yine yakalanır.

  | Tür | Örnek | Ortanca oran | Kullanılan |
  |---|---|---|---|
${Object.entries(calibInfo).sort((a, b) => b[1].n - a[1].n).map(([c, v]) => `  | ${c} | ${v.n} | ${v.median} | ${v.used} |`).join("\n")}
- SAÜ'de yalnızca diyet menüsünde çıkan yemekler ×${DIET_FACTOR} (sitedeki diyet değerleri normalin %15–25 altında).
- Site değeri seçildiğinde makrolar o kaloriye orantılanır.
- Hiçbir değer kesin değildir; kepçe farkı tek başına ±%20 değiştirir.

## Düzeltilenler
${head}
${by("duzeltildi").sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).map(fmt).join("\n")}

## Şüpheliler
${head}
${by("supheli").sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).map(fmt).join("\n")}

## Doğrulananlar
${head}
${by("dogrulandi").sort((a, b) => a.name.localeCompare(b.name, "tr")).map(fmt).join("\n")}

## Sitede değeri olmayanlar (hesaplandı)
${head}
${by("hesaplandi").sort((a, b) => a.name.localeCompare(b.name, "tr")).map(fmt).join("\n")}
${by("bilinmiyor").length ? `\n## Bilinmeyenler\n${head}\n${by("bilinmiyor").map(fmt).join("\n")}\n` : ""}
## İtiraz / düzeltme
\`data/overrides.json\` dosyasına \`{"<id veya yemek adı>": {"kcal": 250, "note": "neden"}}\` ekleyip betiği tekrar çalıştır.
`;
await writeFile(P("data", "kalori-kontrol.md"), md, "utf8");

console.log(`Yemek: ${entries.length} (SAÜ ${sauN}, KYK ${kykN}), site kcal: ${withSite}`);
console.log(`doğrulandı ${by("dogrulandi").length}, şüpheli ${by("supheli").length}, düzeltildi ${by("duzeltildi").length}, hesaplandı ${by("hesaplandi").length}, bilinmiyor ${by("bilinmiyor").length}`);
if (unmatched.size) console.log(`Eşleşmeyen bileşen: ${unmatched.size} (--check ile listele)`);
