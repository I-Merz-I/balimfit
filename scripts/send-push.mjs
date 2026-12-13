// Bildirim sinyalini gönderir (GitHub Actions: evening-push.yml akşam özeti, med-push.yml ilaç saati).
//   PUSH_TYPE=med ve PUSH_TIMES_FILE (saatlerin yazılı olduğu dosya, scripts/med-due.mjs yazar) verilirse ilaç
//   bildirimi ({type:"med", times}); yoksa akşam özeti. Saatler loga yazılmasın diye ortam değişkeninde taşınmaz.
// Sinyal içeriksizdir; bildirim metnini telefondaki service worker kendi kayıtlarından oluşturur.
//   Sırlar: VAPID_PRIVATE_KEY (gizli anahtar), PUSH_SUBSCRIPTION (uygulamada Ayarlar → Akşam bildirimi'ndeki metin;
//           birden fazla cihaz için [ {...}, {...} ] dizisi olabilir)
//   Açık anahtar js/push.js içinden okunur.
import { readFile } from "node:fs/promises";
import webpush from "web-push";

const { VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTION, VAPID_SUBJECT, PUSH_TYPE, PUSH_TIMES_FILE } = process.env;
const payload = PUSH_TYPE === "med"
  ? { type: "med", times: (await readFile(PUSH_TIMES_FILE || ".med-push/due", "utf8").catch(() => "")).split(",").filter(Boolean) }
  : { type: "evening" };
if (!PUSH_SUBSCRIPTION) {
  console.log("PUSH_SUBSCRIPTION sırrı yok: uygulamada Ayarlar → Akşam bildirimi'ni açıp metni GitHub sırrına ekle.");
  process.exit(0);
}
if (!VAPID_PRIVATE_KEY) {
  console.error("VAPID_PRIVATE_KEY sırrı yok.");
  process.exit(1);
}
const src = await readFile(new URL("../js/push.js", import.meta.url), "utf8");
const publicKey = src.match(/VAPID_PUBLIC = "([^"]+)"/)?.[1];
webpush.setVapidDetails(VAPID_SUBJECT || "https://i-merz-i.github.io/kalori-takibi/", publicKey, VAPID_PRIVATE_KEY);

let subs = JSON.parse(PUSH_SUBSCRIPTION);
if (!Array.isArray(subs)) subs = [subs];
let failed = 0;
for (const [i, sub] of subs.entries()) {
  try {
    const res = await webpush.sendNotification(sub, JSON.stringify(payload), payload.type === "med" ? { TTL: 3600, urgency: "high" } : { TTL: 4 * 3600, urgency: "normal" });
    console.log(`Cihaz ${i + 1}: gönderildi (${res.statusCode})`);
  } catch (err) {
    failed++;
    console.error(`Cihaz ${i + 1}: gönderilemedi (${err.statusCode ?? "?"}) ${err.body ?? err.message}`);
    if (err.statusCode === 404 || err.statusCode === 410) {
      console.error("  Abonelik artık geçersiz: uygulamada bildirimleri yeniden aç ve PUSH_SUBSCRIPTION sırrını güncelle.");
    }
  }
}
process.exit(failed === subs.length ? 1 : 0);
