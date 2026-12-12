// Barkod okuma (kamera, ZXing) + Open Food Facts sorgusu.
// iOS Safari'de BarcodeDetector yok; ZXing (Apache-2.0, js/vendor/zxing.min.js) ilk kullanımda yüklenir.
import * as db from "./db.js";

let zxingLoading;
function loadZXing() {
  if (globalThis.ZXing) return Promise.resolve(globalThis.ZXing);
  zxingLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "js/vendor/zxing.min.js";
    s.onload = () => resolve(globalThis.ZXing);
    s.onerror = () => reject(new Error("Barkod okuyucu yüklenemedi"));
    document.head.appendChild(s);
  });
  return zxingLoading;
}

/**
 * Kamerayı açar, ilk geçerli barkodu bulunca onCode(code) çağırır. Döner: stop()
 */
export async function startScanner(video, onCode, onError) {
  const ZX = await loadZXing();
  const hints = new Map();
  hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, [
    ZX.BarcodeFormat.EAN_13, ZX.BarcodeFormat.EAN_8, ZX.BarcodeFormat.UPC_A, ZX.BarcodeFormat.UPC_E, ZX.BarcodeFormat.CODE_128,
  ]);
  const reader = new ZX.BrowserMultiFormatReader(hints, 300);
  let done = false;
  try {
    await reader.decodeFromConstraints(
      { video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      video,
      (result) => {
        if (done || !result) return;
        const code = result.getText();
        if (!/^\d{8,14}$/.test(code)) return;
        done = true;
        reader.reset();
        onCode(code);
      },
    );
  } catch (err) {
    onError?.(err.name === "NotAllowedError" ? new Error("Kamera izni verilmedi.") : err);
  }
  return () => {
    done = true;
    try {
      reader.reset();
    } catch { /* yok say */ }
  };
}

const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10);

/**
 * Barkodla ürün: önce telefondaki kayıt (daha önce bulunmuş / elle girilmiş), sonra Open Food Facts.
 * Döner: { name, brand, per100: {kcal,p,c,f}, servingG?, packageG?, image?, from: "my"|"off" } veya null
 */
export async function lookupBarcode(code) {
  const mine = (await db.allMyFoods()).find((f) => f.barcode === code);
  if (mine?.per100) return { name: mine.name, per100: mine.per100, servingG: mine.servingG ?? null, from: "my", myId: mine.id };
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_tr,brands,nutriments,serving_quantity,product_quantity,image_front_small_url`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok && res.status !== 404) throw new Error(`Open Food Facts: HTTP ${res.status}`);
  const j = await res.json().catch(() => null);
  const p = j?.product;
  if (!j || j.status !== 1 || !p) return null;
  const n = p.nutriments ?? {};
  const kcal = num(n["energy-kcal_100g"]) ?? (num(n.energy_100g) != null ? Math.round(n.energy_100g / 4.184) : null);
  if (kcal == null) return { name: p.product_name_tr || p.product_name || "", brand: p.brands ?? "", per100: null, from: "off" };
  return {
    name: [p.brands?.split(",")[0]?.trim(), p.product_name_tr || p.product_name].filter(Boolean).join(" "),
    brand: p.brands ?? "",
    per100: { kcal, p: num(n.proteins_100g) ?? 0, c: num(n.carbohydrates_100g) ?? 0, f: num(n.fat_100g) ?? 0 },
    servingG: num(p.serving_quantity),
    packageG: num(p.product_quantity),
    image: p.image_front_small_url ?? null,
    from: "off",
  };
}
