// Birleşik yemek araması: Benim yiyeceklerim → dışarıda listesi → yemekhane veritabanı → yerel liste.
import * as db from "./db.js";
import { FOODS } from "./foods.js";
import { OUTSIDE } from "./outside-foods.js";
import { loadFoodsLite, lower } from "./core.js";

/** Türkçe harfleri sadeleştir: "çorba" ile "corba" eşleşsin */
export const fold = (s) =>
  lower(s).replace(/[çğıöşüâîû]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[c]);

/** Yemek türü grupları ("değiştir"de önce aynı grup) — data/foods-lite.json `t` alanı */
export const TYPE_GROUP = {
  corba: "corba",
  et: "ana", tavuk: "ana", tavukizgara: "ana", kofte: "ana", balik: "ana", ciger: "ana", doner: "ana", tavukdoner: "ana",
  tantuni: "ana", burger: "ana", sulu: "ana", kizartma: "ana", manti: "ana", firinmakarna: "ana", pizza: "ana",
  sebze: "sebze", baklagil: "sebze", dolma: "sebze",
  pirinc: "pilav", bulgur: "pilav", makarna: "pilav", borek: "pilav",
  salata1: "salata", salata2: "salata", salata3: "salata", meze: "salata", cacik: "salata", yogurt: "salata",
  tursu: "salata", kisir: "salata", cigkofte: "salata", patates: "salata", garnitur: "salata",
  baklava: "tatli", sutlu: "tatli", hamurtatli: "tatli", yaspasta: "tatli", kek: "tatli", meyvelitatli: "tatli",
  helva: "tatli", asure: "tatli", komposto: "tatli", meyve: "tatli",
  omlet: "kahvalti", yumurta: "kahvalti", menemen: "kahvalti", peynir: "kahvalti", krempeynir: "kahvalti",
  zeytin: "kahvalti", simit: "kahvalti", pogaca: "kahvalti", pisi: "kahvalti", pankek: "kahvalti", sosis: "kahvalti",
  surme: "kahvalti", kahvaltihelva: "kahvalti", kroket: "kahvalti",
};
export const typeGroup = (t) => TYPE_GROUP[t] ?? "diger";

let outsideIdx, foodsIdx;
function indexes() {
  outsideIdx ??= OUTSIDE.map(([name, kcal, p, c, f, portion, alias]) => ({
    name, kcal, p, c, f, portion, origin: "dis", key: fold(`${name} ${alias ?? ""}`), nameKey: fold(name),
  }));
  foodsIdx ??= FOODS.map(([name, kcal, portion]) => ({ name, kcal, portion, origin: "liste", key: fold(name) }));
  return { outsideIdx, foodsIdx };
}

function match(key, words) {
  let score = 0;
  for (const w of words) {
    const i = key.indexOf(w);
    if (i < 0) return -1;
    score += i === 0 ? 3 : key[i - 1] === " " ? 2 : 1;
  }
  return score;
}

/**
 * searchAll(q, { prefGroup, prefSrc: "k"|"u", limit, myFoods })
 * Döner: [{ name, kcal, p?, c?, f?, g?, portion?, origin: "my"|"dis"|"menu"|"liste", myId?, src?, t? }]
 */
export async function searchAll(q, opts = {}) {
  const { prefGroup, prefSrc, limit = 40 } = opts;
  const words = fold(q).split(/\s+/).filter(Boolean);
  const my = opts.myFoods ?? (await db.rankedMyFoods(500));
  const lite = await loadFoodsLite();
  const { outsideIdx, foodsIdx } = indexes();
  const seen = new Set();
  const out = [];
  const add = (item, score) => {
    const k = fold(item.name) + "|" + (item.place ?? "");
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ ...item, score });
  };

  if (!words.length) {
    // Boş arama: tercih edilen gruptaki en sık yemekhane yemekleri (değiştir için)
    if (prefGroup) {
      lite
        .filter((f) => typeGroup(f.t) === prefGroup && (!prefSrc || f.s === prefSrc))
        .sort((a, b) => b.x - a.x)
        .slice(0, limit)
        .forEach((f) => add(liteItem(f), 0));
    }
    return out;
  }

  my.forEach((f, i) => {
    const s = match(fold(`${f.name} ${f.place ?? ""}`), words);
    if (s >= 0) add({ name: f.name, place: f.place, kcal: f.kcal, p: f.p, c: f.c, f: f.f, portion: f.portion, origin: "my", myId: f.id, per100: f.per100 }, 1000 + s * 10 - i * 0.01);
  });
  outsideIdx.forEach((f) => {
    const s = match(f.key, words);
    // aranan kelimelerin hepsi adın kendisinde geçiyorsa (takma ad değil) öne al
    if (s >= 0) add(f, 500 + s * 10 + (match(f.nameKey, words) >= 0 ? 5 : 0) - f.name.length * 0.05);
  });
  lite.forEach((f) => {
    const s = match(fold(f.n), words);
    if (s < 0) return;
    let bonus = Math.min(f.x, 20) * 0.2;
    if (prefGroup && typeGroup(f.t) === prefGroup) bonus += 30;
    if (prefSrc && f.s === prefSrc) bonus += 10;
    add(liteItem(f), 300 + s * 10 + bonus - f.n.length * 0.05);
  });
  foodsIdx.forEach((f) => {
    const s = match(f.key, words);
    if (s >= 0) add(f, 100 + s * 10);
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

export const liteItem = (f) => ({
  name: f.n, kcal: f.k, p: f.p, c: f.c, f: f.f, g: f.g, t: f.t, src: f.s, origin: "menu",
  portion: f.g ? `${f.g} g porsiyon` : "",
});

/** Menü satırının türü (değiştir için): foods-lite'ta aynı ad */
export async function typeOf(name) {
  const lite = await loadFoodsLite();
  const l = lower(name);
  return lite.find((f) => f.l === l)?.t ?? null;
}

export const ORIGIN_LABEL = { my: "★ benim", dis: "dışarıda", menu: "yemekhane", liste: "liste", ai: "AI", barkod: "barkod" };
