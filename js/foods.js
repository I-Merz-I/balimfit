// Yerel yemek veritabanı: yaygın Türk yemekleri, yemekhane porsiyonu başına yaklaşık kcal.
// Değerler ortalama tahminlerdir; uygulamada her zaman elle düzeltilebilir.
// [ad, kcal, porsiyon açıklaması]

export const FOODS = [
  // Çorbalar (1 kase ~250 ml)
  ["Mercimek Çorbası", 180, "1 kase"],
  ["Kırmızı Mercimek Çorba", 180, "1 kase"],
  ["Yeşil Mercimek Çorba", 200, "1 kase"],
  ["Ezogelin Çorbası", 170, "1 kase"],
  ["Tavuk Çorba", 150, "1 kase"],
  ["Tavuk Suyu Çorba", 140, "1 kase"],
  ["Domates Çorbası", 140, "1 kase"],
  ["Yayla Çorbası", 160, "1 kase"],
  ["Tarhana Çorbası", 150, "1 kase"],
  ["Sebze Çorbası", 120, "1 kase"],
  ["Mantar Çorbası", 160, "1 kase"],
  ["Şehriye Çorbası", 150, "1 kase"],
  ["Tutmaç Çorba", 185, "1 kase"],
  ["Arabaşı Çorba", 170, "1 kase"],
  ["İşkembe Çorbası", 190, "1 kase"],
  ["Düğün Çorbası", 180, "1 kase"],
  ["Toyga Çorbası", 160, "1 kase"],
  ["Analı Kızlı Çorba", 200, "1 kase"],
  ["Brokoli Çorbası", 140, "1 kase"],
  ["Kremalı Çorba", 190, "1 kase"],

  // Ana yemekler – etli / tavuklu
  ["Tavuk Sote", 280, "1 porsiyon"],
  ["Tavuk Külbastı", 260, "1 porsiyon"],
  ["Tavuk Şiş", 280, "1 porsiyon"],
  ["Tavuk Döner", 350, "1 porsiyon"],
  ["Tavuk Haşlama", 230, "1 porsiyon"],
  ["Fırın Tavuk", 300, "1 porsiyon"],
  ["Tavuk But", 320, "1 adet"],
  ["Tavuk Kanat", 300, "1 porsiyon"],
  ["Tavuk Pirzola", 300, "1 porsiyon"],
  ["Tavuklu Bezelye", 230, "1 porsiyon"],
  ["Et Sote", 360, "1 porsiyon"],
  ["Etli Nohut", 330, "1 porsiyon"],
  ["Etli Kuru Fasulye", 340, "1 porsiyon"],
  ["Et Döner", 400, "1 porsiyon"],
  ["Orman Kebabı", 330, "1 porsiyon"],
  ["Bahçıvan Kebap", 300, "1 porsiyon"],
  ["Sebzeli Bahçıvan Kebap", 300, "1 porsiyon"],
  ["Tas Kebabı", 340, "1 porsiyon"],
  ["Çoban Kavurma", 350, "1 porsiyon"],
  ["Hünkar Beğendi", 450, "1 porsiyon"],
  ["Karnıyarık", 350, "1 porsiyon"],
  ["İzmir Köfte", 380, "1 porsiyon"],
  ["Izgara Köfte", 350, "1 porsiyon"],
  ["Kadınbudu Köfte", 380, "1 porsiyon"],
  ["Sulu Köfte", 300, "1 porsiyon"],
  ["Fırında Köfte", 350, "1 porsiyon"],
  ["Ekşili Köfte", 280, "1 porsiyon"],
  ["Etli Taze Fasulye", 220, "1 porsiyon"],
  ["Etli Bezelye", 250, "1 porsiyon"],
  ["Etli Patates", 280, "1 porsiyon"],
  ["Musakka", 330, "1 porsiyon"],
  ["Kıymalı Patates", 300, "1 porsiyon"],
  ["Kıymalı Ispanak", 200, "1 porsiyon"],
  ["Etli Dolma", 300, "1 porsiyon"],
  ["Mantı", 450, "1 porsiyon"],
  ["Lahmacun", 300, "1 adet"],
  ["Pide", 600, "1 adet"],
  ["Balık", 300, "1 porsiyon"],
  ["Hamsi Tava", 350, "1 porsiyon"],
  ["Sosis Kızartması", 280, "100 gr"],

  // Ana yemekler – etsiz / sebze / bakliyat
  ["Kuru Fasulye", 280, "1 porsiyon"],
  ["Etsiz Kuru Fasulye", 260, "1 porsiyon"],
  ["Nohut Yemeği", 270, "1 porsiyon"],
  ["Barbunya", 220, "1 porsiyon"],
  ["Zeytinyağlı Barbunya", 200, "1 porsiyon"],
  ["Taze Fasulye", 160, "1 porsiyon"],
  ["Zeytinyağlı Taze Fasulye", 160, "1 porsiyon"],
  ["Bezelye Yemeği", 180, "1 porsiyon"],
  ["Patates Yemeği", 220, "1 porsiyon"],
  ["Türlü", 180, "1 porsiyon"],
  ["Bamya Yemeği", 180, "1 porsiyon"],
  ["Etsiz Bamya Yemeği", 200, "1 porsiyon"],
  ["Ispanak Yemeği", 150, "1 porsiyon"],
  ["Pırasa", 160, "1 porsiyon"],
  ["Zeytinyağlı Pırasa", 160, "1 porsiyon"],
  ["Kabak Yemeği", 140, "1 porsiyon"],
  ["Mücver", 250, "1 porsiyon"],
  ["Karnabahar Yemeği", 150, "1 porsiyon"],
  ["Lahana Yemeği", 150, "1 porsiyon"],
  ["Zeytinyağlı Enginar", 170, "1 porsiyon"],
  ["Zeytinyağlı Yaprak Sarma", 250, "1 porsiyon"],
  ["Biber Dolması", 250, "1 porsiyon"],
  ["İmam Bayıldı", 250, "1 porsiyon"],
  ["Mantar Sote", 130, "1 porsiyon"],
  ["Zeytinyağlı Mantar", 130, "1 porsiyon"],
  ["Sebze Graten", 260, "1 porsiyon"],
  ["Beşamel Soslu Sebze Graten", 280, "1 porsiyon"],
  ["Menemen", 250, "1 porsiyon"],
  ["Patates Kızartması", 330, "150 gr"],
  ["Patates Kavurması", 150, "150 gr"],
  ["Haşlanmış Patates", 130, "1 porsiyon"],
  ["Falafel", 330, "1 porsiyon"],

  // Pilav / makarna / hamur işi
  ["Pirinç Pilavı", 300, "1 porsiyon"],
  ["Sade Pirinç Pilavı", 320, "1 porsiyon"],
  ["Bulgur Pilavı", 250, "1 porsiyon"],
  ["Şehriyeli Pirinç Pilavı", 310, "1 porsiyon"],
  ["Nohutlu Pilav", 330, "1 porsiyon"],
  ["Sebzeli Bulgur Pilavı", 250, "1 porsiyon"],
  ["İç Pilav", 350, "1 porsiyon"],
  ["Makarna", 300, "1 porsiyon"],
  ["Spagetti", 300, "1 porsiyon"],
  ["Fırın Makarna", 380, "1 porsiyon"],
  ["Kuskus", 280, "1 porsiyon"],
  ["Erişte", 300, "1 porsiyon"],
  ["Börek", 300, "1 dilim"],
  ["Su Böreği", 330, "1 dilim"],
  ["Peynirli Börek", 300, "1 dilim"],
  ["Ispanaklı Börek", 280, "1 dilim"],
  ["Patatesli Börek", 300, "1 dilim"],
  ["Gözleme", 350, "1 adet"],
  ["Poğaça", 280, "1 adet"],
  ["Dere Otlu Poğaça", 292, "1 adet"],
  ["Zeytinli Poğaça", 290, "1 adet"],
  ["Açma", 380, "1 adet"],
  ["Zeytinli/Peynirli Açma", 381, "1 adet"],
  ["Simit", 275, "1 adet"],
  ["Ekmek", 70, "1 dilim"],
  ["Çeyrek Ekmek", 160, "1/4 ekmek (~60 gr)"],
  ["Yarım Ekmek", 320, "1/2 ekmek"],
  ["Tam Buğday Ekmeği", 65, "1 dilim"],
  ["Lavaş", 150, "1 adet"],

  // Kahvaltılık
  ["Haşlanmış Yumurta", 75, "1 adet"],
  ["Omlet", 200, "2 yumurta"],
  ["Kaşarlı Omlet", 224, "1 adet"],
  ["Sahanda Yumurta", 180, "2 yumurta"],
  ["Beyaz Peynir", 124, "40 gr"],
  ["Kaşar Peyniri", 140, "40 gr"],
  ["Yöresel Peynir", 120, "40 gr"],
  ["Üçgen Peynir", 45, "1 adet"],
  ["Labne", 80, "30 gr"],
  ["Siyah/Yeşil Zeytin", 40, "30 gr"],
  ["Zeytin", 40, "30 gr"],
  ["Bal", 65, "20 gr"],
  ["Reçel", 55, "20 gr"],
  ["Tereyağı", 75, "10 gr"],
  ["Tahin Pekmez", 150, "30 gr"],
  ["Fındık Kreması", 110, "20 gr"],
  ["Helva", 150, "30 gr"],
  ["Domates", 20, "1 adet"],
  ["Salatalık", 15, "1 adet"],
  ["Domates-Salatalık", 30, "1 porsiyon"],
  ["Haşlanmış Patates+Domates-Salatalık", 160, "1 porsiyon"],
  ["Sucuk", 200, "50 gr"],
  ["Salam", 90, "30 gr"],
  ["Çay", 0, "1 bardak (şekersiz)"],
  ["Şekerli Çay", 20, "1 bardak"],
  ["Türk Kahvesi", 10, "1 fincan"],
  ["Süt", 120, "200 ml"],
  ["Meyve Suyu", 100, "200 ml"],

  // Yan ürünler
  ["Yoğurt", 120, "1 kase"],
  ["Cacık", 80, "1 kase"],
  ["Ayran", 70, "200 ml"],
  ["Salata", 80, "1 porsiyon"],
  ["Mevsim Salata", 80, "1 porsiyon"],
  ["Çoban Salata", 90, "1 porsiyon"],
  ["Havuç Salatası", 100, "1 porsiyon"],
  ["Rus Salatası", 220, "1 porsiyon"],
  ["Turşu", 15, "1 porsiyon"],
  ["Su", 0, "500 ml"],
  ["500 ml Su", 0, "500 ml"],

  // Tatlılar / meyve
  ["Revani", 350, "1 dilim"],
  ["Tulumba Tatlısı", 350, "1 porsiyon"],
  ["Baklava", 400, "1 porsiyon"],
  ["Şekerpare", 330, "1 porsiyon"],
  ["Kalburabastı", 350, "1 porsiyon"],
  ["Sütlaç", 220, "1 kase"],
  ["Fırın Sütlaç", 230, "1 kase"],
  ["Kazandibi", 250, "1 porsiyon"],
  ["Keşkül", 240, "1 kase"],
  ["Puding", 200, "1 kase"],
  ["Muhallebi", 200, "1 kase"],
  ["İrmik Helvası", 300, "1 porsiyon"],
  ["Un Helvası", 330, "1 porsiyon"],
  ["Aşure", 250, "1 kase"],
  ["Kemalpaşa", 300, "1 porsiyon"],
  ["Komposto", 120, "1 kase"],
  ["Hoşaf", 120, "1 kase"],
  ["Meyve", 80, "1 adet"],
  ["Elma", 80, "1 adet"],
  ["Portakal", 70, "1 adet"],
  ["Mandalina", 50, "1 adet"],
  ["Muz", 105, "1 adet"],
  ["Kek", 250, "1 dilim"],
  ["Kurabiye", 120, "1 adet"],
  ["Gofret", 150, "1 paket"],
  ["Çikolata", 150, "30 gr"],
  ["Yaş Pasta", 400, "1 dilim"],
  ["Pasta", 400, "1 dilim"],
  ["Magnolya", 350, "1 kase"],
  ["Pembe Sultan", 300, "1 porsiyon"],
  ["Kadayıf", 400, "1 porsiyon"],
  ["Kabak Tatlısı", 250, "1 porsiyon"],
  ["Kıbrıs Tatlısı", 350, "1 dilim"],

  // Diğer yemekhane yemekleri
  ["Tantuni", 400, "1 porsiyon"],
  ["Hamburger", 500, "1 adet"],
  ["Tavuk Hamburger", 450, "1 adet"],
  ["Tavuk Şinitzel", 400, "1 porsiyon"],
  ["Çıtır Tavuk", 400, "1 porsiyon"],
  ["Tavuk Kızartma", 380, "1 porsiyon"],
  ["Tavuk Köfte", 280, "1 porsiyon"],
  ["Tavuk Fajita", 400, "1 porsiyon"],
  ["Taco", 350, "1 porsiyon"],
  ["Tavuk Çökertme", 500, "1 porsiyon"],
  ["Et Çökertme", 550, "1 porsiyon"],
  ["Sultan Kebabı", 450, "1 porsiyon"],
  ["Ali Nazik Kebabı", 450, "1 porsiyon"],
  ["Adana Kebap", 450, "1 porsiyon"],
  ["Beyti Kebap", 500, "1 porsiyon"],
  ["Kağıt Kebabı", 300, "1 porsiyon"],
  ["Islama Köfte", 450, "1 porsiyon"],
  ["Hasanpaşa Köfte", 400, "1 porsiyon"],
  ["Kaşarlı Köfte", 400, "1 porsiyon"],
  ["Sebze Köftesi", 200, "1 porsiyon"],
  ["Çiğ Köfte", 250, "1 porsiyon"],
  ["Arnavut Ciğer", 300, "1 porsiyon"],
  ["Antep Tava", 400, "1 porsiyon"],
  ["Piliç Roti", 400, "1 porsiyon"],
  ["Palamut", 350, "1 porsiyon"],
  ["Kumpir", 600, "1 adet"],
  ["Kiş", 350, "1 dilim"],
  ["Kubbe", 300, "1 porsiyon"],
  ["İçli Köfte", 300, "2 adet"],
  ["Kaşarlı Mantar", 200, "1 porsiyon"],
  ["Kereviz", 150, "1 porsiyon"],
  ["Kuru Dolma", 250, "1 porsiyon"],
  ["Lahana Dolması", 250, "1 porsiyon"],
  ["Karnabahar Kızartma", 250, "1 porsiyon"],
  ["Patates Kroket", 250, "1 porsiyon"],
  ["Soğan Halkası", 200, "1 porsiyon"],
  ["Piyaz", 220, "1 porsiyon"],
  ["Haydari", 100, "1 porsiyon"],
  ["Babagannuş", 120, "1 porsiyon"],
  ["Tarator", 150, "1 porsiyon"],
  ["Ezme", 60, "1 porsiyon"],
  ["Söğüş", 60, "1 porsiyon"],
  ["Krem Peynir", 70, "20 gr"],
  ["Tulum Peyniri", 130, "40 gr"],
  ["Pişi", 250, "1 adet"],
  ["Pankek", 230, "2 adet"],
  ["Yumurtalı Ekmek", 300, "1 porsiyon"],
  ["Biberli Ekmek", 300, "1 adet"],
  ["Sürülebilir Çikolata", 110, "20 gr"],
];

// Veritabanında olmayan yemekler için kaba tahmin. Önce asıl yemeği belirten
// son kelimeye ("Yoğurt Çorba" → çorba), sonra adın tamamına bakılır.
const KEYWORDS = [
  ["çorba", 170],
  ["pilav", 300],
  ["makarna", 300],
  ["spagetti", 300],
  ["erişte", 300],
  ["mantı", 450],
  ["börek", 300],
  ["poğaça", 280],
  ["köfte", 340],
  ["kebap", 400],
  ["döner", 380],
  ["tantuni", 400],
  ["kızartma", 280],
  ["dolma", 250],
  ["sarma", 250],
  ["salata", 80],
  ["cacık", 80],
  ["yoğurt", 120],
  ["ayran", 70],
  ["tatlı", 350],
  ["pasta", 400],
  ["sütlaç", 220],
  ["puding", 200],
  ["helva", 300],
  ["komposto", 120],
  ["hoşaf", 120],
  ["meyve", 80],
  ["peynir", 120],
  ["yumurta", 80],
  ["omlet", 220],
  ["sote", 300],
  ["graten", 270],
  ["kavurma", 350],
  ["tava", 350],
  ["şiş", 300],
  ["ekmek", 70],
  // yalnızca adın tamamında aranır (asıl yemek değil, içerik ipucu)
  ["zeytinyağlı", 160, true],
  ["tavuk", 280, true],
  ["et", 330, true],
  ["etli", 300, true],
  ["kıymalı", 290, true],
  ["balık", 300, true],
  ["patates", 220, true],
  ["fasulye", 250, true],
  ["nohut", 270, true],
  ["mercimek", 190, true],
  ["bulgur", 250, true],
];

// Aynı yemeğin farklı yazımlarını birleştir ("Domates Çorbası" = "Domates Çorba")
const SUFFIX_MAP = {
  "çorbası": "çorba", "salatası": "salata", "kebabı": "kebap", "pilavı": "pilav",
  "tatlısı": "tatlı", "dolması": "dolma", "köftesi": "köfte", "böreği": "börek",
  "kızartması": "kızartma", "fasülye": "fasulye", "tereyağ": "tereyağı",
  "peyniri": "peynir", "piyazı": "piyaz", "pastası": "pasta", "yemeği": "", "yemekhane": "", "yemekhanede": "", "merkez": "",
};

/** Karşılaştırma için sadeleştir: küçük harf, parantez içi ve noktalama atılır. */
export function normName(s) {
  return String(s)
    .toLocaleLowerCase("tr-TR")
    .replace(/\(.*?\)/g, " ")
    .replace(/(^|\s)zyt\.?\s*/g, "$1zeytinyağlı ")
    .replace(/[.,;:!]/g, " ")
    .replace(/\s*([/+\-])\s*/g, "$1")
    .split(/\s+/)
    .map((w) => (w in SUFFIX_MAP ? SUFFIX_MAP[w] : w))
    .filter(Boolean)
    .join(" ")
    .trim();
}

const tokens = (s) => s.split(/[\s/+\-]+/).filter(Boolean);

const INDEX = new Map(FOODS.map(([name, kcal, portion]) => [normName(name), { name, kcal, portion }]));

/**
 * Yemek adına göre tahmini kcal.
 * extraDb: menu.json'daki sitelerden toplanmış { "küçük harfli ad": kcal } sözlüğü.
 * Dönüş: { kcal, how: "db" | "site" | "keyword" | null }
 */
export function estimateKcal(name, extraDb = {}) {
  const raw = String(name).toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
  if (extraDb[raw]) return { kcal: extraDb[raw], how: "site" };
  const n = normName(name);
  if (!n) return { kcal: null, how: null };
  if (INDEX.has(n)) return { kcal: INDEX.get(n).kcal, how: "db" };

  // "Sade Poğaça+Bal+Tereyağ" → parçaların toplamı
  if (n.includes("+")) {
    const parts = n.split("+").map((p) => estimateKcal(p, extraDb));
    if (parts.every((p) => p.kcal != null)) {
      return { kcal: parts.reduce((t, p) => t + p.kcal, 0), how: parts.some((p) => p.how === "keyword") ? "keyword" : "db" };
    }
  }

  // Veritabanında, tüm kelimeleri adda geçen ve asıl yemeği (son kelime) aynı olan en uzun kayıt.
  // "Sebzeli Bahçıvan Kebap" → "Bahçıvan Kebap";  "Ekmek Arası Et Tantuni" ≠ "Ekmek"
  const nw = tokens(n);
  const words = new Set(nw);
  const head = nw[nw.length - 1];
  let best = null;
  for (const [key, food] of INDEX) {
    const kw = tokens(key);
    if (!kw.length) continue;
    const keyInName = kw[kw.length - 1] === head && kw.every((w) => words.has(w));
    const nameInKey = n.length >= 4 && nw.every((w) => kw.includes(w)) && kw[kw.length - 1] === head;
    if ((keyInName || nameInKey) && (!best || kw.length > best.len)) best = { len: kw.length, food };
  }
  if (best) return { kcal: best.food.kcal, how: "db" };

  // "Ayran/Meyve Suyu" gibi alternatiflerde ilk bulunan
  if (n.includes("/")) {
    for (const p of n.split("/")) {
      const e = estimateKcal(p, extraDb);
      if (e.kcal != null) return e;
    }
  }

  for (const [kw, kcal, wholeOnly] of KEYWORDS) {
    if (!wholeOnly && head.includes(kw)) return { kcal, how: "keyword" };
  }
  for (const [kw, kcal] of KEYWORDS) {
    if (words.has(kw) || (kw.length >= 5 && n.includes(kw))) return { kcal, how: "keyword" };
  }
  return { kcal: null, how: null };
}

/** Arama: ad içinde geçenler, başta eşleşenler önce. */
export function searchFoods(query, extraDb = {}, limit = 30) {
  const q = normName(query);
  if (!q) return [];
  const seen = new Set();
  const results = [];
  const push = (name, kcal, portion, rank) => {
    const k = normName(name);
    if (seen.has(k)) return;
    seen.add(k);
    results.push({ name, kcal, portion, rank });
  };
  for (const [name, kcal, portion] of FOODS) {
    const n = normName(name);
    if (n.includes(q)) push(name, kcal, portion, n.startsWith(q) ? 0 : 1);
  }
  for (const [n, kcal] of Object.entries(extraDb)) {
    if (n.includes(q)) push(titleCase(n), kcal, "yemekhane porsiyonu", n.startsWith(q) ? 0 : 1);
  }
  return results.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "tr")).slice(0, limit);
}

export function titleCase(s) {
  return String(s)
    .toLocaleLowerCase("tr-TR")
    .replace(/(^|[\s/(-])(\p{L})/gu, (_, p, c) => p + c.toLocaleUpperCase("tr-TR"));
}
