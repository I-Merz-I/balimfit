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
- Kalorisi yazmayan yemekler için `js/foods.js` içindeki yemek listesinden tahmin yapılır (≈ işaretiyle gösterilir).

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `styles.css` | Arayüz |
| `js/app.js` | Ekranlar ve uygulama mantığı |
| `js/db.js` | Telefondaki veritabanı (öğünler, ayarlar, yedek) |
| `js/foods.js` | Yemek → kalori listesi ve tahmin kuralları |
| `sw.js`, `manifest.webmanifest`, `icons/` | Ana ekrana eklenme ve çevrimdışı çalışma |
| `scripts/fetch-menus.mjs` | Menüleri sitelerden çekip `data/menu.json` yazar |
| `scripts/make-icons.mjs` | İkonları üretir |
| `.github/workflows/menus.yml` | Menü script'ini her gün çalıştırır |

## Bilgisayarda çalıştırma

```bash
npm install
npm run menus     # menüleri çek → data/menu.json
npm run serve     # http://localhost:5173
```

## Bakım notları

- **KYK menüsü** resmi olmayan `kykyemek.com` sitesinden okunur. Site yapısı değişirse veya erişimi engellerse
  Ayarlar ekranında "KYK: ✗" görünür. O zaman `scripts/fetch-menus.mjs` içindeki `parseKykPage` güncellenmeli.
  Siteye çalışma başına yalnızca 2 istek gider (sayfa tüm ayı içeriyor).
- **Üniversite menüsü** `menu.sabis.sakarya.edu.tr/Home/GetirGunlukMenu` adresinden alınır.
- GitHub, 60 gün boyunca hiç işlem görmeyen depolarda zamanlanmış görevleri kapatabilir. Menüler gelmemeye başlarsa
  depodaki **Actions** sekmesinden görevi yeniden etkinleştir.
- Arayüz değişikliklerinden sonra `sw.js` içindeki `CACHE` sürümünü artırmak iyi olur (`kalori-v2` gibi).
