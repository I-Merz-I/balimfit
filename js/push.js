// Akşam bildirimi (Web Push). GitHub Actions her akşam içeriksiz bir sinyal gönderir; bildirimi telefondaki
// service worker kendi kayıtlarına bakarak oluşturur (kişisel veri telefondan çıkmaz).
// iPhone'da yalnızca "Ana Ekrana Ekle" ile kurulmuş uygulamada çalışır (iOS 16.4+).

// Açık VAPID anahtarı (gizli eşi GitHub'da VAPID_PRIVATE_KEY sırrında). scripts/send-push.mjs de buradan okur.
export const VAPID_PUBLIC = "BC869TjRlB3C1I1yVUu9ImWPz1_8MOFZzrNj58rFOrVYTXzxEij1UpCZnnPRp0-mqmg-ZNTit25wZZpX5ZWD0ro";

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

/** İzin iste, abone ol; GitHub sırrına yapıştırılacak abonelik metnini döndür */
export async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Bildirim izni verilmedi. iPhone Ayarlar → Bildirimler → BalımFit'ten açabilirsin.");
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) }));
  return JSON.stringify(sub.toJSON());
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (sub) await sub.unsubscribe();
}

/** Sunucuya gerek olmadan, akşam bildiriminin aynısını şimdi göster (deneme) */
export async function testNotification() {
  const reg = await navigator.serviceWorker.ready;
  (reg.active || navigator.serviceWorker.controller)?.postMessage({ type: "evening-test" });
}
