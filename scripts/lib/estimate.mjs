// Yemek adından kalori + makro hesabı (build-food-db.mjs ve fetch-menus.mjs kullanır).
// Tablo: ./nutrition.mjs, ad çözümleme: ./dish-parse.mjs

import { splitDish, normalize, canon } from "./dish-parse.mjs";
import { TABLE, PORTION, SIDE_GRAMS, SIDE_DEFAULT } from "./nutrition.mjs";

export const DIET_FACTOR = 0.8; // SAÜ: yalnızca diyet menüsünde çıkan yemekler (daha az yağ, küçük porsiyon)

/** Veritabanı eşleştirme anahtarı: "Ezogelin Çorba" ve "Ezogelin Çorbası" aynı anahtarı verir */
export function dishKey(name) {
  return normalize(name).split(" + ").map((p) => canon(p)).join(" + ");
}

// ---------- adların özel durumları ----------
// Tam normalize ad -> bileşen listesi (her öğe: [ad, "ana"|"yan"]); "alt" alternatif (ortalama)
const SPECIAL = {
  "kaşarlı tost (yarım ekmek": { main: ["kaşarlı tost"] },
  "karışık tost (yarım ekmek": { main: ["karışık tost"] },
  "sandviç ekmeği + kaşar + ketçap + mayonez)": { main: ["kaşarlı soğuk sandviç"] },
  "sandviç ekmeği + kaşar + sucuk + ketçap + mayonez)": { main: ["karışık tost"] },
  "simit/poğaça/açma": { alts: ["simit", "poğaça", "açma"] },
  "simit / poğaça / açma": { alts: ["simit", "poğaça", "açma"] },
  "paketkrem/labne peynir": { alts: ["krem peynir", "labne peynir"] },
  "paketkrem / labne peynir": { alts: ["krem peynir", "labne peynir"] },
  "meyve(150-200 g) ve 1 paket kek": { main: ["meyve", "kek"] },
  "çeçil-dil-tel-tulum peynir": { main: ["yöresel peynir"] },
  "çeçil-dil-tel-örgü peynir": { main: ["yöresel peynir"] },
  "çeçil-dil-tel peynir": { main: ["yöresel peynir"] },
  "dil": { main: ["dil peynir"] },
  "çeçil": { main: ["çeçil peynir"] },
  "tel peyniri": { main: ["tel peynir"] },
  "sosis kokteyl(salçalı veya kızartma)veya menemen": { alts: ["sosis kokteyl", "menemen"] },
  "sosis kokteyl(salçalı veya kızartma)veya pişi": { alts: ["sosis kokteyl", "pişi"] },
  "sosis kokteyl(salçalı veya kızartma)": { main: ["sosis kokteyl"] },
  "sosis kokteyl(salçalı)": { main: ["salçalı sosis"] },
  "sosis kokteyl kızartma": { main: ["sosis kızartma"] },
  "bal ve tereyağı": { main: ["bal", "tereyağı"] },
  "bal + tereyağı": { main: ["bal", "tereyağı"] },
  "siyah / yeşil zeytin": { main: ["zeytin"] },
  "zeytinli / peynirli açma": { alts: ["zeytinli açma", "peynirli açma"] },
  "peynirli / ıspanaklı börek": { alts: ["peynirli börek", "ıspanaklı börek"] },
  "salata-yoğurt": { alts: ["salata", "yoğurt"] },
  "meyve-yoğurt": { alts: ["meyve", "yoğurt"] },
  "meyve-salata": { alts: ["meyve", "salata"] },
  "yenidünya-can eriği": { alts: ["yenidünya", "can erik"] },
  "üzüm hoşafı-kuru ekmek": { main: ["üzüm hoşaf", "kuru ekmek"] },
  "tavuk döner / tavuk şinitzel / tavuk cordon bleu": { alts: ["tavuk döner", "tavuk şinitzel", "tavuk cordon bleu"] },
  "dondurma (dış birimlerde yoğurt)": { main: ["dondurma"] },
  "dondurma (dış birimlerde meyve)": { main: ["dondurma"] },
  "sütlaç (dış birimlere yoğurt)": { main: ["sütlaç"] },
  "cacık (dış birimlerde ayran)": { main: ["cacık"] },
  "500 ml su": { main: ["su"] },
  "çeyrek ekmek": { main: ["ekmek"] },
  "ekmek arası ızgara köfte + domates biber": { main: ["ekmek arası ızgara köfte"] },
  "patates kroket + soğan halkası": { main: ["patates kroket", "soğan halka"] },
  "pankek + bal + tereyağı": { main: ["pankek"], sides: ["bal", "tereyağı"] },
  "pankek + sürülebilir çikolata": { main: ["pankek"], sides: ["sürülebilir çikolata"] },
  "pişi + sürülebilir çikolata": { main: ["pişi"], sides: ["sürülebilir çikolata"] },
  "sade poğaça + bal + tereyağı": { main: ["sade poğaça"], sides: ["bal", "tereyağı"] },
  "kaşar peynir": { main: ["kaşar peynir"] },
  "sebzeli kebap": { main: ["sebzeli kebap"] },
  "meyve-ayran": { alts: ["meyve", "ayran"] },
  "limonata-meyve suyu": { alts: ["limonata", "meyve suyu"] },
  "kakaolu puding / birimlere limonata": { main: ["kakaolu puding"] },
  "dondurma / meşrubat": { main: ["dondurma"] },
  "dondurma / meşrubat (dış birimlerde)": { main: ["dondurma"] },
  "soslu hindi / patates kızartması": { main: ["soslu hindi"], sides: ["patates kızartma"] },
};

// Bileşen adı -> tablo adı (yazım farkları)
const ALIAS = {
  "kırmızı mercimek": "kırmızı mercimek çorba", "ezogelin": "ezogelin çorba",
  "mercimek": "mercimek çorba", "hamburger + patates kızartma": "hamburger",
  "tavuk ızagara": "tavuk ızgara", "taskebap": "tas kebap", "patates kızartmalı": "patates kızartma",
  "patates kızartması": "patates kızartma", "elma dilim patates kızartma": "elma dilim patates",
  "elma dilim patatesli": "elma dilim patates", "patates kızartmalı": "patates kızartma",
  "fasulye piyazı": "fasulye piyaz", "fasulye piyazı ": "fasulye piyaz", "piyaz": "fasulye piyaz",
  "ıspanak": "ıspanak", "kızartma": "karışık kızartma", "ezme": "ezme", "domates-salatalık": "domates-salatalık",
  "marul": "marul", "havuç": "havuç", "domates": "domates", "patates püresi": "patates püre",
  "püre": "patates püre", "marul havuç": "marul havuç", "kırmızı lahana": "havuç kırmızı lahana",
  "havuç kırmızı lahana": "havuç kırmızı lahana", "domates yeşil biber": "domates biber",
  "domates- yeşil biber": "domates biber", "domates-yeşil biber": "domates biber",
  "pişmiş domates": "pişmiş domates biber", "izmir köfte": "izmir köfte", "ızgara köfte": "ızgara köfte",
  "sebze söğüş": "söğüş", "salatası": "salata", "patates salatası": "patates salata",
  "garnitürlü": "garnitür", "kornişon turşu": "kornişon turşu", "soğan halkası": "soğan halka",
  "ketçap": "ketçap", "mayonez": "mayonez", "turşu": "turşu", "lavaş": "lavaş",
  "sandviç ekmeği": "sandviç ekmek", "patetes": "elma dilim patates",
  "fırında elma dilim patates": "fırında elma dilim patates", "karışık salata": "karışık salata",
  "mevsim salata": "mevsim salata", "yeşil salata": "yeşil salata garnitür",
  "patates kroket": "patates kroket", "köz biber domates": "köz biber domates",
  "pişmiş biber ve domates": "pişmiş biber ve domates", "domates biber": "domates biber",
  "pişmiş karışık sebze": "pişmiş karışık sebze", "közlenmiş biber": "közlenmiş biber",
  "pirinç pilavı": "pirinç pilav", "bulgur pilavı": "bulgur pilav",
  "ızgara domates biber": "ızgara domates biber", "biber": "biber", "yeşil biber": "yeşil biber",
  "limon": "limon", "patates kızartma": "patates kızartma",
  "kuru fasulye": "kuru fasulye", "nohut": "nohut",
};

// ---------- tablo araması ----------

function lookup(nameRaw) {
  let n = canon(nameRaw);
  if (ALIAS[n]) n = ALIAS[n];
  if (TABLE[n]) return { key: n, how: "tam" };
  // "kızartması/kızartma", "piyazı" vb. son kelime eki zaten canon'da; kelimeleri baştan atarak dene
  const words = n.split(" ");
  for (let i = 1; i < words.length; i++) {
    const t = words.slice(i).join(" ");
    if (TABLE[t]) return { key: t, how: `kısaltma:${t}` };
    if (ALIAS[t] && TABLE[ALIAS[t]]) return { key: ALIAS[t], how: `kısaltma:${t}` };
  }
  // sondan kelime atarak (ör. "tavuk şinitzel yeşil")
  for (let i = words.length - 1; i > 0; i--) {
    const t = words.slice(0, i).join(" ");
    if (TABLE[t]) return { key: t, how: `kısaltma:${t}` };
  }
  return null;
}

// ---------- kategori (KYK resmi gramaj) ----------

const gramOf = (portion) => {
  const m = portion?.match(/^(\d+(?:\.\d+)?)\s*(?:g|ml)$/) ?? portion?.match(/^1 Adet \((\d+) g\)$/);
  return m ? Number(m[1]) : null;
};
export function officialPortion(gramaj, meal, cat, name) {
  const list = gramaj[meal] ?? {};
  // Önce yemeğin kendi adı listede var mı (ör. "SADE OMLET" 1 adet, "PİŞİ" 60 g)
  const byName = list[name.toLocaleUpperCase("tr-TR")];
  if (byName) return gramOf(byName.portion); // gram değilse (ör. "1 Adet L Boy") tablo porsiyonu kullanılır
  if (!cat) return null;
  const hit = list[cat] ?? list[cat.replace("-YUMURTALI PATATES", "-YUMURTALI")];
  return gramOf(hit?.portion);
}

// ---------- hesap ----------

export function compute(name, opts = {}) {
  const n = normalize(name);
  const special = SPECIAL[n] ?? SPECIAL[n.replace(/\s+/g, " ")];
  let parts;
  if (special) {
    parts = {
      main: (special.main ?? []).map((x) => x),
      sides: special.sides ?? [],
      alts: special.alts ? special.alts.map((a) => [a]) : null,
    };
  } else {
    parts = splitDish(name);
  }

  const missing = [];
  const lines = [];
  const add = (comp, role, portionOverride) => {
    const hit = lookup(comp);
    if (!hit) { missing.push(comp); return null; }
    const [k, p, c, f, cat] = TABLE[hit.key];
    let grams;
    if (role === "ana") grams = portionOverride ?? (typeof cat === "number" ? cat : PORTION[cat]);
    else grams = typeof cat === "number" ? cat : (SIDE_GRAMS[cat] ?? SIDE_DEFAULT);
    const r = grams / 100;
    const line = { comp, key: hit.key, role, grams, kcal: k * r, p: p * r, c: c * r, f: f * r };
    lines.push(line);
    return line;
  };

  if (parts.alts) {
    // alternatifler: her birini hesapla, ortalamasını al
    const alts = parts.alts.map((a) => {
      const before = lines.length;
      add(a[0], "ana");
      return lines.slice(before);
    }).filter((l) => l.length);
    lines.length = 0;
    if (alts.length) {
      const avg = (key) => alts.reduce((s, l) => s + l[0][key], 0) / alts.length;
      lines.push({ comp: parts.alts.map((a) => a[0]).join(" / "), key: "ortalama", role: "ana",
        grams: Math.round(avg("grams")), kcal: avg("kcal"), p: avg("p"), c: avg("c"), f: avg("f") });
    }
    for (const s of parts.sides ?? []) add(s, "yan");
  } else {
    parts.main.forEach((m, i) => add(m, "ana", i === 0 ? opts.portion : undefined));
    for (const s of parts.sides ?? []) add(s, "yan");
  }

  const sum = (key) => lines.reduce((s, l) => s + l[key], 0);
  const mainKey = lines.find((l) => l.role === "ana")?.key;
  const mainCat = mainKey && mainKey !== "ortalama" ? TABLE[mainKey][4] : "karisik";
  const factor = (opts.diet ? DIET_FACTOR : 1) * (opts.calib?.[mainCat] ?? 1);
  return {
    mainCat: typeof mainCat === "number" ? "sabit" : mainCat,
    kcal: Math.round(sum("kcal") * factor),
    protein: +(sum("p") * factor).toFixed(1),
    carb: +(sum("c") * factor).toFixed(1),
    fat: +(sum("f") * factor).toFixed(1),
    grams: Math.round(lines.reduce((s, l) => s + l.grams, 0)),
    lines, missing,
  };
}
