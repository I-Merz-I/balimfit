// SAÜ "merkez yemekhane" gruplaması testleri: node scripts/test-menu.mjs
import { groupMerkez, merkezName } from "../js/menu-groups.js";

let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? "✓" : "✗ HATA:", m); };
const names = (l) => l.map((x) => `${x.name}${x.group ? `#${x.group}` : ""}`).join(" | ");
const typical = (l) => { const seen = new Set(); let k = 0; for (const it of l) { if (it.extra || (it.group && seen.has(it.group))) continue; if (it.group) seen.add(it.group); k += it.kcal; } return k; };

// 14 Aralık: Etli Nohut ↔ Etsiz Nohut (ad benzerliği; aralarında başka yemek var)
const d14 = [
  { name: "Kırmızı Mercimek Çorba", kcal: 180 }, { name: "Etli Nohut", kcal: 339 }, { name: "Kıymalı Ispanak Graten", kcal: 285 },
  { name: "ETSİZ NOHUT (MERKEZ YEMEKHANEDE)", kcal: 290 }, { name: "Sade Pirinç Pilavı", kcal: 320 }, { name: "Ayran", kcal: 84 },
];
const g14 = groupMerkez(d14);
ok(names(g14) === "Kırmızı Mercimek Çorba | Etli Nohut#1 | Etsiz Nohut (merkez yemekhane)#1 | Kıymalı Ispanak Graten | Sade Pirinç Pilavı | Ayran", `14 Ara: ${names(g14)}`);
ok(typical(g14) === 1208, `14 Ara tipik tabak 1.208 (eskisi ${typical(d14)}): ${typical(g14)}`);
ok(d14[3].name.startsWith("ETSİZ") && !d14[1].group, "Girdi değiştirilmedi");

// 11 Aralık: Etsiz Bamya, adı benzemeyen ana yemekle (önceki yemek)
const d11 = [
  { name: "Tutmaç Çorba", kcal: 185 }, { name: "Sebzeli Bahçıvan Kebap", kcal: 299 }, { name: "ETSİZ BAMYA YEMEĞİ (MERKEZ YEMEKHANE)", kcal: 200 },
  { name: "tavuk külbastı", kcal: 360 }, { name: "Sade Pirinç Pilavı", kcal: 320 },
];
ok(names(groupMerkez(d11)).startsWith("Tutmaç Çorba | Sebzeli Bahçıvan Kebap#1 | Etsiz Bamya Yemeği (merkez yemekhane)#1 | tavuk külbastı"), `11 Ara: ${names(groupMerkez(d11))}`);

// 17 Aralık: kısaltılmış çorba adı ("Ezogelin Ç.") ana yemek sayılmaz
const d17 = [{ name: "Ezogelin Ç.", kcal: 160 }, { name: "Mevsim Balık ( Roka-soğan gar.)", kcal: 300 }, { name: "ETSİZ KAĞIT KEBABI (MERKEZ YEMEKHANEDE)", kcal: 250 }];
ok(names(groupMerkez(d17)) === "Ezogelin Ç. | Mevsim Balık ( Roka-soğan gar.)#1 | Etsiz Kağıt Kebabı (merkez yemekhane)#1", `17 Ara: ${names(groupMerkez(d17))}`);

// merkez yemeği yoksa aynı dizi; iki kez uygulamak aynı sonucu verir
const plain = [{ name: "A", kcal: 1 }];
ok(groupMerkez(plain) === plain, "Merkez yoksa liste aynen döner");
ok(names(groupMerkez(g14)) === names(g14), "İki kez uygulamak sonucu değiştirmez");
// mevcut gruplar korunur, yeni grup numarası çakışmaz
const withGroups = [{ name: "X Çorba", kcal: 1, group: 1 }, { name: "Y Çorba", kcal: 1, group: 1 }, { name: "Etli Kuru Fasulye", kcal: 300 }, { name: "ETSİZ KURU FASULYE (MERKEZ YEMEKHANEDE)", kcal: 250 }];
ok(names(groupMerkez(withGroups)) === "X Çorba#1 | Y Çorba#1 | Etli Kuru Fasulye#2 | Etsiz Kuru Fasulye (merkez yemekhane)#2", `Grup numarası: ${names(groupMerkez(withGroups))}`);
ok(merkezName("Etsiz Nohut (merkez yemekhane)") === "Etsiz Nohut (merkez yemekhane)", "Ad sadeleştirme tekrarlanınca aynı");

console.log(fails ? `\n${fails} test BAŞARISIZ` : "\nTüm testler geçti");
process.exit(fails ? 1 : 0);
