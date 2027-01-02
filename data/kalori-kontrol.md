# Kalori kontrol raporu

Oluşturma: 2027-01-02 — `node scripts/build-food-db.mjs`

## Özet
- Toplam **1173** yemek (SAÜ 677, KYK 496); sitede kalorisi olan: **705**.
- Doğrulandı (site değeri hesapla ±%25 uyumlu): **494**
- Şüpheli (fark %25–60, hesaplanan kullanıldı): **176**
- Düzeltildi (fark > %60 veya açık hata): **34**
- Sitede değer yok, hesaplandı: **467**
- Elle düzeltilen: **0** · Bilinmeyen: **2**

## Nasıl hesaplandı
- Her yemek için standart tarife göre pişmiş yemeğin 100 gramındaki kalori/protein/karbonhidrat/yağ
  (`scripts/lib/nutrition.mjs`) × porsiyon gramı.
- **Porsiyon:** KYK'nın resmi gramaj listesi (GSB, 2026-2027: çorba 250 g, pirinç pilavı 150 g, bulgur 200 g,
  makarna 200 g, sebze/baklagil 200 g, et/tavuk 250 g, ızgara köfte/tavuk 200 g, salata 150 g, yoğurt 120 g,
  baklava 100 g, sütlü tatlı 150 g, ekmek 80 g…). KYK yemeklerinde porsiyon, kepce'nin verdiği kategoriye göre
  doğrudan listeden alınır. SAÜ için aynı porsiyonlardan başlanıp SAÜ verisine göre kalibre edildi (aşağıda).
- "A + B" birleşimlerinde ve parantez içi garnitürlerde yan ürün küçük porsiyonla eklenir
  (patates/püre/sebze 100 g, salata 50–60 g, ezme 50 g, lavaş 60 g…).
- **SAÜ porsiyonu:** SAÜ resmi gramaj yayımlamıyor. Sitedeki değerleri kendi porsiyonlarıyla hesaplanmış; bu yüzden
  yemek türü başına "site ÷ hesap" oranının ortancası SAÜ porsiyon katsayısı olarak kullanıldı (en az 4 örnek;
  0,6–1,6 arası). Ortanca tek tek hatalı değerlerden etkilenmez; hatalılar aşağıda yine yakalanır.

  | Tür | Örnek | Ortanca oran | Kullanılan |
  |---|---|---|---|
  | corba | 49 | 1.1 | 1.1 |
  | sebze | 35 | 1.46 | 1.46 |
  | tavuk | 21 | 0.96 | 0.96 |
  | et | 19 | 0.92 | 0.92 |
  | sulu | 13 | 0.87 | 0.87 |
  | pirinc | 13 | 1.29 | 1.29 |
  | baklagil | 10 | 1.21 | 1.21 |
  | sabit | 9 | 1.13 | 1 |
  | makarna | 9 | 0.97 | 0.97 |
  | kofte | 7 | 0.86 | 0.86 |
  | salata1 | 6 | 1.38 | 1.38 |
  | hamurtatli | 6 | 1.06 | 1.06 |
  | meyve | 5 | 1.02 | 1.02 |
  | baklava | 5 | 1.08 | 1.08 |
  | balik | 5 | 1.11 | 1.11 |
  | icecek | 4 | 1.11 | 1.11 |
  | kizartma | 4 | 1.76 | 1.6 |
  | dolma | 3 | 1.45 | 1 |
  | bulgur | 3 | 1.21 | 1 |
  | cacik | 3 | 1.47 | 1 |
  | borek | 3 | 1.27 | 1 |
  | manti | 3 | 0.75 | 1 |
  | komposto | 2 | 1.5 | 1 |
  | yogurt | 2 | 2.22 | 1 |
  | patates | 2 | 1.42 | 1 |
  | sutlu | 2 | 1.84 | 1 |
  | firinmakarna | 1 | 1.29 | 1 |
  | asure | 1 | 1.48 | 1 |
  | kahvaltihelva | 1 | 1.8 | 1 |
  | helva | 1 | 1.26 | 1 |
  | tursu | 1 | 3.33 | 1 |
  | tavukdoner | 1 | 1.1 | 1 |
  | doner | 1 | 0.95 | 1 |
  | meyvelitatli | 1 | 1.59 | 1 |
  | tavukizgara | 1 | 1.02 | 1 |
  | ciger | 1 | 0.83 | 1 |
- SAÜ'de yalnızca diyet menüsünde çıkan yemekler ×0.8 (sitedeki diyet değerleri normalin %15–25 altında).
- Site değeri seçildiğinde makrolar o kaloriye orantılanır.
- Hiçbir değer kesin değildir; kepçe farkı tek başına ±%20 değiştirir.

## Düzeltilenler
| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |
|---|---|---|---|---|---|---|---|
| SAU | hindi külbastı (marul, havuç) | 3360 | 347 | **347** | +868% | hindi külbastı 200g=330 + marul (yan) 30g=5 + havuç (yan) 30g=12 | sitede yazım hatası |
| SAU | Karışık Turşu | 40 | 12 | **12** | +233% | karışık turşu 80g=12 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Yoğurt *(diyet)* | 164 | 60 | **60** | +173% | yoğurt 120g=74 + ×0.8 (diyet) | site değeri standart porsiyonla uyuşmuyor |
| KYK | Simit + Sürülebilir Çikolata | 408 | 163 | **163** | +150% | simit 20g=55 + sürülebilir çikolata (yan) 20g=108 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Yoğurt | 164 | 74 | **74** | +122% | yoğurt 120g=74 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Yoğ. Karnabahar *(diyet)* | 330 | 152 | **152** | +117% | karnabahar 200g=130 + ×1.17 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| KYK | Tel Şehriye Çorbası | 227 | 113 | **113** | +101% | tel şehriye çorba 250g=113 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Yenidünya- Can Eriği | 125 | 65 | **65** | +92% | ortalama 150g=65 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Yoğ. Semizotu *(diyet)* | 125 | 66 | **66** | +89% | yoğurtlu semizotu 150g=83 + ×0.8 (diyet) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Çoban Kavurma *(diyet)* | 485 | 258 | **258** | +88% | çoban kavurma 250g=350 + ×0.74 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Soğuk ayran aşı çorba *(diyet)* | 13 | 110 | **110** | -88% | soğuk ayran aşı çorba 250g=125 + ×0.88 (diyet, SAÜ porsiyon) | sitedeki değer imkânsız derecede düşük |
| SAU | Kıymalı Biber Dolma | 463 | 250 | **250** | +85% | kıymalı biber dolma 200g=250 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Hindi Haşlama *(diyet)* | 461 | 250 | **250** | +84% | hindi haşlama 250g=325 + ×0.77 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Kakaolu Puding | 386 | 210 | **210** | +84% | kakaolu puding 150g=210 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Beyaz Lahana Salatası | 150 | 83 | **83** | +81% | beyaz lahana salata 150g=60 + ×1.38 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Tahin Helva | 361 | 200 | **200** | +81% | tahin helva 40g=200 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Fırın Hindi | 634 | 360 | **360** | +76% | fırın hindi 250g=375 + ×0.96 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| KYK | Karışık Turşu | 29 / 12 | 12 | **12** | +75% | karışık turşu 80g=12 | sitedeki değer imkânsız derecede düşük |
| SAU | Mevsim Balık | 545 | 316 | **316** | +72% | mevsim balık 150g=285 + ×1.11 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Patlıcan Salata *(diyet)* | 110 | 64 | **64** | +72% | patlıcan salata 100g=80 + ×0.8 (diyet) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Sebzeli Hindi Biftek *(diyet)* | 461 | 269 | **269** | +71% | sebzeli hindi biftek 250g=350 + ×0.77 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Sebzeli Tavuk *(diyet)* | 378 | 221 | **221** | +71% | sebzeli tavuk 250g=288 + ×0.77 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| KYK | Sebzeli Tavuk Şiş | 500 | 300 | **300** | +67% | sebzeli tavuk şiş 200g=300 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Şeftali | 110 | 66 | **66** | +67% | şeftali 170g=66 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Gar. Tavuk Döner | 172 | 510 | **510** | -66% | tavuk döner 200g=380 + garnitür (yan) 100g=130 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Tavuk Pirzola | 180 | 504 | **504** | -64% | tavuk pirzola 250g=525 + ×0.96 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| KYK | Pankek + Sürülebilir Çikolata | 318 | 867 | **867** | -63% | pankek 330g=759 + sürülebilir çikolata (yan) 20g=108 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Mevsim Balık *(diyet)* | 412 | 253 | **253** | +63% | mevsim balık 150g=285 + ×0.89 (diyet, SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Sütlaç | 318 | 195 | **195** | +63% | sütlaç 150g=195 | site değeri standart porsiyonla uyuşmuyor |
| SAU | Tavuk kızartma (Patates kızartma) | 320 | 835 | **835** | -62% | tavuk kızartma 250g=600 + patates kızartma (yan) 100g=270 + ×0.96 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | İmam Bayıldı | 135 | 350 | **350** | -61% | imam bayıldı 200g=240 + ×1.46 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Patates Oturtma | 588 | 365 | **365** | +61% | patates oturtma 200g=250 + ×1.46 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Hindi Biftek *(diyet)* | 410 | 256 | **256** | +60% | hindi biftek 200g=320 + ×0.8 (diyet) | site değeri standart porsiyonla uyuşmuyor |
| SAU | Tel Şehriye Çorba | 199 | 124 | **124** | +60% | tel şehriye çorba 250g=113 + ×1.1 (SAÜ porsiyon) | site değeri standart porsiyonla uyuşmuyor |

## Şüpheliler
| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |
|---|---|---|---|---|---|---|---|
| KYK | Tahin Helvası | 200 | 500 | **500** | -60% | tahin helva 100g=500 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Cevizli Kabak Tatlısı | 550 | 345 | **345** | +59% | cevizli kabak tatlı 150g=345 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Kızartma(elma dilim patates) | 320 | 768 | **768** | -58% | tavuk kızartma 250g=600 + elma dilim patates (yan) 100g=200 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Dondurma | 85 | 200 | **200** | -57% | dondurma 100g=200 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y.Kereviz *(diyet)* | 70 | 164 | **164** | -57% | zeytinyağlı kereviz 200g=140 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Patates Kroket + Soğan Halkası | 120 | 270 | **270** | -56% | patates kroket 60g=138 + soğan halka 40g=132 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Külbastı | 560 | 360 | **360** | +56% | tavuk külbastı 200g=360 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Şinitzel | 760 | 490 | **490** | +55% | tavuk şinitzel 200g=490 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Yoğurtlu Semizotu Salata *(diyet)* | 102 | 66 | **66** | +55% | yoğurtlu semizotu salata 150g=83 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Kızartma (Garnitür) | 320 | 701 | **701** | -54% | tavuk kızartma 250g=600 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Şinitsel (Pat.Kız.) | 349 | 760 | **760** | -54% | tavuk şinitzel 200g=490 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y. Karnıbahar *(diyet)* | 70 | 152 | **152** | -54% | zeytinyağlı karnabahar 200g=130 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kaşarlı Köfte + Elma Dilim Patates | 340 | 720 | **720** | -53% | kaşarlı köfte 200g=520 + elma dilim patates (yan) 100g=200 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Tantuni + Lavaş + Patates Kızartması + Turşu + Söğüş | 393 | 831 | **831** | -53% | tavuk tantuni 200g=370 + lavaş (yan) 60g=168 + patates kızartma (yan) 100g=270 + turşu (yan) 30g=5 + söğüş (yan) 100g=18 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Sandal Sefası | 180 | 380 | **380** | -53% | sandal sefası 200g=260 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Tantuni + Lavaş + Turşu + Patates Kızartması | 393 | 813 | **813** | -52% | tavuk tantuni 200g=370 + lavaş (yan) 60g=168 + turşu (yan) 30g=5 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Üzüm Hoşafı- Kuru Ekmek | 147 | 304 | **304** | -52% | üzüm hoşaf 200g=190 + kuru ekmek 30g=114 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Piliç Pirzola Garnitürlü | 310 | 629 | **629** | -51% | piliç pirzola 250g=525 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Fırında Palamut + Fırın Domates + Biber | 308 | 206 | **206** | +50% | fırında palamut 100g=190 + fırın domates (yan) 30g=12 + biber (yan) 20g=4 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Şinitzel + Yeşil Salata | 760 | 508 | **508** | +50% | tavuk şinitzel 200g=490 + yeşil salata garnitür (yan) 50g=18 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Muz | 160 | 107 | **107** | +50% | muz 120g=107 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Vişne Kompostosu | 255 | 170 | **170** | +50% | vişne komposto 200g=170 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Arnavut Ciğeri (Garnitür ) | 331 | 643 | **643** | -49% | arnavut ciğer 250g=513 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y. Bamya *(diyet)* | 90 | 175 | **175** | -49% | zeytinyağlı bamya 200g=150 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Karnabahar Köftesi | 192 | 130 | **130** | +48% | karnabahar 200g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Simit | 408 | 275 | **275** | +48% | simit 100g=275 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Aşure | 332 | 225 | **225** | +48% | aşure 150g=225 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Gar.Izgara Tavuk *(diyet)* | 190 | 368 | **368** | -48% | ızgara tavuk 200g=330 + garnitür (yan) 100g=130 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Gar.Tav.Şinitzel | 320 | 620 | **620** | -48% | tavuk şinitzel 200g=490 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Şinitzel (Garnitürlü) | 320 | 620 | **620** | -48% | tavuk şinitzel 200g=490 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y. Taze Fasulye *(diyet)* | 86 | 164 | **164** | -48% | zeytinyağlı taze fasulye 200g=140 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Zerdeçallı Tavuk Kavurma (patates kızartma) | 335 | 643 | **643** | -48% | zerdeçallı tavuk kavurma 250g=400 + patates kızartma (yan) 100g=270 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Cacık | 110 | 75 | **75** | +47% | cacık 150g=75 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Yoğurtlu Semizotu Salatası | 122 | 83 | **83** | +47% | yoğurtlu semizotu salata 150g=83 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kaşarlı Köfte + Patates Püresi | 340 | 630 | **630** | -46% | kaşarlı köfte 200g=520 + patates püre (yan) 100g=110 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Baget | 638 | 438 | **438** | +46% | tavuk baget 250g=438 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Külbastı + Köz Biber Domates | 560 | 384 | **384** | +46% | tavuk külbastı 200g=360 + köz biber domates (yan) 60g=24 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Külbastı + Közlenmiş Domates Biber | 560 | 384 | **384** | +46% | tavuk külbastı 200g=360 + közlenmiş domates biber (yan) 60g=24 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Karnabahar Kızrt.(Yoğ.Sos) | 250 | 467 | **467** | -46% | karnabahar kızartma 200g=290 + yoğurt sos (yan) 50g=30 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Mezgit Buğlama *(diyet)* | 205 | 140 | **140** | +46% | mezgit buğlama 150g=158 + ×0.89 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Fırında Palamut + Soğan Piyazı | 308 | 213 | **213** | +45% | fırında palamut 100g=190 + soğan piyaz (yan) 50g=23 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Etli Biber Dolma | 362 | 250 | **250** | +45% | etli biber dolma 200g=250 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırında Mezgit | 290 | 200 | **200** | +45% | fırında mezgit 150g=180 + ×1.11 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Izagara *(diyet)* | 384 | 264 | **264** | +45% | tavuk ızgara 200g=330 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Terbiyeli Köfte | 378 | 261 | **261** | +45% | terbiyeli köfte 250g=300 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırın Tavuk Baget(Patates Kızartma) | 382 | 679 | **679** | -44% | fırın tavuk baget 250g=438 + patates kızartma (yan) 100g=270 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Gar.Tavuk Şinitzel | 349 | 620 | **620** | -44% | tavuk şinitzel 200g=490 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Hindi Sote | 160 | 288 | **288** | -44% | hindi sote 250g=300 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kavun | 122 | 85 | **85** | +44% | kavun 250g=85 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kuru Köfte(Parmak Patates) | 370 | 662 | **662** | -44% | kuru köfte 200g=500 + parmak patates (yan) 100g=270 + ×0.86 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | tavuk döner (elma dilim patates) | 325 | 580 | **580** | -44% | tavuk döner 200g=380 + elma dilim patates (yan) 100g=200 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Ekşili Köfte | 389 | 272 | **272** | +43% | ekşili köfte 250g=313 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Pirzola (Elma Dilim Patates Kızartma) | 395 | 696 | **696** | -43% | tavuk pirzola 250g=525 + elma dilim patates (yan) 100g=200 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Piliç Roti | 675 | 475 | **475** | +42% | piliç roti 250g=475 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırın Somon (Patates Kızartması) | 375 | 649 | **649** | -42% | fırın somon 150g=315 + patates kızartma (yan) 100g=270 + ×1.11 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kabak Dolma *(diyet)* | 250 | 176 | **176** | +42% | kabak dolma 200g=220 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Patates Salatası | 245 | 173 | **173** | +42% | patates salata 150g=173 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Revani | 450 | 318 | **318** | +42% | revani 100g=300 + ×1.06 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Şinitsel (Acı Ezmeli) | 305 | 525 | **525** | -42% | tavuk şinitzel 200g=490 + ezme (yan) 50g=35 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Zyt. Patlıcan *(diyet)* | 150 | 257 | **257** | -42% | zeytinyağlı patlıcan 200g=220 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Hindi Biftek *(diyet)* | 360 | 256 | **256** | +41% | hindi biftek 200g=320 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kabak Musakka *(diyet)* | 123 | 210 | **210** | -41% | kabak musakka 200g=180 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Meyve | 56 | 95 | **95** | -41% | meyve 170g=94 + ×1.02 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Nugget (Gar) | 305 | 520 | **520** | -41% | tavuk nugget 200g=520 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y.Ispanak *(diyet)* | 90 | 152 | **152** | -41% | zeytinyağlı ıspanak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kırmızı Lahana Havuç Salata | 50 | 83 | **83** | -40% | kırmızı lahana havuç salata 150g=60 + ×1.38 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kıymalı Ispanak | 131 | 219 | **219** | -40% | kıymalı ıspanak 200g=150 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırında tavuk Baget (garnitür) | 335 | 545 | **545** | -39% | fırında tavuk baget 250g=438 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Izgara Biftek *(diyet)* | 320 | 230 | **230** | +39% | ızgara biftek 160g=288 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Makarna *(diyet)* | 324 | 233 | **233** | +39% | makarna 200g=300 + ×0.78 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırında Uskumru (Garnitürlü) | 305 | 494 | **494** | -38% | fırında uskumru 150g=315 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Hindi Külbastı (elma dilim patates) | 330 | 530 | **530** | -38% | hindi külbastı 200g=330 + elma dilim patates (yan) 100g=200 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Ispanaklı Patates Çorba | 190 | 138 | **138** | +38% | ıspanaklı patates çorba 250g=125 + ×1.1 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | İzmir Köfte | 190 | 305 | **305** | -38% | izmir köfte 250g=350 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kıymalı Yumurta | 315 | 511 | **511** | -38% | kıymalı yumurta 200g=350 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Hamburger + Patates Kızartması + Ketçap + Mayonez | 600 | 949 | **949** | -37% | tavuk hamburger 250g=600 + patates kızartma (yan) 100g=270 + ketçap (yan) 10g=11 + mayonez (yan) 10g=68 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | But tavuk şiş (Elma dilim patates) | 370 | 590 | **590** | -37% | but tavuk şiş 200g=390 + elma dilim patates (yan) 100g=200 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kıy.Ispanak *(diyet)* | 240 | 175 | **175** | +37% | kıymalı ıspanak 200g=150 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kiraz | 60 | 95 | **95** | -37% | kiraz 150g=95 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Yoğurtlu Mantı | 260 | 413 | **413** | -37% | yoğurtlu mantı 250g=413 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Taco + Patates Kızartması | 488 | 758 | **758** | -36% | tavuk taco 250g=488 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | tavuk Cordon Bleu (Ezme) | 341 | 535 | **535** | -36% | tavuk cordon bleu 200g=500 + ezme (yan) 50g=35 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Turuncu Çorba *(diyet)* | 165 | 121 | **121** | +36% | turuncu çorba 250g=138 + ×0.88 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Yoğ. Karnabahar Kız. | 251 | 394 | **394** | -36% | yoğurtlu karnabahar kızartma 200g=270 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kaşarlı Köfte | 340 | 520 | **520** | -35% | kaşarlı köfte 200g=520 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Patates Kızartması + Ketçap + Mayonez | 300 / 315 / 330 | 484 | **484** | -35% | patates kızartma 150g=405 + ketçap (yan) 10g=11 + mayonez (yan) 10g=68 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Kalamar | 812 | 600 | **600** | +35% | tavuk kalamar 250g=600 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Tantuni + Sandviç Ekmeği + Sebze Söğüş | 393 | 604 | **604** | -35% | tavuk tantuni 200g=370 + sandviç ekmek (yan) 80g=216 + söğüş (yan) 100g=18 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Etli Yaz Türlüsü *(diyet)* | 283 | 210 | **210** | +35% | etli yaz türlü 200g=180 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kuru Köfte/Garnitür | 350 | 542 | **542** | -35% | kuru köfte 200g=500 + garnitür (yan) 100g=130 + ×0.86 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Şehriye Pilavı | 430 | 319 | **319** | +35% | şehriye pilav 150g=248 + ×1.29 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Pirzola (Garnitür) | 410 | 629 | **629** | -35% | tavuk pirzola 250g=525 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Şiş *(diyet)* | 366 | 272 | **272** | +35% | tavuk şiş 200g=340 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Yeşil Mercimek Çorba *(diyet)* | 202 | 150 | **150** | +35% | yeşil mercimek çorba 250g=170 + ×0.88 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Cevizli Baklava | 285 | 430 | **430** | -34% | cevizli baklava 100g=430 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Garnitürlü Pirinç Pilavı | 248 | 378 | **378** | -34% | pirinç pilav 150g=248 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırında Tavuk But (elma dilim patates) | 430 | 648 | **648** | -34% | fırında tavuk but 250g=475 + elma dilim patates (yan) 100g=200 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Sebzeli Makarna *(diyet)* | 290 | 217 | **217** | +34% | sebzeli makarna 200g=280 + ×0.78 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Cacık | 100 | 75 | **75** | +33% | cacık 150g=75 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Etli Türlü | 349 | 263 | **263** | +33% | etli türlü 200g=180 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Sade Poğaça + Bal + Tereyağ | 288 | 421 | **421** | -32% | sade poğaça 80g=288 + bal (yan) 20g=61 + tereyağı (yan) 10g=72 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Külbastı + Fırında Karışık Sebze | 560 | 425 | **425** | +32% | tavuk külbastı 200g=360 + fırında karışık sebze (yan) 100g=65 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Külbastı + Fırında Sebze | 560 | 425 | **425** | +32% | tavuk külbastı 200g=360 + fırında sebze (yan) 100g=65 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Acılı Köylü Çorba | 200 | 151 | **151** | +32% | acılı köylü çorba 250g=138 + ×1.1 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Cacık | 120 / 75 | 75 | **75** | +31% | cacık 150g=75 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Hamburger + Patates Kızartması | 600 | 870 | **870** | -31% | tavuk hamburger 250g=600 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Köfte + Patates Kızartması | 460 | 670 | **670** | -31% | tavuk köfte 200g=400 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırında Tavuk But (Garnitür) | 400 | 581 | **581** | -31% | fırında tavuk but 250g=475 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Köylü Çorba | 198 | 151 | **151** | +31% | köylü çorba 250g=138 + ×1.1 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Rosto Köfte | 270 | 392 | **392** | -31% | rosto köfte 250g=450 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | tavuk şinitzel (marul, havuç) | 350 | 507 | **507** | -31% | tavuk şinitzel 200g=490 + marul (yan) 30g=5 + havuç (yan) 30g=12 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Fırında Palamut + Karışık Sebze | 308 | 440 | **440** | -30% | fırında palamut 200g=380 + karışık sebze (yan) 100g=60 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Gavurdağı Salata | 65 / 165 | 165 | **165** | -30% | gavurdağı salata 150g=165 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Tantuni + Lavaş + Turşu + Söğüş | 393 | 561 | **561** | -30% | tavuk tantuni 200g=370 + lavaş (yan) 60g=168 + turşu (yan) 30g=5 + söğüş (yan) 100g=18 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Tantuni + Soğan Piyazı + Lavaş | 393 | 561 | **561** | -30% | tavuk tantuni 200g=370 + soğan piyaz (yan) 50g=23 + lavaş (yan) 60g=168 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Gar. Tavuk Şiş | 330 | 470 | **470** | -30% | tavuk şiş 200g=340 + garnitür (yan) 100g=130 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Patatesli Kol Böreği | 420 | 324 | **324** | +30% | börek 120g=324 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Pür.Rosto Köfte | 340 | 487 | **487** | -30% | rosto köfte 250g=450 + patates püre (yan) 100g=110 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Sebzeli Tavuk | 360 | 276 | **276** | +30% | sebzeli tavuk 250g=288 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Soslu Boncuk Makarna | 378 | 291 | **291** | +30% | boncuk makarna 200g=300 + ×0.97 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Zey.Yağ. Brokoli | 133 | 190 | **190** | -30% | zeytinyağlı brokoli 200g=130 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Havuç Tarator | 150 / 95 | 95 | **95** | +29% | havuç tarator 100g=95 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Pankek + Reçel | 318 | 246 | **246** | +29% | pankek 85g=196 + reçel (yan) 20g=50 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Fajita + Fırında Elma Dilim Patates | 425 | 600 | **600** | -29% | tavuk fajita 250g=425 + fırında elma dilim patates (yan) 100g=175 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Balık Izgara *(diyet)* | 310 | 240 | **240** | +29% | balık ızgara 150g=270 + ×0.89 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Elma | 116 | 90 | **90** | +29% | elma 170g=88 + ×1.02 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Fırın Makarna | 339 | 263 | **263** | +29% | fırın makarna 150g=263 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Izgara Köfte *(diyet)* | 235 | 330 | **330** | -29% | ızgara köfte 200g=480 + ×0.69 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Mezgit Tava (Garnitür) | 340 | 477 | **477** | -29% | mezgit tava 150g=300 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Pür.Ros.Köfte | 348 | 487 | **487** | -29% | rosto köfte 250g=450 + patates püre (yan) 100g=110 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Cordon Bleu (MARUL HAVUÇ) | 365 | 515 | **515** | -29% | tavuk cordon bleu 200g=500 + marul havuç (yan) 60g=15 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk cordon bleu (marul/havuç) | 365 | 517 | **517** | -29% | tavuk cordon bleu 200g=500 + marul (yan) 30g=5 + havuç (yan) 30g=12 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Sote | 212 | 300 | **300** | -29% | tavuk sote 250g=313 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Çoban Kavurma + Patates Püresi | 330 / 330 | 460 | **460** | -28% | çoban kavurma 250g=350 + patates püre (yan) 100g=110 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Karnabahar Kızartma | 370 | 290 | **290** | +28% | karnabahar kızartma 200g=290 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Karnabahar Kızartması | 370 | 290 | **290** | +28% | karnabahar kızartma 200g=290 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Patates Salatası | 173 / 271 | 173 | **173** | +28% | patates salata 150g=173 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Püreli Çoban Kavurma | 330 / 330 | 460 | **460** | -28% | çoban kavurma 250g=350 + patates püre (yan) 100g=110 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Etli Kış Türlüsü | 345 | 269 | **269** | +28% | etli kış türlü 200g=184 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Patates Salata | 222 | 173 | **173** | +28% | patates salata 150g=173 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Soslu Büftek *(diyet)* | 390 | 304 | **304** | +28% | soslu biftek 250g=413 + ×0.74 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Izgara *(diyet)* | 190 | 264 | **264** | -28% | tavuk ızgara 200g=330 + ×0.8 (diyet) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Z.Y. Enginar *(diyet)* | 135 | 187 | **187** | -28% | zeytinyağlı enginar 200g=160 + ×1.17 (diyet, SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Mahluta Çorbası | 250 / 163 | 163 | **163** | +27% | mahluta çorba 250g=163 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Cevizli Erişte | 285 | 388 | **388** | -27% | cevizli erişte 200g=400 + ×0.97 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Domates Ç. | 175 | 138 | **138** | +27% | domates çorba 250g=125 + ×1.1 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Hasanpaşa Köfte | 270 | 370 | **370** | -27% | hasanpaşa köfte 250g=425 + ×0.87 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Patates Musakka | 254 | 350 | **350** | -27% | patates musakka 200g=240 + ×1.46 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Peynirli Su Böreği | 380 | 300 | **300** | +27% | peynirli su börek 120g=300 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Sebze Çorba | 140 | 110 | **110** | +27% | sebze çorba 250g=100 + ×1.1 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Tavuk Şiş (Patates Kızartması) | 445 | 610 | **610** | -27% | tavuk şiş 200g=340 + patates kızartma (yan) 100g=270 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Piliç Roti + Karışık Sebze | 675 | 535 | **535** | +26% | piliç roti 250g=475 + karışık sebze (yan) 100g=60 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Gar. Fırın Köfte | 348 | 473 | **473** | -26% | fırın köfte 200g=420 + garnitür (yan) 100g=130 + ×0.86 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | İrmik Helvası | 415 | 330 | **330** | +26% | irmik helva 100g=330 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kadınbudu Köfte (Garnitürlü) | 373 | 507 | **507** | -26% | kadınbudu köfte 200g=460 + garnitür (yan) 100g=130 + ×0.86 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Köri Soslu Tavuk Kavurma | 285 | 384 | **384** | -26% | köri soslu tavuk kavurma 250g=400 + ×0.96 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Kuru Köfte (ezme) | 340 | 460 | **460** | -26% | kuru köfte 200g=500 + ezme (yan) 50g=35 + ×0.86 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Karışık Salata | 60 / 40 | 40 | **40** | +25% | karışık salata 100g=40 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Sucuklu Omlet | 175 / 345 | 345 | **345** | -25% | sucuklu omlet 150g=345 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| SAU | Etli Nohut | 253 | 339 | **339** | -25% | etli nohut 200g=280 + ×1.21 (SAÜ porsiyon) | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Domates Çorbası | 75 / 125 | 125 | **125** | -20% | domates çorba 250g=125 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Domates Soslu Spagetti | 178 / 300 | 300 | **300** | -20% | domates soslu spagetti 200g=300 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Çorbası | 75 / 125 | 125 | **125** | -20% | tavuk çorba 250g=125 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Taze Fasulye Yemeği | 96 / 150 | 150 | **150** | -18% | taze fasulye 200g=150 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Çikolatalı Muzlu Yaş Pasta | 460 / 348 | 348 | **348** | +16% | çikolatalı muzlu yaş pasta 120g=348 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuklu Sultan Kebabı | 310 / 450 | 450 | **450** | -16% | tavuklu sultan kebap 250g=450 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Ezogelin Çorbası | 114 / 163 | 163 | **163** | -15% | ezogelin çorba 250g=163 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kaşarlı Omlet | 224 / 323 | 323 | **323** | -15% | kaşarlı omlet 150g=323 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kuru Dolma | 198 / 280 | 280 | **280** | -15% | kuru dolma 200g=280 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Kaşarlı Mantar | 186 / 260 | 260 | **260** | -14% | kaşarlı mantar 200g=260 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | İzmir Köfte | 260 / 350 | 350 | **350** | -13% | izmir köfte 250g=350 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Karışık Pizza | 280 / 383 | 383 | **383** | -13% | karışık pizza 150g=383 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Muzlu Magnolya | 250 / 338 | 338 | **338** | -13% | muzlu magnolya 150g=338 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Peynirli Omlet | 224 / 300 | 300 | **300** | -13% | peynirli omlet 150g=300 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Tavuk Kavurma | 310 / 425 | 425 | **425** | -13% | tavuk kavurma 250g=425 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |
| KYK | Yoğurt Çorbası | 174 / 138 | 138 | **138** | +13% | yoğurt çorba 250g=138 | site değeri %25'ten fazla farklı; hesaplanan kullanıldı |

## Doğrulananlar
| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |
|---|---|---|---|---|---|---|---|
| KYK | Acılı Ezme | 70 | 70 | **70** | 0% | acılı ezme 100g=70 |  |
| SAU | Adana Çorba | 165 | 165 | **165** | 0% | adana çorba 250g=150 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Adana Çorba | 165 | 165 | **165** | 0% | adana çorba 250g=150 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Akdeniz Salatası | 95 | 95 | **95** | 0% | akdeniz salata 100g=95 |  |
| SAU | Alaca Çorba | 180 | 165 | **180** | +9% | alaca çorba 250g=150 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Alaca Çorba | 135 | 165 | **135** | -18% | alaca çorba 250g=150 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Ali Nazik Kebabı | 400 | 400 | **400** | 0% | ali nazik kebap 250g=400 |  |
| KYK | Anadolu Çorbası | 150 | 150 | **150** | 0% | anadolu çorba 250g=150 |  |
| SAU | Antep Çorba | 120 | 151 | **120** | -21% | antep çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Antep Çorba | 120 | 151 | **120** | -21% | antep çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Antep Tava | 525 | 525 | **525** | 0% | antep tava 250g=525 |  |
| KYK | Arap Tava | 328 | 328 | **328** | 0% | arap tava 250g=328 |  |
| SAU | Armut | 78 | 99 | **78** | -21% | armut 170g=97 + ×1.02 (SAÜ porsiyon) |  |
| KYK | Arnavut Ciğer + Küp Patates Kızartması | 600 | 578 | **600** | +4% | arnavut ciğer 150g=308 + küp patates kızartma (yan) 100g=270 |  |
| KYK | Arnavut Ciğer + Küp Patates Kızartması + Maydanozlu Soğan | 600 | 600 | **600** | 0% | arnavut ciğer 150g=308 + küp patates kızartma (yan) 100g=270 + maydanozlu soğan (yan) 50g=23 |  |
| KYK | Arnavut Ciğer + Küp Patates Kızartması + Sumaklı Soğan | 600 | 600 | **600** | 0% | arnavut ciğer 150g=308 + küp patates kızartma (yan) 100g=270 + sumaklı soğan (yan) 50g=23 |  |
| SAU | Arnavut Ciğeri | 427 | 513 | **427** | -17% | arnavut ciğer 250g=513 |  |
| SAU | Arnavut Ciğeri (Marul,Havuç) | 435 | 529 | **435** | -18% | arnavut ciğer 250g=513 + marul (yan) 30g=5 + havuç (yan) 30g=12 |  |
| KYK | Arnavut Ciğeri + Küp Patates Kızartması | 600 | 783 | **600** | -23% | arnavut ciğer 250g=513 + küp patates kızartma (yan) 100g=270 |  |
| SAU | Arp.Şehriyeli Pilav | 340 | 319 | **340** | +7% | arpa şehriyeli pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Arpa Şehriye Çorba | 123 | 124 | **123** | -1% | şehriye çorba 250g=113 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Arpa Şehriye Çorbası | 123 | 113 | **123** | +9% | şehriye çorba 250g=113 |  |
| KYK | Arpa Şehriyeli Pirinç Pilavı | 260 / 260 | 248 | **260** | +5% | arpa şehriyeli pirinç pilav 150g=248 |  |
| KYK | Arpa Şehriyeli Tavuk Çorbası | 125 | 125 | **125** | 0% | tavuk çorba 250g=125 |  |
| KYK | Ayran | 74 / 74 | 76 | **74** | -3% | ayran 200g=76 |  |
| SAU | Ayran | 84 | 84 | **84** | 0% | ayran 200g=76 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Ayran | 100 | 84 | **100** | +19% | ayran 200g=76 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Bahçe Salatası | 40 | 40 | **40** | 0% | bahçe salata 100g=40 |  |
| SAU | Balık Buğulama *(diyet)* | 250 | 253 | **250** | -1% | balık 150g=285 + ×0.89 (diyet, SAÜ porsiyon) |  |
| SAU | Barbunya Pilaki *(diyet)* | 225 | 232 | **225** | -3% | barbunya pilaki 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| SAU | Barbunya Pilaki | 295 | 290 | **295** | +2% | barbunya pilaki 200g=240 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Barbunya Plaki *(diyet)* | 203 | 232 | **203** | -12% | barbunya 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| KYK | Beşamel Soslu Tavuk | 375 | 375 | **375** | 0% | beşamel soslu tavuk 250g=375 |  |
| KYK | Beyaz Peynir | 124 | 104 | **124** | +19% | beyaz peynir 40g=104 |  |
| SAU | Beykoz Kebabı | 385 | 391 | **385** | -2% | beykoz kebap 250g=425 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Beyti Kebap | 525 | 525 | **525** | 0% | beyti kebap 250g=525 |  |
| KYK | Bezelye Yemeği | 180 / 180 | 180 | **180** | 0% | bezelye 200g=180 |  |
| SAU | biberli erişte *(diyet)* | 280 | 248 | **280** | +13% | biberli erişte 200g=320 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Biberli Erişte | 300 | 310 | **300** | -3% | biberli erişte 200g=320 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Bisküvili Pasta | 336 | 336 | **336** | 0% | bisküvili pasta 120g=336 |  |
| SAU | Boncuk Makarna | 330 | 291 | **330** | +13% | boncuk makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| SAU | Boncuk Makarna *(diyet)* | 230 | 233 | **230** | -1% | boncuk makarna 200g=300 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Brokoli Çorba | 122 | 116 | **122** | +5% | brokoli çorba 250g=105 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Brokoli Çorba *(diyet)* | 101 | 92 | **101** | +10% | brokoli çorba 250g=105 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Browni | 350 | 424 | **350** | -17% | brownie 100g=400 + ×1.06 (SAÜ porsiyon) |  |
| SAU | Brüksel Lahana *(diyet)* | 187 | 187 | **187** | 0% | brüksel lahana 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Brüksel Lahana | 195 | 234 | **195** | -17% | brüksel lahana 200g=160 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Bulgur Pilavı | 280 | 280 | **280** | 0% | bulgur pilav 200g=280 |  |
| SAU | Bulgur Pilavı | 281 | 280 | **281** | 0% | bulgur pilav 200g=280 |  |
| SAU | Bulgur Pilavı | 339 | 280 | **339** | +21% | bulgur pilav 200g=280 |  |
| SAU | Bulgur Pilavı *(diyet)* | 236 | 224 | **236** | +5% | bulgur pilav 200g=280 + ×0.8 (diyet) |  |
| SAU | Burma Tatlısı | 485 | 464 | **485** | +5% | burma tatlı 100g=430 + ×1.08 (SAÜ porsiyon) |  |
| SAU | Cevizli Baklava | 464 | 464 | **464** | 0% | cevizli baklava 100g=430 + ×1.08 (SAÜ porsiyon) |  |
| KYK | Cevizli Baklava-Cevizli Kadayıf | 390 | 390 | **390** | 0% | kadayıf 100g=390 |  |
| KYK | Cevizli Baklava-Kadayıf | 420 | 420 | **420** | 0% | cevizli baklava-kadayıf 100g=420 |  |
| SAU | Cevizli Erişte | 312 | 388 | **312** | -20% | cevizli erişte 200g=400 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Cevizli Kadayıf | 400 | 400 | **400** | 0% | cevizli kadayıf 100g=400 |  |
| SAU | Cevizli Kadayıf | 457 | 432 | **457** | +6% | cevizli kadayıf 100g=400 + ×1.08 (SAÜ porsiyon) |  |
| KYK | Cevizli Zeytinli Kuru Domates Salatası | 56 | 56 | **56** | 0% | cevizli zeytinli kuru domates salata 30g=56 |  |
| SAU | Çardak Kebabı | 335 | 345 | **335** | -3% | çardak kebap 250g=375 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Çeçil | 120 | 120 | **120** | 0% | çeçil peynir 40g=120 |  |
| KYK | Çeçil-Dil-Tel-Tulum Peynir | 120 | 120 | **120** | 0% | yöresel peynir 40g=120 |  |
| SAU | çeşmi nigar çorba | 190 | 193 | **190** | -2% | çeşmi nigar çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Çeşmi Nigar Çorbası | 213 / 213 | 175 | **213** | +22% | çeşmi nigar çorba 250g=175 |  |
| KYK | Çıtır Milföylü Peynir Kızartması | 225 | 225 | **225** | 0% | karışık kızartma 150g=225 |  |
| KYK | Çıtır Tavuk | 600 | 520 | **600** | +15% | çıtır tavuk 200g=520 |  |
| KYK | Çıtır Tavuk + Elma Dilim Patates | 600 | 720 | **600** | -17% | çıtır tavuk 200g=520 + elma dilim patates (yan) 100g=200 |  |
| KYK | Çıtır Tavuk + Fırında Elma Dilim Patates | 600 | 695 | **600** | -14% | çıtır tavuk 200g=520 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Çıtır Tavuk + Patates Kızartması | 600 | 790 | **600** | -24% | çıtır tavuk 200g=520 + patates kızartma (yan) 100g=270 |  |
| KYK | Çıtır Tavuk + Patates Püresi | 600 | 630 | **600** | -5% | çıtır tavuk 200g=520 + patates püre (yan) 100g=110 |  |
| KYK | Çiftlik Kebabı | 350 | 350 | **350** | 0% | çiftlik kebap 250g=350 |  |
| SAU | Çiftlik Kebabı | 360 | 322 | **360** | +12% | çiftlik kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Çiğ Köfte | 165 | 165 | **165** | 0% | çiğ köfte 100g=165 |  |
| KYK | Çikolatalı | 1254 | 1254 | **1254** | 0% | çikolatalı 330g=1254 |  |
| KYK | Çikolatalı Milföy Börek | 456 | 456 | **456** | 0% | çikolatalı milföy börek 120g=456 |  |
| SAU | Çilek | 54 | 48 | **54** | +13% | çilek 150g=48 |  |
| KYK | Çoban Kavurma | 330 / 330 | 350 | **330** | -6% | çoban kavurma 250g=350 |  |
| SAU | Çoban Kavurma | 330 | 322 | **330** | +2% | çoban kavurma 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Çoban Salata | 60 / 60 | 68 | **60** | -12% | çoban salata 150g=68 |  |
| SAU | Çoban Salata | 70 | 93 | **70** | -25% | çoban salata 150g=68 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Dalyan Köfte | 325 | 327 | **325** | -1% | dalyan köfte 200g=380 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Dana Hamburger | 500 | 500 | **500** | 0% | dana hamburger 200g=500 |  |
| KYK | Dana Hamburger + Patates Kızartması | 500 | 645 | **500** | -22% | dana hamburger 150g=375 + patates kızartma (yan) 100g=270 |  |
| SAU | Dana Haşlama | 307 | 311 | **307** | -1% | dana haşlama 250g=338 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Dana Haşlama *(diyet)* | 250 | 248 | **250** | +1% | dana haşlama 250g=338 + ×0.74 (diyet, SAÜ porsiyon) |  |
| KYK | Dereotlu Poğaça | 284 | 284 | **284** | 0% | dereotlu poğaça 80g=284 |  |
| KYK | Dil | 120 | 120 | **120** | 0% | dil peynir 40g=120 |  |
| SAU | Domates Çorba | 147 | 138 | **147** | +7% | domates çorba 250g=125 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Domates Soslu Burgu Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| KYK | Domates Soslu Kalem Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| KYK | Domatesli Bulgur Pilavı | 240 / 240 | 276 | **240** | -13% | domatesli bulgur pilav 200g=276 |  |
| SAU | Düğün Çorba | 120 | 151 | **120** | -21% | düğün çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Düğün Çorba | 120 | 151 | **120** | -21% | düğün çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Düğün Çorbası | 115 / 115 | 138 | **115** | -17% | düğün çorba 250g=138 |  |
| KYK | Ekmek | 208 | 208 | **208** | 0% | ekmek 80g=208 |  |
| KYK | Ekmek Arası Et Tantuni | 420 | 420 | **420** | 0% | et tantuni 200g=420 |  |
| SAU | Erik | 65 | 69 | **65** | -6% | erik 150g=69 |  |
| SAU | Erişte *(diyet)* | 225 | 256 | **225** | -12% | erişte 200g=330 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Erişteli Yeşil Mercimek Çorbası | 180 | 180 | **180** | 0% | erişteli yeşil mercimek çorba 250g=180 |  |
| KYK | Et Çökertme | 475 | 475 | **475** | 0% | et çökertme 250g=475 |  |
| SAU | Et Döner | 547 | 575 | **547** | -5% | et döner 250g=575 |  |
| SAU | Et Haşlama *(diyet)* | 261 | 248 | **261** | +5% | et haşlama 250g=338 + ×0.74 (diyet, SAÜ porsiyon) |  |
| SAU | Et Sote | 360 | 345 | **360** | +4% | et sote 250g=375 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Et Sote *(diyet)* | 302 | 276 | **302** | +9% | et sote 250g=375 + ×0.74 (diyet, SAÜ porsiyon) |  |
| KYK | Et Taco | 538 | 538 | **538** | 0% | et taco 250g=538 |  |
| SAU | Etli Bamya | 280 | 263 | **280** | +6% | etli bamya 200g=180 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Bamya *(diyet)* | 211 | 210 | **211** | 0% | etli bamya 200g=180 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Etli Barbunya | 302 | 303 | **302** | 0% | etli barbunya 200g=250 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etli Bezelye | 262 | 292 | **262** | -10% | etli bezelye 200g=200 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Bezelye *(diyet)* | 282 | 234 | **282** | +21% | etli bezelye 200g=200 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Etli Biber Dolma (Yoğurtlu) | 330 | 280 | **330** | +18% | etli biber dolma 200g=250 + yoğurt sos (yan) 50g=30 |  |
| SAU | Etli Çardak Kebabı | 285 | 345 | **285** | -17% | etli çardak kebap 250g=375 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Etli Kuru Fasulye | 345 | 315 | **345** | +10% | etli kuru fasulye 200g=260 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etli Kuru Fasulye | 300 | 315 | **300** | -5% | etli kuru fasulye 200g=260 + ×1.21 (SAÜ porsiyon) |  |
| KYK | Etli Lahana Sarma | 230 | 230 | **230** | 0% | lahana sarma 200g=230 |  |
| SAU | ETLİ MANTARLI BEZELYE | 300 | 292 | **300** | +3% | etli mantarlı bezelye 200g=200 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Nohut | 298 | 339 | **298** | -12% | etli nohut 200g=280 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etli Patates | 310 | 307 | **310** | +1% | etli patates 200g=210 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Taze Fasulye | 250 | 248 | **250** | +1% | etli taze fasulye 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Taze Fasulye | 250 | 248 | **250** | +1% | etli taze fasulye 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etli Türlü *(diyet)* | 254 | 210 | **254** | +21% | etli türlü 200g=180 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Etli Yaz Türlüsü | 325 | 263 | **325** | +24% | etli yaz türlü 200g=180 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ BAMYA YEMEĞİ (MERKEZ YEMEKHANE) | 200 | 219 | **200** | -9% | etsiz bamya 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KAPUSKA(MERKEZ YEMEKHANEDE) | 250 | 204 | **250** | +23% | etsiz kapuska 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KIŞ TÜRLÜSÜ (MERKEZ YEMEKHANEDE) | 250 | 219 | **250** | +14% | etsiz kış türlü 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Etsiz Kuru Fasulye | 278 | 230 | **278** | +21% | etsiz kuru fasulye 200g=230 |  |
| KYK | Etsiz Nohut Yemeği | 290 | 240 | **290** | +21% | etsiz nohut 200g=240 |  |
| SAU | Ezogelin Ç. | 159 | 179 | **159** | -11% | ezogelin çorba 250g=163 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Ezogelin Çorba | 159 | 179 | **159** | -11% | ezogelin çorba 250g=163 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Fasulye Piyazı | 270 | 269 | **270** | 0% | fasulye piyaz 150g=195 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Fasülye Piyazı *(diyet)* | 195 | 215 | **195** | -9% | fasulye piyaz 150g=195 + ×1.1 (diyet, SAÜ porsiyon) |  |
| SAU | Fırın Köfte | 350 | 361 | **350** | -3% | fırın köfte 200g=420 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Fırın Makarna | 263 | 263 | **263** | 0% | fırın makarna 150g=263 |  |
| SAU | Fırında Kıymalı Karnabahar | 285 | 307 | **285** | -7% | fırında kıymalı karnabahar 200g=210 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Fırında Sebzeli Köfte | 385 | 348 | **385** | +11% | fırında sebzeli köfte 250g=400 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Fırında Uskumru | 285 | 350 | **285** | -19% | fırında uskumru 150g=315 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Fıstıklı Erişte *(diyet)* | 280 | 310 | **280** | -10% | fıstıklı erişte 200g=400 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Filiz Köfte | 357 | 327 | **357** | +9% | filiz köfte 200g=380 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Gar. Izgara Köfte *(diyet)* | 461 | 420 | **461** | +10% | ızgara köfte 200g=480 + garnitür (yan) 100g=130 + ×0.69 (diyet, SAÜ porsiyon) |  |
| SAU | Gar.Et Döner | 548 | 705 | **548** | -22% | et döner 250g=575 + garnitür (yan) 100g=130 |  |
| SAU | Gar.Tavuk Döner | 419 | 510 | **419** | -18% | tavuk döner 200g=380 + garnitür (yan) 100g=130 |  |
| KYK | Gelin Pasta | 336 | 336 | **336** | 0% | gelin pasta 120g=336 |  |
| KYK | Gelin Pastası | 336 | 336 | **336** | 0% | gelin pasta 120g=336 |  |
| KYK | Hamburger | 500 | 500 | **500** | 0% | hamburger 200g=500 |  |
| KYK | Hamburger + Patates Kızartması | 500 | 645 | **500** | -22% | hamburger 150g=375 + patates kızartma (yan) 100g=270 |  |
| SAU | Hasan Paşa Köfte | 380 | 370 | **380** | +3% | hasanpaşa köfte 250g=425 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Hasanpaşa Köfte (Püreli) | 450 | 465 | **450** | -3% | hasanpaşa köfte 250g=425 + patates püre (yan) 100g=110 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Haşlanmış Patates + Domates-Salatalık | 146 | 146 | **146** | 0% | haşlanmış patates 150g=128 + domates-salatalık (yan) 100g=18 |  |
| KYK | Haşlanmış Yumurta | 90 | 93 | **90** | -3% | haşlanmış yumurta 60g=93 |  |
| KYK | Haşlanmış Yumurta + Domates-Salatalık | 90 | 111 | **90** | -19% | haşlanmış yumurta 60g=93 + domates-salatalık (yan) 100g=18 |  |
| KYK | Havuç Aysberg Salatası | 40 | 40 | **40** | 0% | havuç aysberg salata 50g=40 |  |
| KYK | Haydari | 125 | 125 | **125** | 0% | haydari 100g=125 |  |
| SAU | Hindi Izgara *(diyet)* | 190 | 248 | **190** | -23% | hindi ızgara 200g=310 + ×0.8 (diyet) |  |
| SAU | Hindi Kavurma | 347 | 348 | **347** | 0% | hindi kavurma 250g=363 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Hindi Külbastı (Ezme). | 295 | 365 | **295** | -19% | hindi külbastı 200g=330 + ezme (yan) 50g=35 |  |
| SAU | Hindi Sote | 300 | 288 | **300** | +4% | hindi sote 250g=300 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Hünkar Beğendi | 320 / 320 | 413 | **320** | -23% | hünkar beğendi 250g=413 |  |
| SAU | Hünkar Çorba | 144 | 143 | **144** | +1% | hünkar çorba 250g=130 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Hünkar Çorba *(diyet)* | 90 | 114 | **90** | -21% | hünkar çorba 250g=130 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Islama Köfte | 390 | 361 | **390** | +8% | islama köfte 200g=420 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Ispanak Çorba | 121 | 151 | **121** | -20% | çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Ispanak Çorba | 121 | 151 | **121** | -20% | çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Ispanak Graten | 260 / 260 | 230 | **260** | +13% | ıspanak graten 200g=230 |  |
| KYK | Ispanaklı Börek | 276 | 276 | **276** | 0% | ıspanaklı börek 120g=276 |  |
| SAU | Izgara Tavuk *(diyet)* | 210 | 264 | **210** | -20% | ızgara tavuk 200g=330 + ×0.8 (diyet) |  |
| KYK | İmam Bayıldı | 194 / 194 | 240 | **194** | -19% | imam bayıldı 200g=240 |  |
| KYK | İrmik Helvası | 330 | 330 | **330** | 0% | irmik helva 100g=330 |  |
| KYK | İslama Köfte | 350 | 420 | **350** | -17% | islama köfte 200g=420 |  |
| KYK | İslama Köfte + Pişmiş Domates + Biber | 350 | 448 | **350** | -22% | islama köfte 200g=420 + pişmiş domates biber (yan) 60g=24 + biber (yan) 20g=4 |  |
| SAU | İslim Köfte | 338 | 345 | **338** | -2% | islim köfte 250g=375 + ×0.92 (SAÜ porsiyon) |  |
| SAU | İzmir Köfte | 378 | 305 | **378** | +24% | izmir köfte 250g=350 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Kabak Kalye | 180 | 204 | **180** | -12% | kabak kalye 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Kabak Musakka | 250 | 263 | **250** | -5% | kabak musakka 200g=180 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Kabak Mücver | 330 | 330 | **330** | 0% | kabak mücver 200g=330 |  |
| KYK | Kabak Tatlısı | 380 | 380 | **380** | 0% | kabak tatlı 200g=380 |  |
| KYK | Kadayıf | 300 | 390 | **300** | -23% | kadayıf 100g=390 |  |
| SAU | Kadayıf | 405 | 421 | **405** | -4% | kadayıf 100g=390 + ×1.08 (SAÜ porsiyon) |  |
| SAU | Kadınbudu Köfte | 358 | 396 | **358** | -10% | kadınbudu köfte 200g=460 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Kadınbudu Köfte (Ezmeli) | 350 | 426 | **350** | -18% | kadınbudu köfte 200g=460 + ezme (yan) 50g=35 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Kağıt Kebabı | 363 | 299 | **363** | +21% | kağıt kebap 250g=325 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Kakaolu Kek | 190 | 190 | **190** | 0% | kakaolu kek 50g=190 |  |
| SAU | Kalburabastı | 320 | 424 | **320** | -25% | kalburabastı 100g=400 + ×1.06 (SAÜ porsiyon) |  |
| KYK | Karışık Kızartma | 225 | 225 | **225** | 0% | karışık kızartma 150g=225 |  |
| SAU | Karışık Kızartma | 396 | 360 | **396** | +10% | karışık kızartma 150g=225 + ×1.6 (SAÜ porsiyon) |  |
| KYK | Karışık Kuru Dolma | 280 | 280 | **280** | 0% | karışık kuru dolma 200g=280 |  |
| KYK | Karışık Sebze Graten | 240 | 240 | **240** | 0% | karışık sebze graten 200g=240 |  |
| KYK | Karnabahar Kızartma + Yoğurt | 370 | 352 | **370** | +5% | karnabahar kızartma 200g=290 + yoğurt (yan) 100g=62 |  |
| KYK | Karnabahar Kızartması + Yoğurt | 370 | 352 | **370** | +5% | karnabahar kızartma 200g=290 + yoğurt (yan) 100g=62 |  |
| KYK | Karnabahar Köftesi + Yoğurt | 192 | 192 | **192** | 0% | karnabahar 200g=130 + yoğurt (yan) 100g=62 |  |
| SAU | Karnıyarık | 330 | 394 | **330** | -16% | karnıyarık 200g=270 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Karpuz | 65 | 75 | **65** | -13% | karpuz 250g=75 |  |
| SAU | Karpuz *(diyet)* | 65 | 60 | **65** | +8% | karpuz 250g=75 + ×0.8 (diyet) |  |
| KYK | Kaşar Peynir | 120 | 144 | **120** | -17% | kaşar peynir 40g=144 |  |
| KYK | Kaşar Peyniri | 120 | 144 | **120** | -17% | kaşar peynir 40g=144 |  |
| KYK | Kaşarlı Milföy Börek | 324 | 324 | **324** | 0% | börek 120g=324 |  |
| KYK | Kaşık Salata | 83 | 83 | **83** | 0% | kaşık salata 150g=83 |  |
| SAU | Kayısı | 102 | 82 | **102** | +24% | kayısı 170g=82 |  |
| KYK | Kıbrıs Tatlısı | 360 | 360 | **360** | 0% | kıbrıs tatlı 150g=360 |  |
| SAU | Kırkağaç Köfte | 348 | 370 | **348** | -6% | kırkağaç köfte 250g=425 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Kırmızı Mercimek Çorba | 180 | 193 | **180** | -7% | kırmızı mercimek çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Kırmızı Mercimek Çorbası | 136 / 136 | 175 | **136** | -22% | kırmızı mercimek çorba 250g=175 |  |
| KYK | Kıvırcık Salata | 16 | 16 | **16** | 0% | kıvırcık salata 50g=16 |  |
| SAU | Kıy. Yeşil Mercimek | 235 | 303 | **235** | -22% | kıymalı yeşil mercimek 200g=250 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Kıymalı Biber Dolma (Yoğurtlu) | 310 | 280 | **310** | +11% | kıymalı biber dolma 200g=250 + yoğurt sos (yan) 50g=30 |  |
| SAU | Kıymalı Ispanak (Yoğurtlu) | 240 | 263 | **240** | -9% | kıymalı ıspanak 200g=150 + yoğurt sos (yan) 50g=30 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Kıymalı Ispanak Graten | 285 | 336 | **285** | -15% | kıymalı ıspanak graten 200g=230 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Kıymalı Ispanak(Yoğurtlu) *(diyet)* | 225 | 210 | **225** | +7% | kıymalı ıspanak 200g=150 + yoğurt sos (yan) 50g=30 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Kıymalı Kabak Graten | 325 | 307 | **325** | +6% | kabak graten 200g=210 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Kıymalı Kapuska *(diyet)* | 155 | 199 | **155** | -22% | kapuska 200g=170 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Kıymalı Karnabahar *(diyet)* | 144 | 175 | **144** | -18% | kıymalı karnabahar 200g=150 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Kıymalı Yeşil Mercimek | 281 | 303 | **281** | -7% | kıymalı yeşil mercimek 200g=250 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Kıymalı Yeşil Mercimek *(diyet)* | 265 | 242 | **265** | +10% | kıymalı yeşil mercimek 200g=250 + ×0.97 (diyet, SAÜ porsiyon) |  |
| KYK | Kızarmış Peynir Çubukları | 320 | 320 | **320** | 0% | kızarmış peynir çubukları 100g=320 |  |
| SAU | Komposto | 177 | 160 | **177** | +11% | komposto 200g=160 |  |
| KYK | Köri Soslu Burgu Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| KYK | Köri Soslu Tavuk | 350 | 350 | **350** | 0% | köri soslu tavuk 250g=350 |  |
| KYK | Köri Soslu Tavuk + Mevsim Salata | 350 | 373 | **350** | -6% | köri soslu tavuk 250g=350 + mevsim salata (yan) 60g=23 |  |
| KYK | Köri Soslu Tavuk + Salata | 350 | 374 | **350** | -6% | köri soslu tavuk 250g=350 + salata (yan) 60g=24 |  |
| KYK | Köri Soslu Tavuk + Sebze Sote | 350 | 415 | **350** | -16% | köri soslu tavuk 250g=350 + sebze sote (yan) 100g=65 |  |
| SAU | köri soslu tavuk kavurma (püreli) | 400 | 490 | **400** | -18% | köri soslu tavuk kavurma 250g=400 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Körili hindi kavurma/püre | 360 | 442 | **360** | -19% | körili hindi kavurma 250g=350 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Köylü Çorba | 140 | 151 | **140** | -7% | köylü çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Krem Peynir | 50 | 50 | **50** | 0% | krem peynir 20g=50 |  |
| SAU | Kremalı Brokoli Ç. | 140 | 132 | **140** | +6% | kremalı brokoli çorba 250g=120 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Kremalı Kelebek Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| KYK | Kremalı Mantarlı Penne Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| SAU | Kremalı Sebze Ç. | 175 | 151 | **175** | +16% | kremalı sebze çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Kuru Fasulye | 193 | 250 | **193** | -23% | kuru fasulye 200g=250 |  |
| KYK | Kuru Fasulye Yemeği | 193 | 250 | **193** | -23% | kuru fasulye 200g=250 |  |
| SAU | Kuru Köfte | 348 | 430 | **348** | -19% | kuru köfte 200g=500 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Labne Peynir | 42 | 46 | **42** | -9% | labne peynir 20g=46 |  |
| KYK | Lahana Dolma | 230 | 230 | **230** | 0% | lahana dolma 200g=230 |  |
| KYK | Lahana Dolması | 230 | 230 | **230** | 0% | lahana dolma 200g=230 |  |
| KYK | Lavaşta Adana Kebap + Köz Sebze | 588 | 588 | **588** | 0% | adana kebap 200g=540 + köz sebze (yan) 80g=48 |  |
| KYK | Lavaşta Et Tantuni | 420 | 420 | **420** | 0% | et tantuni 200g=420 |  |
| KYK | Lavaşta Harran Kubbe | 460 | 460 | **460** | 0% | lavaşta harran kubbe 200g=460 |  |
| KYK | Lavaşta Tavuk Tantuni | 458 / 458 | 370 | **458** | +24% | tavuk tantuni 200g=370 |  |
| SAU | Mahluta Çorba | 195 | 179 | **195** | +9% | mahluta çorba 250g=163 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Makarna *(diyet)* | 201 | 233 | **201** | -14% | makarna 200g=300 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Mandalina | 90 | 90 | **90** | 0% | mandalina 170g=90 |  |
| SAU | Mandalina | 92 | 92 | **92** | 0% | mandalina 170g=90 + ×1.02 (SAÜ porsiyon) |  |
| SAU | Mantar Çorba | 105 | 138 | **105** | -24% | mantar çorba 250g=125 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Mantar Çorba *(diyet)* | 96 | 110 | **96** | -13% | mantar çorba 250g=125 + ×0.88 (diyet, SAÜ porsiyon) |  |
| KYK | Mantar Çorbası | 129 / 129 | 125 | **129** | +3% | mantar çorba 250g=125 |  |
| SAU | Mantar Sote *(diyet)* | 130 | 164 | **130** | -21% | mantar sote 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Mantarlı Et Sote | 305 | 322 | **305** | -5% | mantarlı et sote 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Mantarlı Et Sote *(diyet)* | 270 | 258 | **270** | +5% | mantarlı et sote 250g=350 + ×0.74 (diyet, SAÜ porsiyon) |  |
| SAU | Mantarlı Piliç Roti | 378 | 432 | **378** | -12% | mantarlı piliç roti 250g=450 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Mantarlı Tavuk Sote | 328 | 288 | **328** | +14% | mantarlı tavuk sote 250g=300 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Mantarlı Tavuk Sote *(diyet)* | 285 | 230 | **285** | +24% | mantarlı tavuk sote 250g=300 + ×0.77 (diyet, SAÜ porsiyon) |  |
| KYK | Menemen | 165 | 165 | **165** | 0% | menemen 150g=165 |  |
| SAU | Mengen Musakka | 310 | 380 | **310** | -18% | mengen musakka 200g=260 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Mercimek Ç. | 209 | 193 | **209** | +8% | mercimek çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Mercimek Çorba | 209 | 193 | **209** | +8% | mercimek çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Mercimek Çorbası | 175 | 175 | **175** | 0% | mercimek çorba 250g=175 |  |
| SAU | Mevsim Salata | 90 | 79 | **90** | +14% | mevsim salata 150g=57 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Mevsim Sebzeleri Söğüş | 18 | 18 | **18** | 0% | mevsim sebzeleri söğüş 100g=18 |  |
| SAU | Meyve *(diyet)* | 65 | 76 | **65** | -14% | meyve 170g=94 + ×0.82 (diyet, SAÜ porsiyon) |  |
| KYK | Meyve Suyu | 100 / 100 | 96 | **100** | +4% | meyve suyu 200g=96 |  |
| SAU | Meyve Suyu | 100 | 107 | **100** | -7% | meyve suyu 200g=96 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Meyve Suyu | 100 | 107 | **100** | -7% | meyve suyu 200g=96 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Meyveli Roka Salata | 38 | 38 | **38** | 0% | meyveli roka salata 50g=38 |  |
| KYK | Mısır Çorbası | 138 | 138 | **138** | 0% | mısır çorba 250g=138 |  |
| SAU | Mısırlı Pilav | 314 | 306 | **314** | +3% | mısırlı pilav 150g=237 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Mısırlı Pilav | 270 | 306 | **270** | -12% | mısırlı pilav 150g=237 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Mısırlı Pirinç PİLAVI | 300 | 319 | **300** | -6% | pirinç pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Misket Köfte | 348 | 348 | **348** | 0% | misket köfte 250g=400 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Mozaik Kek | 170 | 220 | **170** | -23% | mozaik kek 50g=220 |  |
| KYK | Mücver | 165 | 165 | **165** | 0% | mücver 100g=165 |  |
| SAU | Naneli Yoğurt Ç. | 122 | 151 | **122** | -19% | naneli yoğurt çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Naneli Yoğurt Çorba | 122 | 151 | **122** | -19% | naneli yoğurt çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Naneli Yoğurt Çorba | 122 | 151 | **122** | -19% | naneli yoğurt çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Nohut Yemeği | 320 / 320 | 260 | **320** | +23% | nohut 200g=260 |  |
| SAU | Nohutlu P. Pilav | 339 | 310 | **339** | +9% | nohutlu pirinç pilav 150g=240 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Nohutlu Pilav | 295 | 310 | **295** | -5% | nohutlu pilav 150g=240 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Orman Kebabı | 369 | 299 | **369** | +23% | orman kebap 250g=325 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Orman Kebabı *(diyet)* | 284 | 239 | **284** | +19% | orman kebap 250g=325 + ×0.74 (diyet, SAÜ porsiyon) |  |
| SAU | Osmanlı Şerbeti | 300 | 350 | **300** | -14% | osmanlı şerbet 100g=330 + ×1.06 (SAÜ porsiyon) |  |
| SAU | Osmanlı Tulumba Tatlısı | 405 | 403 | **405** | 0% | osmanlı tulumba tatlı 100g=380 + ×1.06 (SAÜ porsiyon) |  |
| KYK | Örgü Peynir | 120 | 120 | **120** | 0% | örgü peynir 40g=120 |  |
| SAU | Palamut Izgara *(diyet)* | 230 | 253 | **230** | -9% | palamut ızgara 150g=285 + ×0.89 (diyet, SAÜ porsiyon) |  |
| KYK | Pankek + Bal | 318 | 256 | **318** | +24% | pankek 85g=196 + bal (yan) 20g=61 |  |
| KYK | Pankek + Bal + Tereyağ | 318 | 328 | **318** | -3% | pankek 85g=196 + bal (yan) 20g=61 + tereyağı (yan) 10g=72 |  |
| KYK | Pankek + Reçel + Tereyağ | 318 | 318 | **318** | 0% | pankek 85g=196 + reçel (yan) 20g=50 + tereyağı (yan) 10g=72 |  |
| SAU | Pastırmalı kuru fasulye | 365 | 339 | **365** | +8% | pastırmalı kuru fasulye 200g=280 + ×1.21 (SAÜ porsiyon) |  |
| KYK | Patates Kavurması | 270 | 270 | **270** | 0% | patates kavurma 150g=270 |  |
| KYK | Patates Kızartması | 300 / 315 / 330 | 405 | **315** | -22% | patates kızartma 150g=405 |  |
| KYK | Patates Kroket | 120 | 138 | **120** | -13% | patates kroket 60g=138 |  |
| KYK | Patates Yemeği | 200 | 200 | **200** | 0% | patates 200g=200 |  |
| KYK | Patatesli Milföy Böreği | 360 | 360 | **360** | 0% | patatesli milföy börek 120g=360 |  |
| KYK | Patatesli Milföy Börek | 360 | 360 | **360** | 0% | patatesli milföy börek 120g=360 |  |
| SAU | Patlıcan Kebap | 312 | 322 | **312** | -3% | patlıcan kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Patlıcan Musakka | 365 | 365 | **365** | 0% | patlıcan musakka 200g=250 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Patlıcanlı İslim Köfte | 380 | 345 | **380** | +10% | patlıcanlı islim köfte 250g=375 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Pembe Sultan | 150 / 150 | 160 | **150** | -6% | pembe sultan 100g=160 |  |
| KYK | Peynir Çubuğu | 320 | 320 | **320** | 0% | peynir çubuğu 100g=320 |  |
| KYK | Peynirli | 350 | 360 | **350** | -3% | peynirli 120g=360 |  |
| KYK | Peynirli Açma | 300 | 300 | **300** | 0% | peynirli açma 80g=300 |  |
| KYK | Peynirli Börek | 324 | 324 | **324** | 0% | peynirli börek 120g=324 |  |
| SAU | Peynirli Erişte *(diyet)* | 230 | 279 | **230** | -18% | peynirli erişte 200g=360 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Peynirli Makarna *(diyet)* | 310 | 272 | **310** | +14% | peynirli makarna 200g=350 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Peynirli Milföy Böreği | 384 | 384 | **384** | 0% | peynirli milföy börek 120g=384 |  |
| KYK | Peynirli Milföy Börek | 384 | 384 | **384** | 0% | peynirli milföy börek 120g=384 |  |
| KYK | Peynirli Poğaça | 284 | 284 | **284** | 0% | peynirli poğaça 80g=284 |  |
| SAU | Peynirli Tepsi Böreği | 350 | 324 | **350** | +8% | peynirli tepsi börek 120g=324 |  |
| KYK | Pırasa Yemeği | 170 | 170 | **170** | 0% | pırasa 200g=170 |  |
| KYK | Pırasalı Kiş | 300 | 300 | **300** | 0% | pırasalı kiş 120g=300 |  |
| KYK | Piliç Roti + Elma Dilim Patates | 675 | 675 | **675** | 0% | piliç roti 250g=475 + elma dilim patates (yan) 100g=200 |  |
| KYK | Piliç Roti + Patates Püresi | 675 | 585 | **675** | +15% | piliç roti 250g=475 + patates püre (yan) 100g=110 |  |
| SAU | Piliç Roti Mantarlı | 435 | 432 | **435** | +1% | piliç roti mantarlı 250g=450 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Piliç Topkapı | 395 | 420 | **395** | -6% | piliç topkapı 250g=438 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Pirinç Pilavı | 248 | 248 | **248** | 0% | pirinç pilav 150g=248 |  |
| SAU | Pirinç Pilavı | 270 | 319 | **270** | -15% | pirinç pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| KYK | Pişi | 198 | 198 | **198** | 0% | pişi 60g=198 |  |
| KYK | Pişi + Domates-Salatalık | 198 | 216 | **198** | -8% | pişi 60g=198 + domates-salatalık (yan) 100g=18 |  |
| KYK | Pişi + Reçel | 198 | 248 | **198** | -20% | pişi 60g=198 + reçel (yan) 20g=50 |  |
| KYK | Pişi + Sürülebilir Çikolata | 198 | 174 | **198** | +14% | pişi 20g=66 + sürülebilir çikolata (yan) 20g=108 |  |
| KYK | Portakal | 80 | 80 | **80** | 0% | portakal 170g=80 |  |
| SAU | Portakal | 98 | 81 | **98** | +21% | portakal 170g=80 + ×1.02 (SAÜ porsiyon) |  |
| SAU | Pür.Tas Kebabı | 347 | 423 | **347** | -18% | tas kebap 250g=350 + patates püre (yan) 100g=110 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Revani | 300 | 300 | **300** | 0% | revani 100g=300 |  |
| SAU | Rosto Köfte (Garnitür) | 450 | 505 | **450** | -11% | rosto köfte 250g=450 + garnitür (yan) 100g=130 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Rosto Köfte Püreli | 302 | 392 | **302** | -23% | rosto köfte 250g=450 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Sade Kek | 185 | 185 | **185** | 0% | sade kek 50g=185 |  |
| KYK | Sade Omlet | 115 | 139 | **115** | -17% | sade omlet 75g=139 |  |
| SAU | Sade Pirinç Pilavı | 320 | 319 | **320** | 0% | sade pirinç pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| KYK | Sade Poğaça | 288 | 288 | **288** | 0% | sade poğaça 80g=288 |  |
| KYK | Sade Poğaça + Reçel | 288 | 338 | **288** | -15% | sade poğaça 80g=288 + reçel (yan) 20g=50 |  |
| SAU | Salata | 70 | 83 | **70** | -16% | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Salata *(diyet)* | 70 | 66 | **70** | +6% | salata 150g=60 + ×1.1 (diyet, SAÜ porsiyon) |  |
| KYK | Salçalı Bulgur Pilavı | 250 | 280 | **250** | -11% | salçalı bulgur pilav 200g=280 |  |
| KYK | Salçalı Burgu Makarna | 300 | 300 | **300** | 0% | makarna 200g=300 |  |
| SAU | Salçalı Çiftlik Köfte | 395 | 327 | **395** | +21% | salçalı çiftlik köfte 200g=380 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Salçalı Hindi Biftek | 305 | 300 | **305** | +2% | salçalı hindi biftek 200g=300 |  |
| KYK | Salçalı Sosis | 250 | 230 | **250** | +9% | salçalı sosis 100g=230 |  |
| SAU | Salçalı Şehriye Çorbası | 148 | 124 | **148** | +19% | salçalı şehriye çorba 250g=113 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Salçalı Tel Şehriye Çorbası | 148 | 124 | **148** | +19% | salçalı tel şehriye çorba 250g=113 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Sandal Sefası | 396 | 380 | **396** | +4% | sandal sefası 200g=260 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Saray Çorba | 127 | 151 | **127** | -16% | çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Saray Sarma | 486 | 598 | **486** | -19% | saray sarma 250g=650 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Sarı Mercimek Çorbası | 175 | 175 | **175** | 0% | sarı mercimek çorba 250g=175 |  |
| SAU | Sebze Çorba | 110 | 110 | **110** | 0% | sebze çorba 250g=100 + ×1.1 (SAÜ porsiyon) |  |
| SAU | sebze çorba (yaz) | 120 | 110 | **120** | +9% | sebze çorba 250g=100 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Sebze Çorbası | 95 | 100 | **95** | -5% | sebze çorba 250g=100 |  |
| KYK | Sebze Graten | 240 | 240 | **240** | 0% | sebze graten 200g=240 |  |
| SAU | Sebze Graten | 422 | 350 | **422** | +21% | sebze graten 200g=240 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Sebzeli Bulgur Pilavı | 320 | 260 | **320** | +23% | sebzeli bulgur pilav 200g=260 |  |
| SAU | Sebzeli Bulgur Pilavı *(diyet)* | 260 | 208 | **260** | +25% | sebzeli bulgur pilav 200g=260 + ×0.8 (diyet) |  |
| SAU | Sebzeli Erişte | 320 | 320 | **320** | 0% | erişte 200g=330 + ×0.97 (SAÜ porsiyon) |  |
| SAU | Sebzeli Hindi | 325 | 276 | **325** | +18% | sebzeli hindi 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Sebzeli Kebap | 335 | 299 | **335** | +12% | sebzeli kebap 250g=325 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Sebzeli Kebap *(diyet)* | 230 | 239 | **230** | -4% | sebzeli kebap 250g=325 + ×0.74 (diyet, SAÜ porsiyon) |  |
| KYK | Sebzeli Köfte | 280 | 320 | **280** | -12% | sebzeli köfte 200g=320 |  |
| SAU | Sebzeli Köfte | 280 | 348 | **280** | -20% | sebzeli köfte 250g=400 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Sebzeli Köfte | 385 | 348 | **385** | +11% | sebzeli köfte 250g=400 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Sebzeli Misket Köfte | 300 | 300 | **300** | 0% | sebzeli misket köfte 200g=300 |  |
| KYK | Sebzeli Şiş Köfte | 380 | 380 | **380** | 0% | sebzeli şiş köfte 200g=380 |  |
| KYK | Sebzeli Tavuk Şiş + Elma Dilim Patates | 500 | 500 | **500** | 0% | sebzeli tavuk şiş 200g=300 + elma dilim patates (yan) 100g=200 |  |
| KYK | Simit + Bal + Tereyağ | 408 | 408 | **408** | 0% | simit 100g=275 + bal (yan) 20g=61 + tereyağı (yan) 10g=72 |  |
| KYK | Simit + Tahinli Pekmez | 408 | 361 | **408** | +13% | simit 100g=275 + tahinli pekmez (yan) 20g=86 |  |
| KYK | Siyah Zeytin | 81 | 81 | **81** | 0% | siyah zeytin 30g=81 |  |
| SAU | Soğuk ayran aşı çorba | 122 | 138 | **122** | -12% | soğuk ayran aşı çorba 250g=125 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Somon fırında | 350 | 350 | **350** | 0% | somon fırında 150g=315 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Sosis Kızartma + Domates-Salatalık | 280 | 288 | **280** | -3% | sosis kızartma 100g=270 + domates-salatalık (yan) 100g=18 |  |
| KYK | Sosis Kızartması | 280 | 270 | **280** | +4% | sosis kızartma 100g=270 |  |
| SAU | Soslu Biftek | 362 | 380 | **362** | -5% | soslu biftek 250g=413 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Soslu Biftek (Püreli) | 365 | 481 | **365** | -24% | soslu biftek 250g=413 + patates püre (yan) 100g=110 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Soslu Hindi Biftek (Püreli) | 419 | 410 | **419** | +2% | soslu hindi biftek 200g=300 + patates püre (yan) 100g=110 |  |
| SAU | Soslu Karışık Kızartma | 285 | 336 | **285** | -15% | soslu karışık kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| KYK | Soslu Makarna | 310 / 310 | 300 | **310** | +3% | soslu makarna 200g=300 |  |
| SAU | Soslu Makarna | 315 | 291 | **315** | +8% | soslu makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| SAU | Soslu Makarna *(diyet)* | 233 | 233 | **233** | 0% | soslu makarna 200g=300 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Soslu Mantı | 413 | 413 | **413** | 0% | soslu mantı 250g=413 |  |
| SAU | Soslu Spagetti | 315 | 291 | **315** | +8% | soslu spagetti 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| SAU | Soya Soslu Tavuk Kavurma | 347 | 384 | **347** | -10% | soya soslu tavuk kavurma 250g=400 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Spagetti Napoliten | 300 | 300 | **300** | 0% | spagetti napoliten 200g=300 |  |
| KYK | Sultan Kebabı | 480 | 480 | **480** | 0% | sultan kebap 250g=480 |  |
| KYK | Sütlaç | 195 | 195 | **195** | 0% | sütlaç 150g=195 |  |
| KYK | Sütlü Biber | 4 | 4 | **4** | 0% | biber 20g=4 |  |
| SAU | Şark Usulü Etli Bamya | 330 | 277 | **330** | +19% | şark usulü etli bamya 200g=190 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Şarkusulü Bamya *(diyet)* | 150 | 187 | **150** | -20% | şark usulü bamya 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Şeh.Pirinç Pilavı | 336 | 319 | **336** | +5% | şehriyeli pirinç pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Şehriye Çorba *(diyet)* | 94 | 99 | **94** | -5% | şehriye çorba 250g=113 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Şehriyeli Pilav | 310 | 319 | **310** | -3% | şehriyeli pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Şehriyeli Pilav | 290 | 319 | **290** | -9% | şehriyeli pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Şöbiyet | 470 | 475 | **470** | -1% | şöbiyet 100g=440 + ×1.08 (SAÜ porsiyon) |  |
| SAU | Tarhana Ç. | 160 | 151 | **160** | +6% | tarhana çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Tarhana Çorba | 160 | 151 | **160** | +6% | tarhana çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Tarhana Çorbası | 138 | 138 | **138** | 0% | tarhana çorba 250g=138 |  |
| SAU | Tas Kebabı | 323 | 322 | **323** | 0% | tas kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Tas Kebap | 347 | 322 | **347** | +8% | tas kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Taskebabı | 345 | 322 | **345** | +7% | tas kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Tavuk Baget + Elma Dilim Patates | 638 | 638 | **638** | 0% | tavuk baget 250g=438 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Baget + Fırında Patates | 638 | 598 | **638** | +7% | tavuk baget 250g=438 + fırında patates (yan) 100g=160 |  |
| SAU | Tavuk Baget Haşlama | 340 | 360 | **340** | -6% | tavuk baget haşlama 250g=375 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk But Haşlama | 380 | 372 | **380** | +2% | tavuk but haşlama 250g=388 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Tavuk Çökertme | 463 | 463 | **463** | 0% | tavuk çökertme 250g=463 |  |
| SAU | Tavuk Döner | 419 | 380 | **419** | +10% | tavuk döner 200g=380 |  |
| SAU | Tavuk Etli Çardak Kebabı | 335 | 336 | **335** | 0% | tavuk etli çardak kebap 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Kağıt Kebabı | 355 | 288 | **355** | +23% | tavuk etli kağıt kebap 250g=300 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Tavuk Fajita | 425 | 425 | **425** | 0% | tavuk fajita 250g=425 |  |
| KYK | Tavuk Hamburger | 600 | 600 | **600** | 0% | tavuk hamburger 250g=600 |  |
| SAU | Tavuk Haşlama | 315 | 360 | **315** | -12% | tavuk haşlama 250g=375 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Haşlama *(diyet)* | 270 | 288 | **270** | -6% | tavuk haşlama 250g=375 + ×0.77 (diyet, SAÜ porsiyon) |  |
| SAU | Tavuk Izgara (Garnitür) *(diyet)* | 285 | 368 | **285** | -23% | tavuk ızgara 200g=330 + garnitür (yan) 100g=130 + ×0.8 (diyet) |  |
| KYK | Tavuk Kalamar + Elma Dilim Patates | 812 | 800 | **812** | +2% | tavuk kalamar 250g=600 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Kalamar + Elma Dilim Patates + Soğan Halkası | 812 | 932 | **812** | -13% | tavuk kalamar 250g=600 + elma dilim patates (yan) 100g=200 + soğan halka (yan) 40g=132 |  |
| KYK | Tavuk Kalamar + Patates Kızartması | 812 | 870 | **812** | -7% | tavuk kalamar 250g=600 + patates kızartma (yan) 100g=270 |  |
| KYK | Tavuk Kalamar + Patates Kroket | 812 | 830 | **812** | -2% | tavuk kalamar 250g=600 + patates kroket (yan) 100g=230 |  |
| KYK | Tavuk Kanat + Elma Dilim Patates | 573 | 725 | **573** | -21% | tavuk kanat 250g=525 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Kanat + Fırında Sebze | 573 | 590 | **573** | -3% | tavuk kanat 250g=525 + fırında sebze (yan) 100g=65 |  |
| KYK | Tavuk Kanat + Köz Sebze | 573 | 573 | **573** | 0% | tavuk kanat 250g=525 + köz sebze (yan) 80g=48 |  |
| SAU | Tavuk Kavurma *(diyet)* | 320 | 326 | **320** | -2% | tavuk kavurma 250g=425 + ×0.77 (diyet, SAÜ porsiyon) |  |
| KYK | Tavuk Köfte | 460 | 400 | **460** | +15% | tavuk köfte 200g=400 |  |
| KYK | Tavuk Köfte + Elma Dilim Patates | 460 | 600 | **460** | -23% | tavuk köfte 200g=400 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Köfte + Fırında Elma Dilim Patates | 460 | 575 | **460** | -20% | tavuk köfte 200g=400 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Tavuk Köfte + Fırında Sebze | 460 | 465 | **460** | -1% | tavuk köfte 200g=400 + fırında sebze (yan) 100g=65 |  |
| KYK | Tavuk Köfte + Karışık Sebze | 460 | 460 | **460** | 0% | tavuk köfte 200g=400 + karışık sebze (yan) 100g=60 |  |
| KYK | Tavuk Köfte + Patates Püresi | 460 | 510 | **460** | -10% | tavuk köfte 200g=400 + patates püre (yan) 100g=110 |  |
| KYK | Tavuk Külbastı + Elma Dilim Patates | 560 | 560 | **560** | 0% | tavuk külbastı 200g=360 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Külbastı + Fırında Elma Dilim Patates | 560 | 535 | **560** | +5% | tavuk külbastı 200g=360 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Tavuk Külbastı + Patates Püresi | 560 | 470 | **560** | +19% | tavuk külbastı 200g=360 + patates püre (yan) 100g=110 |  |
| KYK | Tavuk Pirzola + Elma Dilim Patates | 585 | 725 | **585** | -19% | tavuk pirzola 250g=525 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Pirzola + Fırında Patates | 585 | 685 | **585** | -15% | tavuk pirzola 250g=525 + fırında patates (yan) 100g=160 |  |
| KYK | Tavuk Pirzola + Karışık Sebze | 585 | 585 | **585** | 0% | tavuk pirzola 250g=525 + karışık sebze (yan) 100g=60 |  |
| SAU | Tavuk Sote | 330 | 300 | **330** | +10% | tavuk sote 250g=313 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Şinitzel (domates, yeşil biber) | 416 | 501 | **416** | -17% | tavuk şinitzel 200g=490 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 |  |
| SAU | Tavuk şinitzel (ezme) | 445 | 525 | **445** | -15% | tavuk şinitzel 200g=490 + ezme (yan) 50g=35 |  |
| KYK | Tavuk Şinitzel + Baharatlı Fırın Patates | 760 | 655 | **760** | +16% | tavuk şinitzel 200g=490 + baharatlı fırın patates (yan) 100g=165 |  |
| KYK | Tavuk Şinitzel + Elma Dilim Patates | 760 | 690 | **760** | +10% | tavuk şinitzel 200g=490 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Şinitzel + Elma Dilim Patates + Soğan Halkası | 760 | 822 | **760** | -8% | tavuk şinitzel 200g=490 + elma dilim patates (yan) 100g=200 + soğan halka (yan) 40g=132 |  |
| KYK | Tavuk Şinitzel + Fırında Elma Dilim Patates | 760 | 665 | **760** | +14% | tavuk şinitzel 200g=490 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Tavuk Şinitzel + Karışık Kızartma | 760 | 640 | **760** | +19% | tavuk şinitzel 200g=490 + karışık kızartma (yan) 100g=150 |  |
| KYK | Tavuk Şinitzel + Patates Kızartması | 760 | 760 | **760** | 0% | tavuk şinitzel 200g=490 + patates kızartma (yan) 100g=270 |  |
| KYK | Tavuk Taco | 488 | 488 | **488** | 0% | tavuk taco 250g=488 |  |
| KYK | Tavuk Tantuni | 393 | 370 | **393** | +6% | tavuk tantuni 200g=370 |  |
| KYK | Tavuk Tantuni + Soğan Piyazı | 393 | 393 | **393** | 0% | tavuk tantuni 200g=370 + soğan piyaz (yan) 50g=23 |  |
| KYK | Tavuklu Şehriye Çorbası | 125 | 125 | **125** | 0% | tavuklu şehriye çorba 250g=125 |  |
| SAU | Taze Fasulye | 210 | 219 | **210** | -4% | taze fasulye 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Tel Peyniri | 120 | 120 | **120** | 0% | tel peynir 40g=120 |  |
| KYK | Tel Şehriyeli Bulgur Pilavı | 284 | 284 | **284** | 0% | tel şehriyeli bulgur pilav 200g=284 |  |
| KYK | Tel Şehriyeli Pirinç Pilavı | 260 / 260 | 248 | **260** | +5% | tel şehriyeli pirinç pilav 150g=248 |  |
| SAU | Tel Şehriyeli Pirinç Pilavı | 342 | 319 | **342** | +7% | tel şehriyeli pirinç pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Tel. Şehriye Çorba *(diyet)* | 106 | 99 | **106** | +7% | tel şehriye çorba 250g=113 + ×0.88 (diyet, SAÜ porsiyon) |  |
| KYK | Tepsi Kumpir | 340 / 340 | 285 | **340** | +19% | tepsi kumpir 150g=285 |  |
| KYK | Tereyağlı Bulgur Pilavı | 280 | 280 | **280** | 0% | bulgur pilav 200g=280 |  |
| KYK | Tereyağlı Erişte | 340 | 340 | **340** | 0% | tereyağlı erişte 200g=340 |  |
| KYK | Tereyağlı Makarna | 350 | 330 | **350** | +6% | tereyağlı makarna 200g=330 |  |
| KYK | Toyga Çorbası | 145 | 145 | **145** | 0% | toyga çorba 250g=145 |  |
| SAU | Tulumba Tatlısı | 404 | 403 | **404** | 0% | tulumba tatlı 100g=380 + ×1.06 (SAÜ porsiyon) |  |
| KYK | Turşu | 12 | 12 | **12** | 0% | turşu 80g=12 |  |
| SAU | Turuncu Çorba | 165 | 151 | **165** | +9% | turuncu çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Tutmaç Çorba | 185 | 193 | **185** | -4% | tutmaç çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Tutmaç Çorba | 185 | 193 | **185** | -4% | tutmaç çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Tutmaç Çorbası | 181 / 181 | 175 | **181** | +3% | tutmaç çorba 250g=175 |  |
| SAU | Uskumru Fırında | 305 | 350 | **305** | -13% | uskumru fırında 150g=315 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Uskumru Izgara *(diyet)* | 235 | 280 | **235** | -16% | uskumru ızgara 150g=315 + ×0.89 (diyet, SAÜ porsiyon) |  |
| SAU | Yağlı Buğday Çorbası | 142 | 171 | **142** | -17% | yağlı buğday çorba 250g=155 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Yayla Çorba | 114 | 151 | **114** | -25% | yayla çorba 250g=138 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Yayla Çorba *(diyet)* | 114 | 121 | **114** | -6% | yayla çorba 250g=138 + ×0.88 (diyet, SAÜ porsiyon) |  |
| KYK | Yayla Çorbası | 118 | 138 | **118** | -14% | yayla çorba 250g=138 |  |
| SAU | Yeşil Mercimek Çorba | 202 | 187 | **202** | +8% | yeşil mercimek çorba 250g=170 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Yeşil Zeytin | 45 | 45 | **45** | 0% | yeşil zeytin 30g=45 |  |
| SAU | Yoğ. Mantı | 310 | 413 | **310** | -25% | yoğurtlu mantı 250g=413 |  |
| SAU | Yoğ.Biber Dolma | 310 | 250 | **310** | +24% | biber dolma 200g=250 |  |
| SAU | Yoğ.Makarna *(diyet)* | 210 | 217 | **210** | -3% | yoğurtlu makarna 200g=280 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Yoğurt | 74 | 74 | **74** | 0% | yoğurt 120g=74 |  |
| SAU | Yoğurt. | 74 | 74 | **74** | 0% | yoğurt 120g=74 |  |
| KYK | Yoğurtlu Biber Kızartma | 240 | 240 | **240** | 0% | yoğurtlu biber kızartma 200g=240 |  |
| SAU | Yoğurtlu Buğday Çorbası | 170 | 165 | **170** | +3% | yoğurtlu buğday çorba 250g=150 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Yoğurtlu Garnitürlü Boncuk Makarna | 300 | 300 | **300** | 0% | boncuk makarna 200g=300 |  |
| SAU | Yoğurtlu Havuç Kızartma | 235 | 312 | **235** | -25% | yoğurtlu havuç kızartma 150g=195 + ×1.6 (SAÜ porsiyon) |  |
| SAU | Yoğurtlu Karışık Kızartma | 418 | 336 | **418** | +24% | yoğurtlu karışık kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| SAU | Yoğurtlu Makarna | 225 | 272 | **225** | -17% | yoğurtlu makarna 200g=280 + ×0.97 (SAÜ porsiyon) |  |
| SAU | Yoğurtlu Mantı | 355 | 413 | **355** | -14% | yoğurtlu mantı 250g=413 |  |
| KYK | Yumurtalı Ekmek | 176 | 176 | **176** | 0% | yumurtalı ekmek 65g=176 |  |
| KYK | Yüksük Çorbası | 180 | 155 | **180** | +16% | yüksük çorba 250g=155 |  |
| SAU | Z.Taze Fasulye *(diyet)* | 124 | 164 | **124** | -24% | zeytinyağlı taze fasulye 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y Barbunya *(diyet)* | 243 | 232 | **243** | +5% | zeytinyağlı barbunya 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y Brokoli *(diyet)* | 133 | 152 | **133** | -12% | zeytinyağlı brokoli 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y Pırasa *(diyet)* | 164 | 199 | **164** | -18% | zeytinyağlı pırasa 200g=170 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y. Barbunya *(diyet)* | 243 | 232 | **243** | +5% | zeytinyağlı barbunya 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y. Brokoli | 200 | 190 | **200** | +5% | zeytinyağlı brokoli 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Z.Y.Barbunya | 349 | 290 | **349** | +20% | zeytinyağlı barbunya 200g=240 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Z.Y.Enginar *(diyet)* | 187 | 187 | **187** | 0% | zeytinyağlı enginar 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zerdeçallı Hindi Kavurma | 347 | 336 | **347** | +3% | zerdeçallı hindi kavurma 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Zerdeçallı tavuk kavurma(püreli) | 400 | 490 | **400** | -18% | zerdeçallı tavuk kavurma 250g=400 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Zeytinli Açma | 304 | 304 | **304** | 0% | zeytinli açma 80g=304 |  |
| SAU | Zeytinyağlı Kereviz | 210 | 204 | **210** | +3% | zeytinyağlı kereviz 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Zyt. Bakla *(diyet)* | 161 | 210 | **161** | -23% | zeytinyağlı bakla 200g=180 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Brüksel Lahana *(diyet)* | 187 | 187 | **187** | 0% | zeytinyağlı brüksel lahana 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Havuç *(diyet)* | 160 | 175 | **160** | -9% | zeytinyağlı havuç 200g=150 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Pırasa *(diyet)* | 150 | 199 | **150** | -25% | zeytinyağlı pırasa 200g=170 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Taze Fasulye *(diyet)* | 124 | 164 | **124** | -24% | zeytinyağlı taze fasulye 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |

## Sitede değeri olmayanlar (hesaplandı)
| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |
|---|---|---|---|---|---|---|---|
| SAU | Abant Kebabı | – | 322 | **322** |  | abant kebap 250g=350 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Adana Kebap | – | 540 | **540** |  | adana kebap 200g=540 |  |
| KYK | Adana Kebap + Lavaş + Acılı Ezme | – | 743 | **743** |  | adana kebap 200g=540 + lavaş (yan) 60g=168 + acılı ezme (yan) 50g=35 |  |
| KYK | Adana Kebap + Lavaş + Domates + Biber | – | 719 | **719** |  | adana kebap 200g=540 + lavaş (yan) 60g=168 + domates (yan) 40g=7 + biber (yan) 20g=4 |  |
| KYK | Adana Kebap + Lavaş + Közlenmiş Domates Biber | – | 732 | **732** |  | adana kebap 200g=540 + lavaş (yan) 60g=168 + közlenmiş domates biber (yan) 60g=24 |  |
| KYK | Adana Kebap + Pişmiş Biber + Domates + Lavaş | – | 727 | **727** |  | adana kebap 200g=540 + pişmiş biber (yan) 30g=12 + domates (yan) 40g=7 + lavaş (yan) 60g=168 |  |
| KYK | Ağlayan Pasta | – | 348 | **348** |  | ağlayan pasta 120g=348 |  |
| KYK | Arapaşı | – | 138 | **138** |  | arapaşı 250g=138 |  |
| KYK | Arpa Şehriye Salatası | – | 130 | **130** |  | arpa şehriye salata 100g=130 |  |
| SAU | Avcı Usulü Tavuk | – | 288 | **288** |  | avcı usulü tavuk 250g=300 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Aysberg Salata | – | 16 | **16** |  | aysberg salata 50g=16 |  |
| KYK | Babagannuş | – | 110 | **110** |  | babagannuş 100g=110 |  |
| KYK | Bahar Pilavı | – | 233 | **233** |  | bahar pilav 150g=233 |  |
| KYK | Bahçıvan Kebabı | – | 325 | **325** |  | bahçıvan kebap 250g=325 |  |
| KYK | Bal + Tereyağ | – | 133 | **133** |  | bal 20g=61 + tereyağı 10g=72 |  |
| KYK | Bal ve Tereyağ | – | 133 | **133** |  | bal 20g=61 + tereyağı 10g=72 |  |
| KYK | Balık | – | 285 | **285** |  | balık 150g=285 |  |
| SAU | balık ızgara (garnitür) | – | 444 | **444** |  | balık ızgara 150g=270 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Ballı Balım Tatlısı | – | 318 | **318** |  | ballı balım tatlı 100g=300 + ×1.06 (SAÜ porsiyon) |  |
| KYK | Barbunya Yemeği | – | 240 | **240** |  | barbunya 200g=240 |  |
| SAU | Başemelli Köfte | – | 413 | **413** |  | beşamelli köfte 250g=475 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Beğendili Köfte | – | 392 | **392** |  | beğendili köfte 250g=450 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Beşamel Soslu Sebzeli Tavuk | – | 350 | **350** |  | beşamel soslu sebzeli tavuk 250g=350 |  |
| SAU | beşamelli köfte | – | 413 | **413** |  | beşamelli köfte 250g=475 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Biber Dolma | – | 250 | **250** |  | biber dolma 200g=250 |  |
| KYK | Bitki Çayı | – | 0 | **0** |  | bitki çayı 1g=0 |  |
| SAU | Bolonez Soslu Kalem Makarna | – | 291 | **291** |  | makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Borani | – | 85 | **85** |  | borani 100g=85 |  |
| SAU | Borş Çorbası *(diyet)* | – | 121 | **121** |  | çorba 250g=138 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Börülce Salatası | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Browni | – | 480 | **480** |  | brownie 120g=480 |  |
| SAU | Buğday Salata | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| SAU | but tavuk şiş (domates, yeşil biber) | – | 401 | **401** |  | but tavuk şiş 200g=390 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 |  |
| SAU | Cacık (Dış birimlerde ayran) | – | 75 | **75** |  | cacık 150g=75 |  |
| KYK | Çay | – | 0 | **0** |  | çay 1g=0 |  |
| KYK | Çeçil-Dil-Tel Peynir | – | 120 | **120** |  | yöresel peynir 40g=120 |  |
| KYK | Çeçil-Dil-Tel-Örgü Peynir | – | 120 | **120** |  | yöresel peynir 40g=120 |  |
| SAU | Çeşmi nigar çorbası *(diyet)* | – | 154 | **154** |  | çeşmi nigar çorba 250g=175 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Çıtır Tavuk (Coleslaw Garnitür) | – | 592 | **592** |  | çıtır tavuk 200g=520 + coleslaw garnitür (yan) 60g=72 |  |
| SAU | Çıtır Tavuk /Gar | – | 650 | **650** |  | çıtır tavuk 200g=520 + garnitür (yan) 100g=130 |  |
| KYK | Çiftlik Köfte | – | 475 | **475** |  | çiftlik köfte 250g=475 |  |
| SAU | Çiftlik Köfte | – | 327 | **327** |  | çiftlik köfte 200g=380 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Çikolatalı Kremalı Yaş Pasta | – | 360 | **360** |  | çikolatalı kremalı yaş pasta 120g=360 |  |
| KYK | Çikolatalı Puding | – | 218 | **218** |  | çikolatalı puding 150g=218 |  |
| KYK | Çilek | – | 48 | **48** |  | çilek 150g=48 |  |
| SAU | Çoban Salata. | – | 93 | **93** |  | çoban salata 150g=68 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Çökertme Kebabı | – | 475 | **475** |  | çökertme kebap 250g=475 |  |
| KYK | Domatesli Burgu Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Domatesli Makarna | – | 300 | **300** |  | domatesli makarna 200g=300 |  |
| SAU | dondurma (dış birimlerde meyve) | – | 200 | **200** |  | dondurma 100g=200 |  |
| SAU | dondurma (dış birimlerde yoğurt) | – | 200 | **200** |  | dondurma 100g=200 |  |
| SAU | Dondurma (Merkez yemekhanede)/Meşrubat (Dış birimlerde) | – | 200 | **200** |  | dondurma 100g=200 |  |
| KYK | Ege Salata | – | 128 | **128** |  | ege salata 150g=128 |  |
| KYK | Ekmek Arası Izgara Köfte + Domates Biber | – | 490 | **490** |  | ekmek arası ızgara köfte 200g=490 |  |
| KYK | Elma | – | 88 | **88** |  | elma 170g=88 |  |
| SAU | Elma Kompostosu | – | 160 | **160** |  | komposto 200g=160 |  |
| KYK | Erik | – | 69 | **69** |  | erik 150g=69 |  |
| KYK | Erişte | – | 330 | **330** |  | erişte 200g=330 |  |
| SAU | et çökertme | – | 437 | **437** |  | et çökertme 250g=475 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Et Çökertme Kebabı | – | 475 | **475** |  | et çökertme kebap 250g=475 |  |
| SAU | Et Hamburger | – | 500 | **500** |  | hamburger 200g=500 |  |
| KYK | Et Kavurma + Patates Püresi | – | 685 | **685** |  | et kavurma 250g=575 + patates püre (yan) 100g=110 |  |
| KYK | Et Sote | – | 375 | **375** |  | et sote 250g=375 |  |
| KYK | Et Sote + Patates Püresi | – | 485 | **485** |  | et sote 250g=375 + patates püre (yan) 100g=110 |  |
| KYK | Et Tantuni | – | 420 | **420** |  | et tantuni 200g=420 |  |
| KYK | Et Tantuni + Lavaş + Söğüş | – | 606 | **606** |  | et tantuni 200g=420 + lavaş (yan) 60g=168 + söğüş (yan) 100g=18 |  |
| KYK | Et Tantuni + Lavaş + Turşu + Söğüş | – | 611 | **611** |  | et tantuni 200g=420 + lavaş (yan) 60g=168 + turşu (yan) 30g=5 + söğüş (yan) 100g=18 |  |
| KYK | Et Tantuni + Sandviç Ekmeği + Patates Kızartması + Turşu + Söğüş | – | 929 | **929** |  | et tantuni 200g=420 + sandviç ekmek (yan) 80g=216 + patates kızartma (yan) 100g=270 + turşu (yan) 30g=5 + söğüş (yan) 100g=18 |  |
| KYK | Et Tantuni + Soğan Piyazı | – | 443 | **443** |  | et tantuni 200g=420 + soğan piyaz (yan) 50g=23 |  |
| SAU | Etli Barbunya | – | 303 | **303** |  | etli barbunya 200g=250 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etli Kabak Dolma (Yoğurtlu) | – | 250 | **250** |  | etli kabak dolma 200g=220 + yoğurt sos (yan) 50g=30 |  |
| SAU | Etli Kabak Dolma (Yoğurtlu) *(diyet)* | – | 200 | **200** |  | etli kabak dolma 200g=220 + yoğurt sos (yan) 50g=30 + ×0.8 (diyet) |  |
| SAU | Etli Kış Türlüsü *(diyet)* | – | 215 | **215** |  | etli kış türlü 200g=184 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Etli Patates *(diyet)* | – | 245 | **245** |  | etli patates 200g=210 + ×1.17 (diyet, SAÜ porsiyon) |  |
| KYK | Etli Sultan Kebabı | – | 480 | **480** |  | etli sultan kebap 250g=480 |  |
| SAU | ETSİZ BARBUNYA YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 278 | **278** |  | etsiz barbunya 200g=230 + ×1.21 (SAÜ porsiyon) |  |
| SAU | ETSİZ BARBUNYA YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 278 | **278** |  | etsiz barbunya 200g=230 + ×1.21 (SAÜ porsiyon) |  |
| SAU | ETSİZ BEZELYE YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 248 | **248** |  | etsiz bezelye 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ BİBER DOLMA (MERKEZ YEMEKHANEDE) | – | 270 | **270** |  | etsiz biber dolma 200g=270 |  |
| SAU | ETSİZ BROKOLİ YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 190 | **190** |  | etsiz brokoli 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | etsiz çardak kebabı (Merkez yemekhanede) | – | 350 | **350** |  | etsiz çardak kebap 200g=240 + ×1.46 (SAÜ porsiyon) |  |
| SAU | etsiz ıspanak kavurma (MERKEZ YEMEKHANE) | – | 190 | **190** |  | etsiz ıspanak kavurma 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etsiz Ispanak Sote | – | 190 | **190** |  | etsiz ıspanak sote 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KABAK DOLMA (MERKEZ YEMEKHANEDE) | – | 240 | **240** |  | etsiz kabak dolma 200g=240 |  |
| SAU | Etsiz Kabak Yemeği | – | 190 | **190** |  | etsiz kabak 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KABAK YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 190 | **190** |  | etsiz kabak 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KAĞIT KEBABI (MERKEZ YEMEKHANEDE) | – | 292 | **292** |  | etsiz kağıt kebap 200g=200 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KARNABAHAR YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 190 | **190** |  | etsiz karnabahar 200g=130 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KEREVİZ YEMEĞİ (MERKEZ YEMEKHANE) | – | 204 | **204** |  | etsiz kereviz 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ KURU FASULYE (MERKEZ YEMEKHANEDE) | – | 278 | **278** |  | etsiz kuru fasulye 200g=230 + ×1.21 (SAÜ porsiyon) |  |
| SAU | ETSİZ KURU FASULYE YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 278 | **278** |  | etsiz kuru fasulye 200g=230 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etsiz Lahana Sarma | – | 260 | **260** |  | etsiz lahana sarma 200g=260 |  |
| SAU | ETSİZ MANTAR SOTE (MERKEZ YEMEKHANEDE) | – | 204 | **204** |  | etsiz mantar sote 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | etsiz mantı | – | 375 | **375** |  | etsiz mantı 250g=375 |  |
| SAU | ETSİZ NOHUT (MERKEZ YEMEKHANEDE) | – | 290 | **290** |  | etsiz nohut 200g=240 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Etsiz Nohutlu Ispanak Sote ( Merkez Yemekhane) | – | 248 | **248** |  | etsiz nohutlu ıspanak sote 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ PATATES YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 277 | **277** |  | etsiz patates 200g=190 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etsiz Patlıcan Musakka (Merkez Yemekhane) | – | 365 | **365** |  | patlıcan musakka 200g=250 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ PATLICAN YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 321 | **321** |  | etsiz patlıcan 200g=220 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ PIRASA YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 248 | **248** |  | pırasa 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ PİRİNÇLİ ISPANAK (MERKEZ YEMEKHANEDE) | – | 219 | **219** |  | etsiz pirinçli ıspanak 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ SANDAL SEFASI (MERKEZ YEMEKHANEDE) | – | 336 | **336** |  | etsiz sandal sefası 200g=230 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ SEBZE MUSAKKA (MERKEZ YEMEKHANEDE) | – | 248 | **248** |  | etsiz sebze musakka 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ SEBZE YEMEĞİ (MERKEZ YEMEKHANEDE) | – | 219 | **219** |  | etsiz sebze 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ SEBZELİ PİİNÇ PİLAVI (MERKEZ YEMEKHANEDE) | – | 290 | **290** |  | sebzeli pirinç pilav 150g=225 + ×1.29 (SAÜ porsiyon) |  |
| SAU | etsiz sebzeli pirinç pilavı (Merkez Yemekhane) | – | 290 | **290** |  | sebzeli pirinç pilav 150g=225 + ×1.29 (SAÜ porsiyon) |  |
| SAU | ETSİZ SEBZELİ PİRİNÇ PİLAVI (MERKEZ YEMEKHANEDE) | – | 290 | **290** |  | sebzeli pirinç pilav 150g=225 + ×1.29 (SAÜ porsiyon) |  |
| SAU | ETSİZ TAZE FASULYE (MERKEZ YEMEKHANEDE) | – | 204 | **204** |  | etsiz taze fasulye 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Etsiz Türlü | – | 219 | **219** |  | etsiz türlü 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ TÜRLÜ (MERKEZ YEMEKHANEDE) | – | 219 | **219** |  | etsiz türlü 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ YAZ TÜRLÜSÜ (MERKEZ YEMEKHANE) | – | 219 | **219** |  | etsiz yaz türlü 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | ETSİZ YEŞİL MERCİMEK (MERKEZ YEMEKHANEDE) | – | 266 | **266** |  | etsiz yeşil mercimek 200g=220 + ×1.21 (SAÜ porsiyon) |  |
| SAU | Fasülye Piyazı | – | 269 | **269** |  | fasulye piyaz 150g=195 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Fırın Baget (elma dilim patates) | – | 612 | **612** |  | fırın baget 250g=438 + elma dilim patates (yan) 100g=200 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Fırın Balık | – | 270 | **270** |  | fırın balık 150g=270 |  |
| SAU | fırın balık (garnitür) | – | 444 | **444** |  | fırın balık 150g=270 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Fırın Tavuk Baget (Patates Kızartmalı) | – | 679 | **679** |  | fırın tavuk baget 250g=438 + patates kızartma (yan) 100g=270 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Fırında Balık *(diyet)* | – | 240 | **240** |  | fırında balık 150g=270 + ×0.89 (diyet, SAÜ porsiyon) |  |
| SAU | Fırında Gar. Palamut | – | 316 | **316** |  | fırında garnitürlü palamut 150g=285 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Fırında Köz Sebze + Lavaş | – | 308 | **308** |  | fırında köz sebze 200g=140 + lavaş (yan) 60g=168 |  |
| SAU | Fırında sebzeli tavuk | – | 276 | **276** |  | fırında sebzeli tavuk 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Fırında Tavuk | – | 456 | **456** |  | fırında tavuk 250g=475 + ×0.96 (SAÜ porsiyon) |  |
| SAU | fırında tavuk baget (mantarlı) | – | 420 | **420** |  | fırında tavuk baget 250g=438 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Fırında Uskumru | – | 315 | **315** |  | fırında uskumru 150g=315 |  |
| KYK | Garnitürlü Yoğurtlu Boncuk Makarna | – | 410 | **410** |  | yoğurtlu boncuk makarna 200g=280 + garnitür (yan) 100g=130 |  |
| KYK | Hasanpaşa Köfte | – | 340 | **340** |  | hasanpaşa köfte 200g=340 |  |
| KYK | Hatay Usulü Biberli Ekmek | – | 383 | **383** |  | hatay usulü biberli ekmek 150g=383 |  |
| KYK | Helva | – | 200 | **200** |  | helva 40g=200 |  |
| SAU | hindi etli çardak kebabı | – | 324 | **324** |  | hindi etli çardak kebap 250g=338 + ×0.96 (SAÜ porsiyon) |  |
| SAU | hindi etli kağıt kebabı | – | 276 | **276** |  | hindi etli kağıt kebap 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| SAU | hindi etli orman kebabı | – | 276 | **276** |  | hindi etli orman kebap 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| SAU | hindi etli orman kebabı | – | 276 | **276** |  | hindi etli orman kebap 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Hindi Kavurma (püreli) | – | 454 | **454** |  | hindi kavurma 250g=363 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Hindi Külbastı (Domates, Yeşil Biber) | – | 341 | **341** |  | hindi külbastı 200g=330 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 |  |
| SAU | Hindi Külbastı (Garnitür) | – | 460 | **460** |  | hindi külbastı 200g=330 + garnitür (yan) 100g=130 |  |
| SAU | Hindi Pane (Garnitür) | – | 590 | **590** |  | hindi pane 200g=460 + garnitür (yan) 100g=130 |  |
| KYK | Ispanak Borani | – | 170 | **170** |  | ıspanak borani 200g=170 |  |
| KYK | Ispanak Yemeği | – | 130 | **130** |  | ıspanak 200g=130 |  |
| KYK | Ispanaklı Kiş | – | 500 | **500** |  | ıspanaklı kiş 200g=500 |  |
| SAU | Ispanaklı Patates Çorba *(diyet)* | – | 110 | **110** |  | ıspanaklı patates çorba 250g=125 + ×0.88 (diyet, SAÜ porsiyon) |  |
| KYK | Izgara Köfte | – | 480 | **480** |  | ızgara köfte 200g=480 |  |
| KYK | Izgara Köfte + Elma Dilim Patates | – | 680 | **680** |  | ızgara köfte 200g=480 + elma dilim patates (yan) 100g=200 |  |
| KYK | Izgara Köfte + Izgara Domates Biber | – | 504 | **504** |  | ızgara köfte 200g=480 + ızgara domates biber (yan) 60g=24 |  |
| KYK | Izgara Köfte + Közlenmiş Biber + Domates | – | 499 | **499** |  | ızgara köfte 200g=480 + közlenmiş biber (yan) 30g=12 + domates (yan) 40g=7 |  |
| KYK | Izgara Köfte + Patates Kızartması | – | 750 | **750** |  | ızgara köfte 200g=480 + patates kızartma (yan) 100g=270 |  |
| SAU | İMAM BAYILDI (ETSİZ) (MERKEZ YEMEKHANEDE) | – | 350 | **350** |  | imam bayıldı 200g=240 + ×1.46 (SAÜ porsiyon) |  |
| SAU | İMAM BAYILDI (MERKEZ YEMEKHANEDE) | – | 350 | **350** |  | imam bayıldı 200g=240 + ×1.46 (SAÜ porsiyon) |  |
| KYK | İnegöl Köfte + Soğan Piyazı + Lavaş | – | 691 | **691** |  | inegöl köfte 200g=500 + soğan piyaz (yan) 50g=23 + lavaş (yan) 60g=168 |  |
| KYK | İslak Kek | – | 190 | **190** |  | kek 50g=190 |  |
| SAU | Kabak Graten | – | 307 | **307** |  | kabak graten 200g=210 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Kabak Kalye | – | 140 | **140** |  | kabak kalye 200g=140 |  |
| SAU | Kabak Yemeği *(diyet)* | – | 152 | **152** |  | kabak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| KYK | Kadınbudu Köfte | – | 460 | **460** |  | kadınbudu köfte 200g=460 |  |
| SAU | kadınbudu köfte (ezme) | – | 426 | **426** |  | kadınbudu köfte 200g=460 + ezme (yan) 50g=35 + ×0.86 (SAÜ porsiyon) |  |
| SAU | kadınbudu köfte (püre) | – | 490 | **490** |  | kadınbudu köfte 200g=460 + patates püre (yan) 100g=110 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Kadınbudu Köfte + Elma Dilim Patates | – | 660 | **660** |  | kadınbudu köfte 200g=460 + elma dilim patates (yan) 100g=200 |  |
| KYK | Kadınbudu Köfte + Fırında Elma Dilim Patates | – | 635 | **635** |  | kadınbudu köfte 200g=460 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Kadınbudu Köfte + Patates Kızartması | – | 730 | **730** |  | kadınbudu köfte 200g=460 + patates kızartma (yan) 100g=270 |  |
| KYK | Kadınbudu Köfte + Pişmiş Biber ve Domates | – | 484 | **484** |  | kadınbudu köfte 200g=460 + pişmiş biber ve domates (yan) 60g=24 |  |
| KYK | Kadınbudu Köfte + Pişmiş Karışık Sebze | – | 520 | **520** |  | kadınbudu köfte 200g=460 + pişmiş karışık sebze (yan) 100g=60 |  |
| KYK | Kakaolu Puding | – | 210 | **210** |  | kakaolu puding 150g=210 |  |
| SAU | Kakaolu Puding-Birimlere Meyve Suyu | – | 107 | **107** |  | meyve suyu 200g=96 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Kakaolu Puding/Birimlere Limonata | – | 210 | **210** |  | kakaolu puding 150g=210 |  |
| KYK | Kalburabastı | – | 400 | **400** |  | kalburabastı 100g=400 |  |
| SAU | Kalem Makarna | – | 291 | **291** |  | makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| SAU | karalahana çorbası *(diyet)* | – | 121 | **121** |  | çorba 250g=138 + ×0.88 (diyet, SAÜ porsiyon) |  |
| KYK | Karışık Dolma | – | 240 | **240** |  | karışık dolma 200g=240 |  |
| KYK | Karışık Sebze Kızartma | – | 300 | **300** |  | karışık sebze kızartma 200g=300 |  |
| KYK | Karnabahar Graten | – | 230 | **230** |  | karnabahar graten 200g=230 |  |
| KYK | Karnıyarık | – | 270 | **270** |  | karnıyarık 200g=270 |  |
| KYK | Kaşarlı Domates Çorbası | – | 163 | **163** |  | kaşarlı domates çorba 250g=163 |  |
| KYK | Kayseri Mantı | – | 425 | **425** |  | kayseri mantı 250g=425 |  |
| KYK | Kemalpaşa | – | 320 | **320** |  | kemalpaşa 100g=320 |  |
| KYK | Kemalpaşa Tatlısı | – | 320 | **320** |  | kemalpaşa tatlı 100g=320 |  |
| SAU | Kereviz Çorba | – | 110 | **110** |  | kereviz çorba 250g=100 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Kereviz Çorba *(diyet)* | – | 88 | **88** |  | kereviz çorba 250g=100 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Kereviz Salata *(diyet)* | – | 66 | **66** |  | salata 150g=60 + ×1.1 (diyet, SAÜ porsiyon) |  |
| SAU | Kereviz Salatası | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Kereviz Yemeği | – | 140 | **140** |  | kereviz 200g=140 |  |
| SAU | Kırmızı Lahana-Havuç Salata | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Kırmızı Mercimek Çorba | – | 193 | **193** |  | kırmızı mercimek çorba 250g=175 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Kısır | – | 150 | **150** |  | kısır 100g=150 |  |
| SAU | Kıy.Ispanak | – | 219 | **219** |  | kıymalı ıspanak 200g=150 + ×1.46 (SAÜ porsiyon) |  |
| SAU | kıymalı biber dolma *(diyet)* | – | 200 | **200** |  | kıymalı biber dolma 200g=250 + ×0.8 (diyet) |  |
| SAU | kıymalı kabak kalye *(diyet)* | – | 187 | **187** |  | kıymalı kabak kalye 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Kıymalı Kabak Kalye *(diyet)* | – | 187 | **187** |  | kıymalı kabak kalye 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Kıymalı Nohutlu Ispanak Sote | – | 277 | **277** |  | kıymalı nohutlu ıspanak sote 200g=190 + ×1.46 (SAÜ porsiyon) |  |
| SAU | kıymalı semizotu/yoğurt *(diyet)* | – | 248 | **248** |  | kıymalı semizotu 200g=150 + yoğurt (yan) 100g=62 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Komposto | – | 160 | **160** |  | komposto 200g=160 |  |
| KYK | Köfteli İslim Kebabı | – | 300 | **300** |  | köfteli islim kebap 200g=300 |  |
| SAU | Köri Soslu Hindi Kavurma | – | 336 | **336** |  | köri soslu hindi kavurma 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Köri Soslu Makarna | – | 320 | **320** |  | köri soslu makarna 200g=320 |  |
| KYK | Köri Soslu Penne Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | KÖRİ SOSLU TAVUK KAVURMA/GAR | – | 509 | **509** |  | köri soslu tavuk kavurma 250g=400 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Körili Kalem Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Körili Penne Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | körili tavuk kavurma (püre) | – | 514 | **514** |  | tavuk kavurma 250g=425 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Kösi Soslu Makarna | – | 300 | **300** |  | soslu makarna 200g=300 |  |
| KYK | Köz Patlıcan Salatası | – | 80 | **80** |  | köz patlıcan salata 100g=80 |  |
| KYK | Közbiber Çorbası | – | 113 | **113** |  | közbiber çorba 250g=113 |  |
| KYK | Kremalı Mantar Çorbası | – | 138 | **138** |  | kremalı mantar çorba 250g=138 |  |
| KYK | Kremalı Patates Graten | – | 280 | **280** |  | kremalı patates graten 200g=280 |  |
| KYK | Kuru Cacık | – | 143 | **143** |  | kuru cacık 150g=143 |  |
| SAU | Kuru Köfte (Domates Biber) | – | 441 | **441** |  | kuru köfte 200g=500 + domates biber (yan) 60g=13 + ×0.86 (SAÜ porsiyon) |  |
| SAU | kuru köfte (elma dilim patates) | – | 602 | **602** |  | kuru köfte 200g=500 + elma dilim patates (yan) 100g=200 + ×0.86 (SAÜ porsiyon) |  |
| SAU | kuru köfte (marul, havuç) | – | 444 | **444** |  | kuru köfte 200g=500 + marul (yan) 30g=5 + havuç (yan) 30g=12 + ×0.86 (SAÜ porsiyon) |  |
| SAU | Kuru Köfte (Patates Kızartmalı) | – | 662 | **662** |  | kuru köfte 200g=500 + patates kızartma (yan) 100g=270 + ×0.86 (SAÜ porsiyon) |  |
| KYK | Kuru Patlıcan Dolma | – | 280 | **280** |  | kuru patlıcan dolma 200g=280 |  |
| SAU | Kuru Üzüm Hoşafı | – | 190 | **190** |  | kuru üzüm hoşaf 200g=190 |  |
| SAU | Kuskus Salata | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Kuşbaşılı Patlıcan Kebabı | – | 363 | **363** |  | kuşbaşılı patlıcan kebap 250g=363 |  |
| SAU | Lahana Sarma *(diyet)* | – | 184 | **184** |  | lahana sarma 200g=230 + ×0.8 (diyet) |  |
| KYK | Lavaş Kebabı | – | 575 | **575** |  | lavaş kebap 250g=575 |  |
| SAU | Limonata | – | 100 | **100** |  | limonata 200g=90 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Limonata - Meyve Suyu | – | 93 | **93** |  | ortalama 200g=93 |  |
| KYK | Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | makarna salatası | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Mantar Graten | – | 240 | **240** |  | mantar graten 200g=240 |  |
| SAU | Mantar Soslu Köfte | – | 392 | **392** |  | mantar soslu köfte 250g=450 + ×0.87 (SAÜ porsiyon) |  |
| SAU | mantarlı etli bezelye yemeği *(diyet)* | – | 234 | **234** |  | mantarlı etli bezelye 200g=200 + ×1.17 (diyet, SAÜ porsiyon) |  |
| KYK | Mantarlı Omlet | – | 248 | **248** |  | mantarlı omlet 150g=248 |  |
| KYK | Mantarlı Tavuk | – | 300 | **300** |  | mantarlı tavuk 250g=300 |  |
| KYK | Marul Salatası | – | 32 | **32** |  | marul salata 100g=32 |  |
| KYK | Meksika Usulü Tavuk + Çıtır Patates | – | 670 | **670** |  | meksika usulü tavuk 250g=400 + çıtır patates (yan) 100g=270 |  |
| KYK | Mercimek Köftesi | – | 150 | **150** |  | mercimek köfte 100g=150 |  |
| SAU | Mevsim Balık ( Roka-soğan gar.) | – | 461 | **461** |  | mevsim balık 150g=285 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Mevsim Salata | – | 38 | **38** |  | mevsim salata 100g=38 |  |
| KYK | Mevsim Türlü | – | 160 | **160** |  | mevsim türlü 200g=160 |  |
| SAU | Meyane Pilavı | – | 319 | **319** |  | meyane pilav 150g=248 + ×1.29 (SAÜ porsiyon) |  |
| SAU | Meyve- Yoğurt *(diyet)* | – | 67 | **67** |  | ortalama 145g=84 + ×0.8 (diyet) |  |
| SAU | Meyve-Ayran *(diyet)* | – | 68 | **68** |  | ortalama 185g=85 + ×0.8 (diyet) |  |
| SAU | Meyve-salata *(diyet)* | – | 61 | **61** |  | ortalama 160g=77 + ×0.8 (diyet) |  |
| SAU | Meyve-Yoğurt *(diyet)* | – | 67 | **67** |  | ortalama 145g=84 + ×0.8 (diyet) |  |
| SAU | Mezgit Pane | – | 350 | **350** |  | mezgit pane 150g=315 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Mezgit Pane (Patates Salatası) | – | 477 | **477** |  | mezgit pane 150g=315 + patates salata (yan) 100g=115 + ×1.11 (SAÜ porsiyon) |  |
| SAU | Mezgit Tava (Marul, Havuç) | – | 352 | **352** |  | mezgit tava 150g=300 + marul (yan) 30g=5 + havuç (yan) 30g=12 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Muz | – | 107 | **107** |  | muz 120g=107 |  |
| SAU | Muz | – | 107 | **107** |  | muz 120g=107 |  |
| KYK | Muzlu Yaş Pasta | – | 324 | **324** |  | muzlu yaş pasta 120g=324 |  |
| KYK | Müceddere | – | 290 | **290** |  | müceddere 200g=290 |  |
| SAU | Mürdüm Eriği | – | 69 | **69** |  | mürdüm erik 150g=69 |  |
| SAU | NEKTARİN ŞEFTALİ | – | 66 | **66** |  | şeftali 170g=66 |  |
| SAU | nohut piyazı | – | 269 | **269** |  | fasulye piyaz 150g=195 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Nohutlu Pirinç Pilavı | – | 240 | **240** |  | nohutlu pirinç pilav 150g=240 |  |
| SAU | Nohutlu Pirinç Pilavı | – | 310 | **310** |  | nohutlu pirinç pilav 150g=240 + ×1.29 (SAÜ porsiyon) |  |
| KYK | Orman Kebabı | – | 325 | **325** |  | orman kebap 250g=325 |  |
| KYK | Orman Kebap | – | 325 | **325** |  | orman kebap 250g=325 |  |
| SAU | Orman Kebap | – | 299 | **299** |  | orman kebap 250g=325 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Paçanga Böreği | – | 348 | **348** |  | paçanga börek 120g=348 |  |
| SAU | pane hindi fileto (limon, ezme) | – | 495 | **495** |  | pane hindi fileto 200g=460 + ezme (yan) 50g=35 |  |
| SAU | Pane Hindi Fleto (Ezme) | – | 495 | **495** |  | pane hindi fileto 200g=460 + ezme (yan) 50g=35 |  |
| KYK | Patates Köftesi | – | 370 | **370** |  | patates köfte 200g=370 |  |
| KYK | Patates Oturtma | – | 250 | **250** |  | patates oturtma 200g=250 |  |
| KYK | Patatesli Börek | – | 300 | **300** |  | patatesli börek 120g=300 |  |
| KYK | Patatesli Yumurta | – | 263 | **263** |  | patatesli yumurta 150g=263 |  |
| KYK | Patlıcan Kebabı | – | 350 | **350** |  | patlıcan kebap 250g=350 |  |
| KYK | Patlıcan Musakka | – | 250 | **250** |  | patlıcan musakka 200g=250 |  |
| SAU | Patlıcan Salatası *(diyet)* | – | 64 | **64** |  | patlıcan salata 100g=80 + ×0.8 (diyet) |  |
| SAU | pembe salata *(diyet)* | – | 66 | **66** |  | salata 150g=60 + ×1.1 (diyet, SAÜ porsiyon) |  |
| SAU | Pembe Sultan | – | 240 | **240** |  | pembe sultan 150g=240 |  |
| KYK | Penne Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | peynir tatlısı | – | 339 | **339** |  | peynir tatlı 100g=320 + ×1.06 (SAÜ porsiyon) |  |
| KYK | Peynir Tatlısı | – | 320 | **320** |  | peynir tatlı 100g=320 |  |
| KYK | Peynirli Erişte | – | 360 | **360** |  | peynirli erişte 200g=360 |  |
| SAU | peynirli kalem böreği | – | 360 | **360** |  | peynirli kalem börek 120g=360 |  |
| SAU | Piliç Fajita | – | 408 | **408** |  | piliç fajita 250g=425 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Piliç Pirzola (Domates Biber ) | – | 517 | **517** |  | piliç pirzola 250g=525 + domates biber (yan) 60g=13 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Piliç Topkapı | – | 438 | **438** |  | piliç topkapı 250g=438 |  |
| KYK | Pirinç Çorbası | – | 113 | **113** |  | pirinç çorba 250g=113 |  |
| SAU | portakallı kereviz yemeği | – | 234 | **234** |  | portakallı kereviz 200g=160 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Portakallı Revani | – | 300 | **300** |  | portakallı revani 100g=300 |  |
| SAU | Pür.Tas.Kebabı | – | 423 | **423** |  | tas kebap 250g=350 + patates püre (yan) 100g=110 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Püreli Hindi Çöp Şiş | – | 440 | **440** |  | hindi çöp şiş 200g=330 + patates püre (yan) 100g=110 |  |
| KYK | Reçel Çeşitleri | – | 50 | **50** |  | reçel 20g=50 |  |
| SAU | Roka Salatası | – | 79 | **79** |  | roka salata 150g=57 + ×1.38 (SAÜ porsiyon) |  |
| KYK | Rosto Köfte + Patates Püresi | – | 470 | **470** |  | rosto köfte 200g=360 + patates püre (yan) 100g=110 |  |
| KYK | Rus Salatası | – | 165 | **165** |  | rus salata 100g=165 |  |
| SAU | Rus Salatası | – | 165 | **165** |  | rus salata 100g=165 |  |
| KYK | Sade Açma | – | 304 | **304** |  | sade açma 80g=304 |  |
| SAU | Salata- Yoğurt *(diyet)* | – | 54 | **54** |  | ortalama 135g=67 + ×0.8 (diyet) |  |
| SAU | Salçalı Biftek *(diyet)* | – | 294 | **294** |  | salçalı biftek 250g=400 + ×0.74 (diyet, SAÜ porsiyon) |  |
| KYK | Salçalı Kalem Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Salçalı Kelebek Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Salçalı Makarna | – | 300 | **300** |  | salçalı makarna 200g=300 |  |
| SAU | Salçalı Makarna | – | 291 | **291** |  | salçalı makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Salçalı Penne Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | salçalı sebze çorba | – | 110 | **110** |  | salçalı sebze çorba 250g=100 + ×1.1 (SAÜ porsiyon) |  |
| SAU | Salçalı sebze çorba | – | 110 | **110** |  | salçalı sebze çorba 250g=100 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Salçalı Spagetti | – | 300 | **300** |  | salçalı spagetti 200g=300 |  |
| SAU | Salçalı Tel Şehriye Çorba | – | 124 | **124** |  | salçalı tel şehriye çorba 250g=113 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Sebze Köftesi | – | 340 | **340** |  | sebze köfte 200g=340 |  |
| SAU | sebze musakka | – | 248 | **248** |  | sebze musakka 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Sebze Musakka | – | 248 | **248** |  | sebze musakka 200g=170 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Sebze Sote *(diyet)* | – | 52 | **52** |  | sebze sote 100g=65 + ×0.8 (diyet) |  |
| SAU | Sebzeli Bahçıvan Kebap | – | 299 | **299** |  | bahçıvan kebap 250g=325 + ×0.92 (SAÜ porsiyon) |  |
| KYK | Sebzeli Bulgur Pilavı | – | 260 | **260** |  | sebzeli bulgur pilav 200g=260 |  |
| SAU | Sebzeli Dizi Köfte | – | 348 | **348** |  | sebzeli dizi köfte 250g=400 + ×0.87 (SAÜ porsiyon) |  |
| SAU | Sebzeli Fırın Hindi | – | 300 | **300** |  | sebzeli fırın hindi 250g=313 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Sebzeli Haşlama Tavuk Yemeği | – | 263 | **263** |  | sebzeli haşlama tavuk 250g=263 |  |
| SAU | Sebzeli Kuskus *(diyet)* | – | 233 | **233** |  | sebzeli kuskus 200g=300 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Sebzeli Makarna (Merkez Yemekhane) | – | 272 | **272** |  | sebzeli makarna 200g=280 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Sebzeli Mantarlı Tavuk | – | 288 | **288** |  | sebzeli mantarlı tavuk 250g=288 |  |
| SAU | Selanik Köfte | – | 381 | **381** |  | selanik köfte 250g=438 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Soğan Çorbası | – | 113 | **113** |  | soğan çorba 250g=113 |  |
| KYK | Sosis Kokteyl | – | 250 | **250** |  | sosis kokteyl 100g=250 |  |
| KYK | Sosis Kokteyl Kızartma | – | 270 | **270** |  | sosis kızartma 100g=270 |  |
| KYK | Sosis Kokteyl(salçalı veya Kızartma) | – | 250 | **250** |  | sosis kokteyl 100g=250 |  |
| KYK | Sosis Kokteyl(salçalı veya Kızartma)veya Menemen | – | 208 | **208** |  | ortalama 125g=208 |  |
| KYK | Sosis Kokteyl(salçalı veya Kızartma)veya Pişi | – | 224 | **224** |  | ortalama 80g=224 |  |
| KYK | Sosis Kokteyl(salçalı) | – | 230 | **230** |  | salçalı sosis 100g=230 |  |
| KYK | Sosisli Milföy Börek | – | 384 | **384** |  | sosisli milföy börek 120g=384 |  |
| KYK | Sosisli Patates Kızartması | – | 383 | **383** |  | sosisli patates kızartma 150g=383 |  |
| SAU | soslu boncuk makarna *(diyet)* | – | 233 | **233** |  | boncuk makarna 200g=300 + ×0.78 (diyet, SAÜ porsiyon) |  |
| SAU | Soslu Hindi Biftek/Püre | – | 410 | **410** |  | soslu hindi biftek 200g=300 + patates püre (yan) 100g=110 |  |
| SAU | Soslu hindi/pat kız. | – | 595 | **595** |  | soslu hindi 250g=350 + patates kızartma (yan) 100g=270 + ×0.96 (SAÜ porsiyon) |  |
| SAU | SOSLU KARIŞIK KIZARTMA(MERKEZ YEMEKHANEDE) | – | 336 | **336** |  | soslu karışık kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| SAU | Soslu Köfte | – | 370 | **370** |  | soslu köfte 250g=425 + ×0.87 (SAÜ porsiyon) |  |
| SAU | soslu penne makarna | – | 291 | **291** |  | makarna 200g=300 + ×0.97 (SAÜ porsiyon) |  |
| KYK | Soslu Penne Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| SAU | Soslu Sebze Kızartma | – | 336 | **336** |  | soslu sebze kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| SAU | SOSLU SEBZE KIZARTMA (MERKEZ YEMEKHANEDE) | – | 336 | **336** |  | soslu sebze kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| SAU | Soslu Sebzeli Hindi | – | 276 | **276** |  | soslu sebzeli hindi 250g=288 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Soslu Spagetti | – | 300 | **300** |  | soslu spagetti 200g=300 |  |
| SAU | soslu tavuk biftek/garnitür | – | 450 | **450** |  | soslu tavuk biftek 200g=320 + garnitür (yan) 100g=130 |  |
| SAU | soslu tavuk biftek/patates kızartması | – | 590 | **590** |  | soslu tavuk biftek 200g=320 + patates kızartma (yan) 100g=270 |  |
| SAU | Soya Soslu Hindi Kavurma | – | 336 | **336** |  | soya soslu hindi kavurma 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| SAU | soya soslu hindi kavurma (püreli) | – | 442 | **442** |  | soya soslu hindi kavurma 250g=350 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Soya Soslu Hindi Sote | – | 288 | **288** |  | soya soslu hindi sote 250g=300 + ×0.96 (SAÜ porsiyon) |  |
| SAU | soya soslu tavuk kavurma (püre) | – | 490 | **490** |  | soya soslu tavuk kavurma 250g=400 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Su | – | 0 | **0** |  | su 500g=0 |  |
| KYK | Sucuklu Yumurta | – | 375 | **375** |  | sucuklu yumurta 150g=375 |  |
| KYK | Supangle | – | 240 | **240** |  | supangle 150g=240 |  |
| SAU | Susamlı Tavuk Kavurma | – | 408 | **408** |  | tavuk kavurma 250g=425 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Susamlı Tavuk Kızartma | – | 576 | **576** |  | tavuk kızartma 250g=600 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Sürülebilir Çikolata | – | 108 | **108** |  | sürülebilir çikolata 20g=108 |  |
| SAU | Sütlaç (Dış Birimlerde Kemal Paşa) | – | 195 | **195** |  | sütlaç 150g=195 |  |
| SAU | Sütlaç (Dış Birimlere Yoğurt) | – | 195 | **195** |  | sütlaç 150g=195 |  |
| KYK | Sütlü İrmik Tatlısı | – | 210 | **210** |  | sütlü irmik tatlı 150g=210 |  |
| SAU | Sütlü Mantar Çorba | – | 138 | **138** |  | sütlü mantar çorba 250g=125 + ×1.1 (SAÜ porsiyon) |  |
| KYK | Şam Tatlısı | – | 330 | **330** |  | şam tatlı 100g=330 |  |
| SAU | ŞEFİN TAVASI TAVUK | – | 360 | **360** |  | şefin tavası tavuk 250g=375 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Şehriye Çorbası | – | 113 | **113** |  | şehriye çorba 250g=113 |  |
| KYK | Şehriyeli Bulgur Pilavı | – | 284 | **284** |  | şehriyeli bulgur pilav 200g=284 |  |
| KYK | Şehriyeli Pirinç Pilavı | – | 248 | **248** |  | şehriyeli pirinç pilav 150g=248 |  |
| KYK | Şehzade Kebabı | – | 475 | **475** |  | şehzade kebap 250g=475 |  |
| KYK | Şinitzel + Elma Dilim Patates | – | 690 | **690** |  | şinitzel 200g=490 + elma dilim patates (yan) 100g=200 |  |
| KYK | Şinitzel + Patates Kızartması + Karışık Salata | – | 784 | **784** |  | şinitzel 200g=490 + patates kızartma (yan) 100g=270 + karışık salata (yan) 60g=24 |  |
| KYK | Tahinli Kabak Tatlısı | – | 480 | **480** |  | tahinli kabak tatlı 200g=480 |  |
| KYK | Tahinli Pekmez | – | 86 | **86** |  | tahinli pekmez 20g=86 |  |
| KYK | Tas Kebabı | – | 350 | **350** |  | tas kebap 250g=350 |  |
| KYK | Tas Kebabı + Patates Püresi | – | 460 | **460** |  | tas kebap 250g=350 + patates püre (yan) 100g=110 |  |
| KYK | Tavuk Baby | – | 550 | **550** |  | tavuk baby 250g=550 |  |
| SAU | Tavuk Baget *(diyet)* | – | 336 | **336** |  | tavuk baget 250g=438 + ×0.77 (diyet, SAÜ porsiyon) |  |
| KYK | Tavuk Burger | – | 600 | **600** |  | tavuk burger 250g=600 |  |
| SAU | Tavuk Burger/Coleslaw Salata | – | 504 | **504** |  | tavuk burger 200g=480 + salata (yan) 60g=24 |  |
| SAU | tavuk but şiş | – | 390 | **390** |  | tavuk but şiş 200g=390 |  |
| SAU | Tavuk but şiş (Marul, Havuç) | – | 407 | **407** |  | tavuk but şiş 200g=390 + marul (yan) 30g=5 + havuç (yan) 30g=12 |  |
| SAU | tavuk but şiş (patates kızartma) | – | 660 | **660** |  | tavuk but şiş 200g=390 + patates kızartma (yan) 100g=270 |  |
| SAU | Tavuk Cordon Bleu (Domates, Yeşil Biber) | – | 511 | **511** |  | tavuk cordon bleu 200g=500 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 |  |
| SAU | Tavuk Cordon Bleu (Garnitürlü) | – | 630 | **630** |  | tavuk cordon bleu 200g=500 + garnitür (yan) 100g=130 |  |
| SAU | tavuk cordon bleu (patates kızartma) | – | 770 | **770** |  | tavuk cordon bleu 200g=500 + patates kızartma (yan) 100g=270 |  |
| SAU | tavuk döner (domates- yeşil biber) | – | 393 | **393** |  | tavuk döner 200g=380 + domates biber (yan) 60g=13 |  |
| SAU | Tavuk Döner (Havuç Kırmızı Lahana) | – | 398 | **398** |  | tavuk döner 200g=380 + havuç kırmızı lahana (yan) 50g=18 |  |
| SAU | Tavuk Döner (Marul, Havuç) | – | 397 | **397** |  | tavuk döner 200g=380 + marul (yan) 30g=5 + havuç (yan) 30g=12 |  |
| SAU | Tavuk Döner(Kornişon Turşu) | – | 385 | **385** |  | tavuk döner 200g=380 + kornişon turşu (yan) 30g=5 |  |
| SAU | TAVUK DÖNER/TAVUK ŞİNİTZEL/TAVUK CORDON BLEU | – | 457 | **457** |  | ortalama 200g=457 |  |
| SAU | Tavuk Etli Ağa Kebabı | – | 360 | **360** |  | tavuk etli ağa kebap 250g=375 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Ağa Kebabı (Garnitürlü) | – | 485 | **485** |  | tavuk etli ağa kebap 250g=375 + garnitür (yan) 100g=130 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Çökertme Kebabı | – | 437 | **437** |  | çökertme kebap 250g=475 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Mengen Kebabı | – | 336 | **336** |  | tavuk etli mengen kebap 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Sultan Kebabı | – | 442 | **442** |  | etli sultan kebap 250g=480 + ×0.92 (SAÜ porsiyon) |  |
| SAU | Tavuk Etli Şehriyeli Güveç | – | 336 | **336** |  | tavuk etli şehriyeli güveç 250g=350 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Tavuk Göğsü | – | 350 | **350** |  | tavuk göğsü 250g=350 |  |
| KYK | Tavuk Graten | – | 388 | **388** |  | tavuk graten 250g=388 |  |
| SAU | tavuk ızgara (marul/havuç) | – | 347 | **347** |  | tavuk ızgara 200g=330 + marul (yan) 30g=5 + havuç (yan) 30g=12 |  |
| KYK | Tavuk Izgara + Elma Dilim Patates | – | 530 | **530** |  | tavuk ızgara 200g=330 + elma dilim patates (yan) 100g=200 |  |
| KYK | Tavuk Izgara + Fırında Elma Dilim Patates | – | 505 | **505** |  | tavuk ızgara 200g=330 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Tavuk Izgara + Patates Kızartması | – | 600 | **600** |  | tavuk ızgara 200g=330 + patates kızartma (yan) 100g=270 |  |
| KYK | Tavuk Izgara + Patates Püresi | – | 440 | **440** |  | tavuk ızgara 200g=330 + patates püre (yan) 100g=110 |  |
| SAU | tavuk kavurma (püreli) | – | 514 | **514** |  | tavuk kavurma 250g=425 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Kızartma (Domates, Yeşil Biber) | – | 587 | **587** |  | tavuk kızartma 250g=600 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 + ×0.96 (SAÜ porsiyon) |  |
| SAU | tavuk kızartma (marul/havuç) | – | 592 | **592** |  | tavuk kızartma 250g=600 + marul (yan) 30g=5 + havuç (yan) 30g=12 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk Kızartma(ezme) | – | 610 | **610** |  | tavuk kızartma 250g=600 + ezme (yan) 50g=35 + ×0.96 (SAÜ porsiyon) |  |
| SAU | tavuk külbastı | – | 360 | **360** |  | tavuk külbastı 200g=360 |  |
| SAU | Tavuk Nuget (Domates, Yeşil Biber) | – | 531 | **531** |  | tavuk nugget 200g=520 + domates (yan) 40g=7 + yeşil biber (yan) 20g=4 |  |
| KYK | Tavuk Pane + Kajun Baharatlı Patates | – | 690 | **690** |  | tavuk pane 200g=490 + kajun baharatlı patates (yan) 100g=200 |  |
| SAU | tavuk pirzola/domates/biber | – | 515 | **515** |  | tavuk pirzola 250g=525 + domates (yan) 40g=7 + biber (yan) 20g=4 + ×0.96 (SAÜ porsiyon) |  |
| SAU | Tavuk pirzola/ezme | – | 538 | **538** |  | tavuk pirzola 250g=525 + ezme (yan) 50g=35 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Tavuk Sarma | – | 420 | **420** |  | tavuk sarma 200g=420 |  |
| KYK | Tavuk Sarma + Mevsim Salata | – | 443 | **443** |  | tavuk sarma 200g=420 + mevsim salata (yan) 60g=23 |  |
| KYK | Tavuk Sote | – | 313 | **313** |  | tavuk sote 250g=313 |  |
| SAU | tavuk şinitsel ( turşu ) | – | 495 | **495** |  | tavuk şinitzel 200g=490 + turşu (yan) 30g=5 |  |
| KYK | Tavuk Şiş | – | 340 | **340** |  | tavuk şiş 200g=340 |  |
| SAU | Tavuk Şiş (Garnitürlü) | – | 470 | **470** |  | tavuk şiş 200g=340 + garnitür (yan) 100g=130 |  |
| KYK | Tavuk Şiş + Fırında Elma Dilim Patates | – | 515 | **515** |  | tavuk şiş 200g=340 + fırında elma dilim patates (yan) 100g=175 |  |
| KYK | Tavuk Şiş + Fırında Sebze | – | 405 | **405** |  | tavuk şiş 200g=340 + fırında sebze (yan) 100g=65 |  |
| KYK | Tavuk Şiş + Karışık Sebze | – | 400 | **400** |  | tavuk şiş 200g=340 + karışık sebze (yan) 100g=60 |  |
| KYK | Tavuk Şiş + Pişmiş Domates + Biber | – | 368 | **368** |  | tavuk şiş 200g=340 + pişmiş domates biber (yan) 60g=24 + biber (yan) 20g=4 |  |
| SAU | TAVUK ŞİŞ/SEBZE SOTE GARNİTÜR | – | 470 | **470** |  | tavuk şiş 200g=340 + garnitür (yan) 100g=130 |  |
| KYK | Tavukburger + Patates Kızartması | – | 870 | **870** |  | tavukburger 250g=600 + patates kızartma (yan) 100g=270 |  |
| KYK | Tavuklu Taco | – | 488 | **488** |  | tavuklu taco 250g=488 |  |
| SAU | Terbiyeli Köfte | – | 261 | **261** |  | terbiyeli köfte 250g=300 + ×0.87 (SAÜ porsiyon) |  |
| KYK | Tereyağlı Beyaz Peynirli Erişte | – | 370 | **370** |  | tereyağlı beyaz peynirli erişte 200g=370 |  |
| KYK | Tereyağlı Kalem Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Tereyağlı Kelebek Makarna | – | 300 | **300** |  | makarna 200g=300 |  |
| KYK | Tereyağlı Pirinç Pilavı | – | 255 | **255** |  | tereyağlı pirinç pilav 150g=255 |  |
| SAU | Top Çıtır Tavuk (Garnitür) | – | 650 | **650** |  | çıtır tavuk 200g=520 + garnitür (yan) 100g=130 |  |
| KYK | Trileçe | – | 330 | **330** |  | trileçe 150g=330 |  |
| SAU | Uskumru Izgara (Garnitür) | – | 494 | **494** |  | uskumru ızgara 150g=315 + garnitür (yan) 100g=130 + ×1.11 (SAÜ porsiyon) |  |
| KYK | Üzüm | – | 104 | **104** |  | üzüm 150g=104 |  |
| KYK | Vezir Parmağı | – | 380 | **380** |  | vezir parmağı 100g=380 |  |
| KYK | Yeşil Mercimek Çorbası | – | 170 | **170** |  | yeşil mercimek çorba 250g=170 |  |
| KYK | Yeşil Mercimek Yemeği | – | 230 | **230** |  | yeşil mercimek 200g=230 |  |
| SAU | yeşil mercimekli bulgur pilavı | – | 280 | **280** |  | yeşil mercimekli bulgur pilav 200g=280 |  |
| KYK | Yeşil Mercimekli Bulgur Pilavı | – | 280 | **280** |  | yeşil mercimekli bulgur pilav 200g=280 |  |
| KYK | Yeşil Salata | – | 18 | **18** |  | yeşil salata garnitür 50g=18 |  |
| SAU | Yoğurt Çorba *(diyet)* | – | 121 | **121** |  | yoğurt çorba 250g=138 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | YOĞURTLU BİBER DOLMA (MERKEZ YEMEKHANEDE) | – | 250 | **250** |  | biber dolma 200g=250 |  |
| SAU | yoğurtlu boncuk makarna | – | 272 | **272** |  | yoğurtlu boncuk makarna 200g=280 + ×0.97 (SAÜ porsiyon) |  |
| SAU | yoğurtlu boncuk makarna *(diyet)* | – | 217 | **217** |  | yoğurtlu boncuk makarna 200g=280 + ×0.78 (diyet, SAÜ porsiyon) |  |
| KYK | Yoğurtlu Boncuk Makarna | – | 280 | **280** |  | yoğurtlu boncuk makarna 200g=280 |  |
| SAU | Yoğurtlu Buğday Çorbası *(diyet)* | – | 132 | **132** |  | yoğurtlu buğday çorba 250g=150 + ×0.88 (diyet, SAÜ porsiyon) |  |
| SAU | Yoğurtlu Havuç | – | 95 | **95** |  | yoğurtlu havuç 100g=95 |  |
| SAU | yoğurtlu havuç tarator | – | 95 | **95** |  | yoğurtlu havuç tarator 100g=95 |  |
| SAU | yoğurtlu havuç tarator *(diyet)* | – | 76 | **76** |  | yoğurtlu havuç tarator 100g=95 + ×0.8 (diyet) |  |
| SAU | Yoğurtlu Ispanak *(diyet)* | – | 64 | **64** |  | yoğurtlu ıspanak 100g=80 + ×0.8 (diyet) |  |
| SAU | Yoğurtlu Ispanak Borani | – | 85 | **85** |  | ıspanak borani 100g=85 |  |
| SAU | Yoğurtlu ıspanak tarator | – | 80 | **80** |  | yoğurtlu ıspanak tarator 100g=80 |  |
| SAU | yoğurtlu kapya biber | – | 90 | **90** |  | yoğurtlu kapya biber 100g=90 |  |
| SAU | Yoğurtlu Kapya Biber *(diyet)* | – | 72 | **72** |  | yoğurtlu kapya biber 100g=90 + ×0.8 (diyet) |  |
| SAU | YOĞURTLU KARIŞIK KIZARTMA (MERKEZ YEMEKHANEDE) | – | 336 | **336** |  | yoğurtlu karışık kızartma 150g=210 + ×1.6 (SAÜ porsiyon) |  |
| KYK | Yoğurtlu Karnabahar Kızartma | – | 270 | **270** |  | yoğurtlu karnabahar kızartma 200g=270 |  |
| SAU | Yoğurtlu Karnabahar Kızartma (MERKEZ YEMEKHANEDE) | – | 394 | **394** |  | yoğurtlu karnabahar kızartma 200g=270 + ×1.46 (SAÜ porsiyon) |  |
| KYK | Yoğurtlu Kereviz | – | 108 | **108** |  | yoğurtlu kereviz 120g=108 |  |
| KYK | Yoğurtlu Köz Biber | – | 90 | **90** |  | yoğurtlu köz biber 100g=90 |  |
| KYK | Yoğurtlu Makarna | – | 280 | **280** |  | yoğurtlu makarna 200g=280 |  |
| SAU | yoğurtlu mantı (yağ soslu) | – | 413 | **413** |  | yoğurtlu mantı 250g=413 |  |
| SAU | Yoğurtlu Pancar Salata | – | 83 | **83** |  | salata 150g=60 + ×1.38 (SAÜ porsiyon) |  |
| SAU | Yoğurtlu semizotu *(diyet)* | – | 66 | **66** |  | yoğurtlu semizotu 150g=83 + ×0.8 (diyet) |  |
| KYK | Yöresel Peynir | – | 120 | **120** |  | yöresel peynir 40g=120 |  |
| SAU | Z.Y Ispanak *(diyet)* | – | 152 | **152** |  | zeytinyağlı ıspanak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y Kereviz *(diyet)* | – | 164 | **164** |  | zeytinyağlı kereviz 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y Pırasa *(diyet)* | – | 199 | **199** |  | zeytinyağlı pırasa 200g=170 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.Y. Kabak *(diyet)* | – | 152 | **152** |  | zeytinyağlı kabak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.yağlı Barbunya Pilaki *(diyet)* | – | 232 | **232** |  | barbunya pilaki 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| SAU | Z.yağlı Biber Dolma *(diyet)* | – | 200 | **200** |  | biber dolma 200g=250 + ×0.8 (diyet) |  |
| SAU | Z.Yağlı Kereviz | – | 204 | **204** |  | kereviz 200g=140 + ×1.46 (SAÜ porsiyon) |  |
| SAU | Z.yağlı Pırasa *(diyet)* | – | 199 | **199** |  | pırasa 200g=170 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Z.yağlı Taze Fasulye *(diyet)* | – | 175 | **175** |  | taze fasulye 200g=150 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zerdaçallı Bulgur Pilavı | – | 280 | **280** |  | bulgur pilav 200g=280 |  |
| SAU | zerdeçallı hindi kavurma (püreli) | – | 442 | **442** |  | zerdeçallı hindi kavurma 250g=350 + patates püre (yan) 100g=110 + ×0.96 (SAÜ porsiyon) |  |
| KYK | Zeytinli-Peynirli Açma | – | 302 | **302** |  | zeytinli-peynirli açma 80g=302 |  |
| SAU | zeytinyağlı biber dolma *(diyet)* | – | 216 | **216** |  | zeytinyağlı biber dolma 200g=270 + ×0.8 (diyet) |  |
| SAU | Zeytinyağlı Karnabahar *(diyet)* | – | 152 | **152** |  | zeytinyağlı karnabahar 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| KYK | Zeytinyağlı Taze Fasulye | – | 140 | **140** |  | zeytinyağlı taze fasulye 200g=140 |  |
| SAU | Zy Enginar Yemeği *(diyet)* | – | 187 | **187** |  | zeytinyağlı enginar 200g=160 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zy. Dolma *(diyet)* | – | 216 | **216** |  | zeytinyağlı dolma 200g=270 + ×0.8 (diyet) |  |
| SAU | Zyt. Barbunya Pilaki *(diyet)* | – | 232 | **232** |  | zeytinyağlı barbunya pilaki 200g=240 + ×0.97 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Kabak *(diyet)* | – | 152 | **152** |  | zeytinyağlı kabak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Kabak *(diyet)* | – | 152 | **152** |  | zeytinyağlı kabak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Kırmızı Biber Dolma *(diyet)* | – | 216 | **216** |  | zeytinyağlı kırmızı biber dolma 200g=270 + ×0.8 (diyet) |  |
| SAU | Zyt. Kırmızı Biber Dolma *(diyet)* | – | 216 | **216** |  | zeytinyağlı kırmızı biber dolma 200g=270 + ×0.8 (diyet) |  |
| SAU | Zyt. Lahana Sarma *(diyet)* | – | 208 | **208** |  | zeytinyağlı lahana sarma 200g=260 + ×0.8 (diyet) |  |
| SAU | Zyt. Mantar *(diyet)* | – | 164 | **164** |  | zeytinyağlı mantar 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Mantar *(diyet)* | – | 164 | **164** |  | zeytinyağlı mantar 200g=140 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt. Semizotu *(diyet)* | – | 140 | **140** |  | zeytinyağlı semizotu 200g=120 + ×1.17 (diyet, SAÜ porsiyon) |  |
| SAU | Zyt.Kabak *(diyet)* | – | 152 | **152** |  | zeytinyağlı kabak 200g=130 + ×1.17 (diyet, SAÜ porsiyon) |  |

## Bilinmeyenler
| Kaynak | Yemek | Site kcal | Hesap | Seçilen | Fark | Hesap ayrıntısı | Not |
|---|---|---|---|---|---|---|---|
| SAU | Ankara sarma | – | 0 | **null** |  |  |  |
| SAU | Sebzeli Pilav | 270 | 0 | **270** |  |  |  |

## İtiraz / düzeltme
`data/overrides.json` dosyasına `{"<id veya yemek adı>": {"kcal": 250, "note": "neden"}}` ekleyip betiği tekrar çalıştır.
