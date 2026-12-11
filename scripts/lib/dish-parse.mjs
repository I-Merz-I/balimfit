// Yemek adlarını normalize eder ve bileşenlerine ayırır.
//   "Gar.Tav.Şinitzel"                       -> [tavuk şinitzel, garnitür]
//   "Tavuk Pirzola + Elma Dilim Patates"     -> [tavuk pirzola, elma dilim patates (yan)]
//   "Kuru Köfte (Patates Kızartmalı)"        -> [kuru köfte, patates kızartması (yan)]
//   "ETSİZ KURU FASULYE (MERKEZ YEMEKHANEDE)"-> [etsiz kuru fasulye]

const lower = (s) => s.toLocaleLowerCase("tr-TR");

// Sırayla uygulanır (regex, karşılık). Kelime sınırları Türkçe harfler için elle yazıldı.
const W = "(?<![a-zçğıöşü])"; // önünde harf yok
const E = "(?![a-zçğıöşü])"; // arkasında harf yok
const ABBREV = [
  [/\((?:merkez yemekhane(?:de)?|dış birim(?:ler)?de[^)]*)\)/g, " "],
  [/\bmerkez yemekhane(?:de)?\b/g, " "],
  [/\((?:yaz|kış)\)/g, " "],
  [new RegExp(`${W}(?:zey\\.?\\s*yağ\\.?|zyt\\.?|z\\.\\s*y\\.?|zy\\.|zy(?=\\s)|z\\.yağlı|z\\.)\\s*`, "g"), "zeytinyağlı "],
  [new RegExp(`${W}pat\\.?\\s*kız\\.?`, "g"), "patates kızartması"],
  [new RegExp(`${W}kız\\.(?=\\s|$)`, "g"), "kızartma"],
  [new RegExp(`${W}kız$`, "g"), "kızartma"],
  [new RegExp(`${W}ros\\.\\s*`, "g"), "rosto "],
  [new RegExp(`${W}tas\\.\\s*`, "g"), "tas "],
  [new RegExp(`${W}arp\\.\\s*`, "g"), "arpa "],
  [/\/\s*gar\.?$/g, " (garnitür)"],
  [/piinç/g, "pirinç"], [/kababı/g, "kebabı"], [/nuget/g, "nugget"], [/fleto/g, "fileto"],
  [/^ıslama/g, "islama"], [/acı ezmeli/g, "ezme"],
  [new RegExp(`${W}gar\\.\\s*`, "g"), "garnitürlü "],
  [new RegExp(`${W}pür\\.\\s*`, "g"), "püreli "],
  [new RegExp(`${W}yoğ\\.\\s*`, "g"), "yoğurtlu "],
  [new RegExp(`${W}kıy\\.\\s*`, "g"), "kıymalı "],
  [new RegExp(`${W}tav\\.\\s*`, "g"), "tavuk "],
  [new RegExp(`${W}şeh\\.\\s*`, "g"), "şehriyeli "],
  [new RegExp(`${W}tel\\.\\s*`, "g"), "tel "],
  [new RegExp(`${W}p\\.\\s*pilav`, "g"), "pirinç pilav"],
  [new RegExp(`${W}pat\\.\\s*kız\\.?`, "g"), "patates kızartması"],
  [/kızrt\.?/g, "kızartma"],
  [new RegExp(`${W}ç\\.(?=\\s|$)`, "g"), "çorba"],
  [/izagara/g, "ızgara"], [/büftek/g, "biftek"], [/şinitsel|şnitzel|schnitzel/g, "şinitzel"],
  [/fasülye/g, "fasulye"], [/karnıbahar/g, "karnabahar"], [/imambayıldı/g, "imam bayıldı"],
  [/patetes/g, "patates"], [/başemel|beşemel/g, "beşamel"], [/hasan paşa/g, "hasanpaşa"],
  [/taskebab/g, "tas kebab"], [/şarkusulü/g, "şark usulü"], [/browni\b/g, "brownie"],
  [/zeytinyağlı\s+zeytinyağlı/g, "zeytinyağlı"], [/zeytinyağ(?!lı)/g, "zeytinyağlı"],
  [/tereyağ(?![ıl])/g, "tereyağı"],
];

// Çekim/ek farklarını tek biçime indir (son kelimeye uygulanır)
const SUFFIX = [
  [/çorbası$/, "çorba"], [/kebabı$/, "kebap"], [/kebab$/, "kebap"], [/pilavı$/, "pilav"],
  [/dolması$/, "dolma"], [/salatası$/, "salata"], [/köftesi$/, "köfte"], [/böreği$/, "börek"],
  [/tatlısı$/, "tatlı"], [/yemeği$/, "yemeği"], [/kızartması$/, "kızartma"], [/ciğeri$/, "ciğer"],
  [/peyniri$/, "peynir"], [/piyazı$/, "piyaz"], [/pastası$/, "pasta"], [/sarması$/, "sarma"],
  [/türlüsü$/, "türlü"], [/musakkası$/, "musakka"], [/kavurması$/, "kavurma"], [/haşlaması$/, "haşlama"],
  [/graten$/, "graten"], [/makarnası$/, "makarna"], [/mantısı$/, "mantı"],
  [/helvası$/, "helva"], [/kompostosu$/, "komposto"], [/hoşafı$/, "hoşaf"], [/şerbeti$/, "şerbet"],
  [/eriği$/, "erik"], [/tavası$/, "tava"], [/güveci$/, "güveç"], [/sotesi$/, "sote"],
];

export function normalize(name) {
  let s = lower(name).replace(/\s+/g, " ").trim();
  for (const [re, rep] of ABBREV) s = s.replace(re, rep);
  s = s.replace(/\s*([+/,])\s*/g, " $1 ").replace(/\s+/g, " ").trim();
  s = s.replace(/\s*-\s*/g, "-");
  s = s.replace(/[.\s]+$/g, "").replace(/^\s*-|-\s*$/g, "").trim();
  return s;
}

export function canon(part) {
  // tek bileşen: son kelimenin ekini sadeleştir, "yemeği" kelimesini at
  let s = part.trim().replace(/\s+yemeği$/, "").replace(/\s+yemek$/, "");
  const words = s.split(" ");
  let last = words.pop() ?? "";
  for (const [re, rep] of SUFFIX) last = last.replace(re, rep);
  return [...words, last].join(" ").replace(/\s+yemeği$/, "").trim();
}

// Parantez içi: garnitür mü (yanına eklenen), içerik notu mu (yok sayılır)?
const NOTE_WORDS = /^(?:mantarlı|yağ soslu|ezmeli|yoğurtlu|garnitürlü|garnitür|püre|püreli|limon|etsiz|etli)$/;

/**
 * Bir adı bileşenlerine ayırır.
 * @returns {{ main: string[], sides: string[], alts: string[][]|null, norm: string }}
 *   main: ana bileşen(ler) (tam porsiyon), sides: yanında gelenler (garnitür porsiyonu)
 */
export function splitDish(name) {
  let n = normalize(name);
  const sides = [];

  // Parantez içleri garnitür/içerik notu
  n = n.replace(/\(([^)]*)\)?/g, (_, inner) => {
    for (const p of inner.split(/\s*[,/]\s*|\s+ve\s+/)) {
      const c = p.trim();
      if (!c) continue;
      if (c === "garnitür" || c === "garnitürlü") sides.push("garnitür");
      else if (c === "püre" || c === "püreli") sides.push("patates püresi");
      else if (c === "ezme" || c === "ezmeli") sides.push("ezme");
      else if (c === "yoğurtlu" || c === "yoğ.sos" || c === "yoğurtlu sos") sides.push("yoğurt sos");
      else if (NOTE_WORDS.test(c)) continue;
      else sides.push(canon(c));
    }
    return " ";
  }).replace(/\s+/g, " ").trim();

  // "garnitürlü X" / "püreli X" önekleri
  n = n.replace(/^garnitürlü\s+/, () => { sides.push("garnitür"); return ""; });
  n = n.replace(/\s+garnitürlü$/, () => { sides.push("garnitür"); return ""; });
  n = n.replace(/^püreli\s+/, () => { sides.push("patates püresi"); return ""; });

  // "A + B + C": ilki ana, diğerleri yan
  const plus = n.split(" + ").map((p) => p.trim()).filter(Boolean);
  let main = plus.shift() ?? "";
  for (const p of plus) sides.push(canon(p));

  // "X/Y": garnitürse yan, değilse alternatif
  let alts = null;
  if (main.includes(" / ")) {
    const parts = main.split(" / ").map((p) => p.trim()).filter(Boolean);
    const garnishLike = parts.slice(1).every((p) => GARNISH_HINT.test(p));
    if (garnishLike) { main = parts[0]; for (const p of parts.slice(1)) sides.push(canon(p)); }
    else { alts = parts.map((p) => [canon(p)]); main = parts[0]; }
  }
  return { main: [canon(main)], sides, alts, norm: n };
}

const GARNISH_HINT = /^(?:coleslaw|sebze sote|püre|patates|domates|biber|garnitür|ezme|marul|havuç|salata|pilav|bulgur|elma dilim|limon|soğan|yoğurt$)/;
