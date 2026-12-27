// Ambalajlı ürün araması testleri (sayfa metinleri gerçek sitelerden): node scripts/test-products.mjs
import { parseNutrition, saneNutrition, packageOf, productWords, cleanQuery, splitItems, productName, rankProducts } from "../js/products.js";

let fails = 0;
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) fails++; console.log(x === y ? "✓" : "✗ HATA:", m, x === y ? "" : `\n   ${x}\n   beklenen ${y}`); };

// besin tablosu biçimleri
const table = (kcal, kj, f, c, p) => `| Besin Değeri | 100 g / ml |\n| --- | --- |\n| Enerji (kcal) | ${kcal} |\n| Enerji (kJ) | ${kj} |\n| Yağ (g) | ${f} |\n| Doymuş yağ (g) | 1.9 |\n| Karbonhidrat (g) | ${c} |\n| Şeker (g) | 14.0 |\n| Protein (g) | ${p} |`;
eq(parseNutrition(table("543.0", "2269.7", "31.0", "58.0", "6.5")), { kcal: 543, p: 6.5, c: 58, f: 31, per100: true }, "Migros tablosu (doymuş yağ yağ sayılmaz)");
eq(parseNutrition(table("2168.0", "521.0", "32.0", "40.0", "13.0"))?.kcal, 521, "kcal ile kJ yer değiştirmişse düzeltilir");
eq(parseNutrition("Enerji (KJ/Kcal)\n135 / 32\nYağ (g)\n1,8\nDoymuş yağ (g)\n1,2\nKarbonhidrat (g)\n2,0\nProtein (g)\n2,0"), { kcal: 32, p: 2, c: 2, f: 1.8, per100: false }, "Sütaş: kJ/kcal birlikte, virgüllü");
eq(parseNutrition("100 g başına - Kalori: 503kcal | Yağ: 26,00g | Karb: 57,00g | Prot: 7,20g"), { kcal: 503, p: 7.2, c: 57, f: 26, per100: true }, "FatSecret özeti");
eq(parseNutrition("Enerji 2.272 kj (543 kcal) 100 g")?.kcal, 543, "kJ (kcal) biçimi");
eq(parseNutrition("Fiyat 24,95 TL, 40 g"), null, "Kalori yoksa null");

// doğrulama
eq(saneNutrition({ kcal: 543, p: 6.5, c: 58, f: 31 }), true, "Tutarlı değer");
eq(saneNutrition({ kcal: 9, p: 5.2, c: 6.5, f: 0.3 }), false, "9 kcal yazılmış protein süt elenir");
eq(saneNutrition({ kcal: 1970, p: 9, c: 60, f: 20 }), false, "900'den büyük kcal elenir");
eq(saneNutrition({ kcal: 372, p: 30, c: 40, f: 14 }), true, "Lifli/tatlandırıcılı bar elenmez");

// ad ve paket
eq(packageOf("Eti Lifalif Bar 3 x 35 G"), { servingG: 35, packageG: 105 }, "Çoklu paket");
eq([packageOf("Ayran 200\u00a0ml").packageG, packageOf("Süt 1 L").packageG, packageOf("Yoğurt 1,5 kg").packageG, packageOf("Albeni").packageG], [200, 1000, 1500, undefined], "Tek paket boyları");
eq(cleanQuery("2 tane Ülker Albeni yedim"), "Ülker Albeni", "Arama yazısı temizlenir");
eq(productWords("Sütaş ayran 200 ml"), ["sutas", "ayran"], "Boy sözcük sayılmaz");
eq(splitItems("1 albeni ve 200 ml ayran, 2 tane simit").length, 3, "Birden çok yiyecek");
eq(productName("- Anasayfa", "https://www.migros.com.tr/ulker-cikolatali-gofret-36-g-p-6d5ee4", "Sepetim\nÜlker Çikolatalı Gofret 36 G\nFiyat"), "Ülker Çikolatalı Gofret 36 G", "Başlık boşsa ad sayfadan");
eq(productName("Eti Karam Gurme Gofret Kalorisi ve Besin Bilgileri", "https://x"), "Eti Karam Gurme Gofret", "FatSecret başlığı sadeleşir");

// birleştirme
const P = (name, kcal, p, c, f, per100 = true, site = "x", trust = 2) => ({ name, kcal, p, c, f, per100, site, trust, ...packageOf(name) });
const r = rankProducts([
  P("Albeni", 506, 5.3, 62, 26, true, "Open Food Facts", 1), P("Ülker Albeni Büyük Boy 52 gr", 512, 5.6, 64, 26),
  P("Ülker Albeni 40 gr", 206, 2.2, 24.9, 10.8, false, "mopas.com.tr"), P("Ülker Halley", 440, 5, 65, 18), P("Albeni bozuk 40 g", 90, 5, 60, 26),
], "albeni");
const mopas = r.find((x) => x.site === "mopas.com.tr");
eq([mopas?.per100.kcal, mopas?.servingG], [515, 40], "Paket başı yazılmış değer 100 g'a çevrilir");
eq(r.map((x) => x.name).filter((n) => /Halley|bozuk/.test(n)), [], "Başka ürün ve tutarsız değer listede yok");
eq(rankProducts([P("Eti Karam Gurme 50 g", 268, null, null, null, false)], "eti karam"), [], "Ölçüsü belirsiz, doğrulanamayan değer atılır");
const a = rankProducts([P("Sütaş Ayran 1 L", 32, 2, 2, 1.8), P("Sütaş Ayran 200 ml", 32, 2, 2, 1.8)], "sütaş ayran 200 ml");
eq(a[0].name, "Sütaş Ayran 200 ml", "Yazılan boy öne geçer");

console.log(fails ? `\n${fails} test BAŞARISIZ` : "\nTüm testler geçti");
process.exit(fails ? 1 : 0);
