# BalımFit 🐝

iPhone'da "Ana Ekrana Ekle" ile kullanılan kişisel kalori, menü, spor ve regl takip uygulaması (PWA).
Sakarya Üniversitesi yemekhane menüsü ve Sakarya KYK menüsü her sabah otomatik olarak gelir.

## Nasıl çalışır

```
GitHub Actions (her gün 05:00) → scripts/fetch-menus.mjs → data/menu.json
                                                               ↓
iPhone (Safari / ana ekran) ← GitHub Pages ← index.html + js/ ─┘
```

- **Kayıtların** (yediklerin, tartı, regl, spor, hedefin) sadece telefonda saklanır (IndexedDB). İnternete gönderilmez.
  Yalnızca barkod okutunca kod, ürün ararken ürün adı Open Food Facts'e, yazı/foto ile eklerken yazdığın/fotoğraf Google Gemini'ye,
  yazdığın yemek adı da internet araması için Tavily'ye, bulunan marka sayfasının adresi de okunmak üzere Jina Reader'a gider. Gemini ve Tavily anahtarları Ayarlar'da girilir ve sadece telefonda durur. Ayarlar'dan yedek alınabilir.
- **Menüler** `data/menu.json` dosyasındadır. Bu dosyayı GitHub her sabah yeniler.
- **Kaloriler ve makrolar** `data/foods-db.json` yemek veritabanından gelir (SAÜ 2023+ ve KYK geçmişinden ~1100 yemek).
  Her yemek standart tarif × resmi porsiyon gramıyla hesaplanır; sitede değer varsa karşılaştırılır.
  Etiketler: **site ✓** (site değeri hesapla uyumlu), **hesap** (sitede yok ya da site değeri tutarsız),
  **düzeltildi** (sitede açık hata). Ayrıntılar ve tüm karşılaştırma: `data/kalori-kontrol.md`.
- Veritabanında olmayan yeni bir yemek aynı tabloyla hesaplanır; o da olmazsa `js/foods.js` ile tahmin edilir (≈).

## Özellikler

Alt sekmeler: **Yemek · Menü · Spor · Regl · Ayarlar**.

- **Yemek:** iPhone'a yakın sade görünüm, açık/koyu telefonun ayarına göre. Yukarıdan aşağı: haftanın günleri (mini
  halkalar, dokununca o güne geçer), durum çipleri (spor kalorisi, regl günü, kayıt serisi), solda **yarım halka**
  (kalan kcal, alınan / hedef; hedef aşılınca "Hedefin üstü", kırmızı yok) ve sağda protein / karbonhidrat / yağ
  kutuları, eyleme dönük notlar (profil yok, hedef önerisi, akşam düşük protein), tek kartta dört öğün (dolu öğün
  dokununca açılır; boş öğünde menü tahmini veya kalan kaloriye göre öneri + Ekle), **sık yediklerin** (tek dokunuşla
  ekler, basılı tutunca porsiyon; "dünkü öğünü tekrar ekle"), **bu hafta** (tamamlanan günlerin ortalaması ve hedef
  çizgisi), kilo satırı. Sağ alttaki yuvarlak **+**: dokununca Ekle penceresi, basılı tutunca Fotoğraf çek / Ara /
  Barkod / Elle gir.
- **＋ Ekle penceresi:** öğün (saate göre önerilir) → nereden: KYK kahvaltı (Al Götür dahil) / SAÜ normal / SAÜ diyet /
  KYK akşam / **başka yerden** (ara öğün doğrudan buraya). Son seçim hatırlanır; o gün menü yoksa seçenek kapalıdır;
  aynı menüden ikinci kez eklerken uyarır; ekledikten sonra "Geri al".
  - Menüden: tik + porsiyon ½·1·1½·2 veya gram; "değiştir" (o gün başka yemek çıktıysa; önce aynı tür),
    "menüde olmayan ekle", KYK Al Götür paketleri.
  - Başka yerden: tek arama (benim yiyeceklerim → dışarıda listesi → yemekhane veritabanı → genel liste), barkod
    (Open Food Facts; yoksa etiketten 100 g değerleri, hatırlanır), ambalajlı ürün (adla: Open Food Facts + Tavily ile
    Migros, A101, FatSecret… aynı anda; listeden seçilir, Gemini kullanılmaz), yazı + foto (önce ambalajlı ürün siteleri,
    sonra Tavily ile resmi değer aranır, en son Gemini hesaplar; Gemini yoğunsa ya da gecikirse başka modele geçilir; "🏠 Ev yemeği" seçilince arama atlanır, ev porsiyonuyla tahmin edilir; sonuç düzeltilip kaydedilir), kayıtlı öğünler. Sık yenenler en üstte (kullanım sayısı, 30 günde yarılanır).
- **Menü:** üstte üç sekme (KYK Kahvaltı · SAÜ Yemek · KYK Akşam; ilk açılışta saate göre), altta seçilen menü:
  tipik tabak kalorisi ve protein/karbonhidrat/yağ dağılımı (SAÜ'de Normal/Diyet), yemek listesi. "Veya" grupları
  bir arada ("İkisinden biri"), su/ekmek en altta; kalorisinin ≥%30'u proteinden gelen yemekte **protein**, grubun
  en düşük kalorilisinde **en hafif** etiketi. Yemeğe dokununca porsiyon, makrolar ve kalorinin kaynağı; kahvaltıda
  Al Götür paketleri. SAÜ'nün "(merkez yemekhane)" satırı ana yemeğin alternatifi sayılır (`js/menu-groups.js`,
  testi `scripts/test-menu.mjs`). Yalnızca görüntüleme; ekleme Yemek sekmesindeki + ile.
- **Hedef:** Mifflin-St Jeor × adım katsayısı − seçilen açık (alt sınır 1200/1500), protein 1,4 g × min(kilo, BMI 25 kilosu),
  yağ hedefin %30'u ÷ 9 (EFSA %20–35), karbonhidrat kalan kalori ÷ 4.
  En az 21 gün kayıt + haftada 2 tartı olunca gerçek harcama hesaplanıp yeni hedef **önerilir** (onaylı).
  Ayrıntı: Ayarlar → "Nasıl hesaplandı?", formüller ve testler `js/goal.js`, `scripts/test-goal.mjs`.
- **Kilo:** tartı, %10 üstel ortalama trend (regl günleri az etkiler), beklenen vs gerçek.
- **Spor:** üstte gün yerine **hafta** (oklar önceki haftalara). Özet: kaç antrenman yapıldı ("2/4"), yakılan
  kalori ve bugünkü hedefe eklenen. Altında **haftanın 7 günü tek liste**: her antrenman atandığı günde (Pt…Pz;
  eski kayıtlarda addan tahmin: "Pazartesi", "perş", "cuma"…). Yapılan yeşil tik + kcal (dokununca düzelt), başka
  gün yapılan "Pazartesi yapıldı", boş gün "Dinlenme" (dokununca o güne antrenman ya da kardiyo eklenir).
  **Bugünün antrenmanı açık durur**: hareketler resimleriyle ve **"Yaptım"** → kısa kontrol (yapıldığı gün,
  yapılmayan hareketin tikini kaldır, kardiyo dakikası). Geçmiş güne dokununca tik o güne yazılır; gelecek gün
  tiklenemez. **Programım**: antrenmanların günleri (dokununca kaydedilir) ve hareketleri (set × tekrar × kg,
  koşu bandı dk/hız/eğim, bisiklet); harekete dokununca 2 kareli görsel ve son yapılış. Programsız kardiyo ve
  **son 6 haftanın** grafiği. Net kalori **son 7 güne yayılır**: her günün hedefine son 7 günün spor kalorisi ÷ 7
  eklenir (hafta hesapları `js/sport-week.js`, testi `scripts/test-sport.mjs`).
- **Regl:** üstte durum ("22. gün", "Regl 2. gün", "3 gün gecikti"). Ortada **gün gün halka**: döngünün her günü bir
  nokta (pembe regl, yeşil doğurgan, mor luteal, turuncu regl öncesi), geçen günler dolu, gelecek günler boş, bugün
  büyük ve numaralı; ortasında sonraki regle kalan gün. Noktaya dokununca o günün kaydı açılır. Altında "Regl başladı /
  bitti", evre notu (dokununca beslenme ve spor önerisi), **bugünün kaydı** (belirti, ruh hali, reglde akıntı: tek
  dokunuşla kaydolur), ay takvimi, döngü geçmişi (her döngü bir nokta sırası) ve sapma notları. Geçmiş regl ekleme,
  kayıtlar ve ayarlar pencerelerde. Tahmin son 6 döngünün ortalamasıyla yapılır; kayıt yokken girilen döngü/regl süresi
  kullanılır. Yumurtlama ≈ sonraki regl − 14 gün, doğurgan pencere 6 gün (takvim yöntemi; doğum kontrolü için
  kullanılamaz). Son 6 ayda düzensiz, seyrek, uzun regl ya da sık lekelenme varsa not gösterir (Apple Sağlık ve FIGO
  ölçütleri). Yemek sekmesinde regl çipi çıkar. Hesaplar `js/cycle.js`, testleri `scripts/test-cycle.mjs`.
- **İlaç hatırlatması:** ilaç adı, günde kaç kez (1–4), saatler, her gün ya da seçili günler, isteğe bağlı bitiş günü.
  Ekleme: Yemek → ＋ → "İlaç hatırlatması", Yemek'teki İlaçlar kartının ＋'sı ya da Ayarlar → İlaçlarım. Yemek'te
  bugünün dozları saat saat; aynı saattekiler tek satırda ve tek "İçtim" ile işaretlenir (Geri al var), saati geçen
  turuncu "işaretlenmedi" olur. Saatinde bildirim gelir: aynı saatteki ilaçlar tek bildirimde, yalnızca içilmemiş
  olanlar sorulur; dokununca Yemek'te o satır vurgulu açılır. Akşam özetinde işaretlenmemiş ilaç sayısı da yazar.
  GitHub'a yalnızca saatler gider, ilaç adları telefonda kalır. Hesaplar `js/meds.js`, testleri `scripts/test-meds.mjs`.
- **Ayarlar:** üstte günlük hedef ve makrolar, sonra Profil, İlaçlarım, Bildirimler, Yapay zekâ (Gemini, Tavily) ve Veri
  (menü verisi, yedek, silme).
- **Akşam bildirimi (~21:00):** öğün eksikse "kaydetmeyi unuttun mu?", değilse günün özeti. GitHub içeriksiz bir
  sinyal gönderir, metni telefon kendi kayıtlarından oluşturur (kayıtlar telefondan çıkmaz).

## Yayın ve bildirim kurulumu

1. Uygulama GitHub Pages'ta yayında: `https://i-merz-i.github.io/balimfit/`. iPhone'da Safari ile aç →
   Paylaş → **Ana Ekrana Ekle**.
2. Bildirim (iOS 16.4+, yalnızca ana ekrandan açılan uygulamada): Ayarlar → **Akşam bildirimi → Bildirimleri aç** →
   çıkan metni kopyala → GitHub'da depo → Settings → Secrets and variables → Actions → New repository secret:
   ad `PUSH_SUBSCRIPTION`, değer bu metin. "Şimdi dene" bildirimin nasıl görüneceğini hemen gösterir.
3. `VAPID_PRIVATE_KEY` sırrı bir kez eklendi (açık eşi `js/push.js` içinde). Kaybolursa yeni çift üret
   (`npx web-push generate-vapid-keys`), açık anahtarı `js/push.js`'e, gizliyi sırra koy, bildirimleri telefonda kapatıp aç.
4. Deneme: depoda Actions → **Akşam bildirimi** → Run workflow.
5. İlaç bildirimi: Ayarlar → İlaçlarım'daki **Bildirim saatleri** metnini (ör. `09:00,21:00`) kopyala → GitHub'da yeni
   sır: ad `ILAC_SAATLERI`, değer bu metin. Saat değişince sırrı güncelle. `med-push.yml` her 10 dakikada bakar;
   GitHub geciktirse de son 60 dakikada saati gelmiş ve gönderilmemiş bildirimi yollar (son gönderim önbellekte
   tutulur, iki kez gitmez). Saatler açık loglara yazılmaz.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `styles.css` | Arayüz |
| `js/app.js` | Yemek, Menü, Ayarlar ekranları, Ekle penceresi (öğün → nereden → menü) + yemek düzenleme sayfası |
| `js/add.js` | Ekle → "Başka yerden": arama, barkod, yazı/foto, kayıtlı öğünler; menüde "değiştir" seçicisi |
| `js/weight.js` | Kilo kartı, tartı penceresi, grafik |
| `js/sport.js`, `js/sport-week.js` | Spor sekmesi (hafta listesi, kısa kontrol, Programım), antrenman düzenleyici, hareket seçici; hafta hesapları |
| `js/regl.js` | Regl sekmesi (gün gün halka, bugünün kaydı, takvim, döngü geçmişi, pencereler) |
| `js/meds.js`, `js/meds-ui.js` | İlaç hatırlatması: doz/saat hesapları; Yemek kartı, ekle/düzenle, Ayarlar → İlaçlarım |
| `js/ozel.js`, `js/ozel-gun.js` | Selam ve hitap, notlar, özel günler, kutlamalar (içerikleri yalnızca telefonda saklanır) |
| `js/cycle.js` | Döngü hesapları: tahmin, evreler, takvim işaretleri, sapmalar |
| `js/core.js` | Ortak yardımcılar, durum, veri yükleme, pencere (modal), günün hedefi |
| `js/goal.js` | Hedef, trend, uyarlama ve spor kalorisi hesapları (saf fonksiyonlar) |
| `js/db.js` | Telefondaki veritabanı (öğünler, yiyeceklerim, tartı, regl ve regl günlükleri, program, antrenman, ilaçlar, yedek) |
| `js/search.js`, `js/outside-foods.js`, `js/foods.js` | Birleşik arama, dışarıda yenenler listesi, genel liste + tahmin |
| `js/push.js`, `scripts/send-push.mjs` | Bildirimler: telefonda abonelik, GitHub'dan sinyal gönderme (akşam özeti, ilaç) |
| `scripts/med-due.mjs` | İlaç bildirimi: şu an gönderilecek saatleri bulur |
| `js/products.js` | Ambalajlı ürün: kalori sitelerinde arama, besin tablosunu okuma ve doğrulama (site listesi: `SITES`) |
| `js/gemini.js`, `js/websearch.js`, `js/barcode.js`, `js/vendor/zxing.min.js` | Yazı/foto tahmini, internet araması (Tavily), barkod okuma (ZXing, Apache-2.0) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Ana ekrana eklenme ve çevrimdışı çalışma |
| `scripts/fetch-menus.mjs` | Menüleri çeker → `data/menu.json` (KYK: kepce.org, yedek kykyemek.com) |
| `scripts/collect-history.mjs` | Geçmiş menüleri toplar → `data/raw/` (SAÜ 2023+, KYK kepce.org, KYK site kalorileri) |
| `scripts/build-food-db.mjs` | Yemek veritabanı + kontrol raporu → `data/foods-db.json`, `data/foods-lite.json`, `data/kalori-kontrol.md` |
| `scripts/build-exercises.mjs` | Hareket listesi (free-exercise-db, serbest lisans) + Türkçe adlar → `data/exercises.json` |
| `scripts/test-goal.mjs` | Hedef hesabı testleri |
| `scripts/test-cycle.mjs` | Regl / döngü hesabı testleri |
| `scripts/test-meds.mjs` | İlaç hesapları ve bildirim penceresi testleri |
| `scripts/test-ozel.mjs` | Özel gün, selam, not ve kutlama hesabı testleri |
| `scripts/lib/nutrition.mjs` | Yemeklerin 100 g besin değerleri + porsiyon tablosu |
| `scripts/lib/estimate.mjs`, `dish-parse.mjs` | Yemek adını çözümleme ("Gar.Tav.Şinitzel", "A + B") ve hesap |
| `data/kyk-gramaj.json` | KYK resmi yemek gramaj listesi (GSB) |
| `data/kyk-algotur.json` | KYK Al Götür paketlerinin içeriği (kalem kalem seçilebilir) |
| `data/overrides.json` | (isteğe bağlı) Elle kalori düzeltmeleri, en yüksek öncelik |
| `icons/icon.svg`, `scripts/make-icons.mjs` | Arı logosu ve ondan PNG ikonları üretme |
| `.github/workflows/menus.yml` | Menüleri her gün çeker |
| `.github/workflows/maintenance.yml` | Her ayın 1'i: geçmiş menüler + yemek veritabanı + hareket listesi |
| `.github/workflows/evening-push.yml` | Her akşam 21:00 bildirim sinyali |
| `.github/workflows/med-push.yml` | Her 10 dakikada ilaç saati kontrolü ve bildirim sinyali |

## Bilgisayarda çalıştırma

```bash
npm install
npm run menus     # menüleri çek → data/menu.json
npm run serve     # http://localhost:5173
node scripts/collect-history.mjs   # geçmiş menüleri güncelle (aylık bakım görevi de yapar)
node scripts/build-food-db.mjs     # veritabanını + kontrol raporunu yeniden kur
node scripts/build-exercises.mjs   # hareket listesini yeniden kur
node scripts/test-goal.mjs         # hedef hesabı testleri
node scripts/test-cycle.mjs        # regl / döngü testleri
node scripts/test-meds.mjs         # ilaç hatırlatması testleri
```

## Bakım notları

- **KYK menüsü** önce kepce.org açık API'sinden, eksik günler için `kykyemek.com`'dan okunur (Al Götür listesi ve
  site kalorileri de oradan). İkisi de çalışmazsa Ayarlar ekranında "KYK: ✗" görünür; o zaman
  `scripts/fetch-menus.mjs` içindeki `fetchKepce` / `parseKykPage` güncellenmeli.
- **Üniversite menüsü** `menu.sabis.sakarya.edu.tr/Home/GetirGunlukMenu` adresinden alınır.
- GitHub, 60 gün boyunca hiç işlem görmeyen depolarda zamanlanmış görevleri kapatabilir. Menüler gelmemeye başlarsa
  depodaki **Actions** sekmesinden görevi yeniden etkinleştir.
- `index.html`, `js/`, `styles.css` ya da `icons/` değişince `sw.js` içindeki `CACHE` sürümünü (şu an `kalori-v26`) ve
  Ayarlar'ın altındaki sürüm yazısını **mutlaka** artır: telefon bu dosyaları önbellekten açar, sürüm artmazsa değişiklik gelmez.
- **Porsiyonlar:** KYK için GSB'nin resmi gramaj listesi (`data/kyk-gramaj.json`; kaynak: kepce açık kaynak
  projesindeki İstanbul İl Müdürlüğü listesi, gramajları Bakanlık belirler). SAÜ resmi gramaj yayımlamıyor; SAÜ
  sitesindeki değerlerden yemek türü başına ortanca oranla kalibre edildi (raporda tablo var).
- Bir yemeğin değerine itiraz edersen `data/overrides.json` dosyasına `{"sau-304": {"kcal": 330, "note": "neden"}}`
  (veya yemek adıyla) ekleyip `node scripts/build-food-db.mjs` çalıştır.
