// SAÜ menüsünde "(MERKEZ YEMEKHANEDE)" yazan yemek, ana yemeğin merkez yemekhanedeki (çoğunlukla etsiz)
// karşılığıdır: ikisinden biri yenir. Sitede ayrı satır olduğu için aynı "veya" grubuna alınır.
// Saf fonksiyonlar (DOM yok): uygulama ve scripts/test-menu.mjs birlikte kullanır.

const MERKEZ = /\(?\s*merkez\s+yemekhane(?:de|si)?\s*\)?/i;
const SOUP = /çorba|(^|\s)ç\.?(\s|$)/;
const isSoup = (name) => SOUP.test(lowerTR(name));
const lowerTR = (s) => String(s ?? "").toLocaleLowerCase("tr-TR");
const STOP = new Set(["etli", "etsiz", "yemeği", "yemegi", "yemek", "merkez", "yemekhane", "yemekhanede", "ile", "ve"]);

/** Ad içindeki anlamlı kelimeler (etli/etsiz, parantez, "yemeği" atılır) */
const coreWords = (name) =>
  new Set(lowerTR(name).replace(/\([^)]*\)/g, " ").split(/[^a-zçğıöşü]+/i).filter((w) => w.length >= 3 && !STOP.has(w)));

function titleCase(s) {
  return lowerTR(s).replace(/(^|[\s(+\-/])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase("tr-TR"));
}

/** "ETSİZ NOHUT (MERKEZ YEMEKHANEDE)" → "Etsiz Nohut (merkez yemekhane)" */
export function merkezName(name) {
  const base = String(name).replace(MERKEZ, " ").replace(/\s+/g, " ").trim();
  const up = base.toLocaleUpperCase("tr-TR");
  return `${base === up || base === lowerTR(base) ? titleCase(base) : base} (merkez yemekhane)`;
}

export const isMerkez = (name) => MERKEZ.test(String(name));

/**
 * Listeyi gruplanmış yeni bir diziye çevirir: merkez yemeği ana yemekle aynı gruba alır ve hemen arkasına koyar.
 * Ana yemek: adı benzeyen (ör. "Etli Nohut" ↔ "Etsiz Nohut"), yoksa merkez satırından önceki ilk çorba olmayan
 * yemek, o da yoksa sonraki ilk çorba olmayan yemek. Değişiklik yoksa aynı dizi döner.
 */
export function groupMerkez(list) {
  if (!Array.isArray(list) || !list.some((it) => isMerkez(it.name))) return list;
  const out = list.map((it) => ({ ...it }));
  let next = Math.max(0, ...out.map((it) => it.group || 0)) + 1;
  for (const m of out.filter((it) => isMerkez(it.name))) {
    const i = out.indexOf(m);
    const cands = out.filter((it) => it !== m && !isMerkez(it.name) && !it.extra && !isSoup(it.name));
    const words = coreWords(m.name);
    let main = cands.find((it) => [...coreWords(it.name)].some((w) => words.has(w)));
    if (!main) main = [...out.slice(0, i)].reverse().find((it) => cands.includes(it));
    if (!main) main = out.slice(i + 1).find((it) => cands.includes(it));
    m.name = merkezName(m.name);
    if (!main) continue;
    if (!main.group) main.group = next++;
    m.group = main.group;
    // grubun son üyesinin arkasına taşı (ekranda "veya" satırları yan yana dursun)
    out.splice(out.indexOf(m), 1);
    let at = out.indexOf(main);
    while (out[at + 1]?.group === main.group) at++;
    out.splice(at + 1, 0, m);
  }
  return out;
}
