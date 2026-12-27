// Bildirimler (Web Push). Sinyali Cloudflare'daki küçük sunucu saatinde gönderir (worker/); bildirimin metnini
// telefondaki service worker kendi kayıtlarına bakarak yazar. Sunucuya yalnızca telefonun bildirim adresi ve
// saatler gider; ilaç adları ve kayıtlar telefondan çıkmaz.
// iPhone'da yalnızca "Ana Ekrana Ekle" ile kurulmuş uygulamada çalışır (iOS 16.4+).
import * as db from "./db.js";
import { todayISO } from "./core.js";
import { medSlots } from "./meds.js";

export const SERVER = "https://balimfit-bildirim.balimfit.workers.dev";
// Açık anahtar; gizli eşi sunucuda (worker/wrangler.jsonc'deki VAPID_PUBLIC ile aynı olmalı)
export const VAPID_PUBLIC = "BJv6HlhbWWSefUtyUVbxhJGvlrBI42rGDwh3xmvUrJ4s3CC-EOy2VMgwzODMH-WM3y_XQ_8DAVyVWzoSJvHEz7Y";
const RESYNC_MS = 12 * 60 * 60 * 1000;

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const isStandalone = () => !!navigator.standalone || matchMedia("(display-mode: standalone)").matches;

function keyBytes(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration(); // ready, kurulum bitmeden hiç dönmez: Ayarlar takılı kalır
  return (await reg?.pushManager.getSubscription()) ?? null;
}

const subscribe = (reg) => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });

/** Abonelik bugünkü anahtarla mı açılmış? (eski anahtarla açılana bildirim gönderilemez) */
function keyMatches(sub) {
  const k = sub.options?.applicationServerKey;
  if (!k) return true;
  const a = new Uint8Array(k), b = keyBytes(VAPID_PUBLIC);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

async function call(method, path, body) {
  const res = await fetch(SERVER + path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const e = new Error(`Bildirim sunucusu ${res.status}`);
    e.status = res.status;
    throw e;
  }
  return res.json();
}

/** Bu telefonun sunucudaki kimliği (rastgele; kişisel bilgi değil) */
async function deviceId() {
  let id = await db.getSetting("pushDevice", null);
  if (!id) {
    id = crypto.randomUUID();
    await db.setSetting("pushDevice", id);
  }
  return id;
}

let queue = Promise.resolve();
/**
 * Saatleri sunucuya gönder (değişmediyse 12 saatte bir). Uygulama açılınca ve ilaç değişince çağrılır.
 * Döner: "kapali" | "tamam" | "hata" (internet yok; sonraki açılışta yeniden denenir)
 */
export function syncPush({ force = false } = {}) {
  const run = async () => {
    let sub = await currentSubscription().catch(() => null);
    if (!sub) return "kapali";
    try {
      if (!keyMatches(sub)) {
        const reg = await navigator.serviceWorker.getRegistration();
        await sub.unsubscribe();
        sub = await subscribe(reg);
      }
      const body = { id: await deviceId(), sub: sub.toJSON(), slots: medSlots(await db.allMeds(), todayISO()), evening: true };
      const text = JSON.stringify(body);
      const last = await db.getSetting("pushSync", null);
      if (!force && last?.text === text && Date.now() - last.at < RESYNC_MS) return "tamam";
      await call("PUT", "/device", body);
      await db.setSetting("pushSync", { text, at: Date.now() });
      return "tamam";
    } catch (err) {
      console.warn("Bildirim saatleri gönderilemedi:", err.message);
      return (await currentSubscription().catch(() => null)) ? "hata" : "kapali";
    }
  };
  return (queue = queue.then(run, run));
}

/** İzin iste, abone ol, sunucuya kaydol */
export async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Bildirim izni verilmedi. iPhone Ayarlar → Bildirimler → BalımFit'ten açabilirsin.");
  const reg = await navigator.serviceWorker.ready;
  if (!(await reg.pushManager.getSubscription())) await subscribe(reg);
  return syncPush({ force: true });
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (sub) await sub.unsubscribe();
  await db.setSetting("pushSync", null);
  await call("DELETE", "/device", { id: await deviceId() }).catch(() => {}); // olmazsa sunucu, bitmiş aboneliği kendisi siler
}

/** Sunucudan bu telefona gerçek bir deneme bildirimi iste */
export async function testNotification() {
  if ((await syncPush({ force: true })) !== "tamam") throw new Error("Bildirim sunucusuna ulaşılamadı; internetini kontrol et.");
  try {
    await call("POST", "/test", { id: await deviceId() });
  } catch (err) {
    throw new Error(err.status === 429 ? "Az önce denedin; birkaç saniye bekle." : "Bildirim gönderilemedi. Bildirimleri kapatıp yeniden aç.");
  }
}
