# Kalori Takibi

iPhone'da "Ana Ekrana Ekle" ile kullanılan kişisel kalori takip uygulaması (PWA).
Sakarya Üniversitesi yemekhane menüsü ve Sakarya KYK menüsü her sabah otomatik olarak gelir.

## Nasıl çalışır

```
GitHub Actions (her gün 05:00) → scripts/fetch-menus.mjs → data/menu.json
                                                               ↓
iPhone (Safari / ana ekran) ← GitHub Pages ← index.html + js/ ─┘
```

- **Kayıtların** (yediklerin, hedefin) sadece telefonda saklanır (IndexedDB). İnternete gönderilmez.
- **Menüler** `data/menu.json` dosyasındadır. Bu dosyayı GitHub her sabah yeniler.
- **Kaloriler ve makrolar** `data/foods-db.json` yemek veritabanından gelir (SAÜ 2023+ ve KYK geçmişinden ~1100 yemek).
  Her yemek standart tarif × resmi porsiyon gramıyla hesaplanır; sitede değer varsa karşılaştırılır.
  Etiketler: **site ✓** (site değeri hesapla uyumlu), **hesap** (sitede yok ya da site değeri tutarsız),
  **düzeltildi** (sitede açık hata). Ayrıntılar ve tüm karşılaştırma: `data/kalori-kontrol.md`.
- Veritabanında olmayan yeni bir yemek aynı tabloyla hesaplanır; o da olmazsa `js/foods.js` ile tahmin edilir (≈).

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `styles.css` | Arayüz |
| `js/app.js` | Ekranlar ve uygulama mantığı |
| `js/db.js` | Telefondaki veritabanı (öğünler, ayarlar, yedek) |
| `js/foods.js` | Yemek → kalori listesi ve tahmin kuralları |
| `sw.js`, `manifest.webmanifest`, `icons/` | Ana ekrana eklenme ve çevrimdışı çalışma |
| `scripts/fetch-menus.mjs` | Menüleri sitelerden çekip `data/menu.json` yazar |
| `scripts/collect-history.mjs` | Geçmiş menüleri toplar → `data/raw/` (SAÜ 2023+, KYK kepce.org, KYK site kalorileri) |
| `scripts/build-food-db.mjs` | Yemek veritabanını kurar, site kalorilerini kontrol eder → `data/foods-db.json`, `data/kalori-kontrol.md` |
| `scripts/lib/nutrition.mjs` | Yemeklerin 100 g besin değerleri + porsiyon tablosu |
| `scripts/lib/estimate.mjs`, `dish-parse.mjs` | Yemek adını çözümleme ("Gar.Tav.Şinitzel", "A + B") ve hesap |
| `data/kyk-gramaj.json` | KYK resmi yemek gramaj listesi (GSB) |
| `data/overrides.json` | (isteğe bağlı) Elle kalori düzeltmeleri, en yüksek öncelik |
| `scripts/make-icons.mjs` | İkonları üretir |
| `.github/workflows/menus.yml` | Menü script'ini her gün çalıştırır |

## Bilgisayarda çalıştırma

```bash
npm install
npm run menus     # menüleri çek → data/menu.json
npm run serve     # http://localhost:5173
node scripts/collect-history.mjs   # geçmiş menüleri güncelle (ayda bir yeterli)
node scripts/build-food-db.mjs     # veritabanını + kontrol raporunu yeniden kur
```

## Bakım notları

- **KYK menüsü** resmi olmayan `kykyemek.com` sitesinden okunur. Site yapısı değişirse veya erişimi engellerse
  Ayarlar ekranında "KYK: ✗" görünür. O zaman `scripts/fetch-menus.mjs` içindeki `parseKykPage` güncellenmeli.
  Siteye çalışma başına yalnızca 2 istek gider (sayfa tüm ayı içeriyor).
- **Üniversite menüsü** `menu.sabis.sakarya.edu.tr/Home/GetirGunlukMenu` adresinden alınır.
- GitHub, 60 gün boyunca hiç işlem görmeyen depolarda zamanlanmış görevleri kapatabilir. Menüler gelmemeye başlarsa
  depodaki **Actions** sekmesinden görevi yeniden etkinleştir.
- Arayüz değişikliklerinden sonra `sw.js` içindeki `CACHE` sürümünü artırmak iyi olur (şu an `kalori-v2`).
- **Porsiyonlar:** KYK için GSB'nin resmi gramaj listesi (`data/kyk-gramaj.json`; kaynak: kepce açık kaynak
  projesindeki İstanbul İl Müdürlüğü listesi, gramajları Bakanlık belirler). SAÜ resmi gramaj yayımlamıyor; SAÜ
  sitesindeki değerlerden yemek türü başına ortanca oranla kalibre edildi (raporda tablo var).
- Bir yemeğin değerine itiraz edersen `data/overrides.json` dosyasına `{"sau-304": {"kcal": 330, "note": "neden"}}`
  (veya yemek adıyla) ekleyip `node scripts/build-food-db.mjs` çalıştır.
