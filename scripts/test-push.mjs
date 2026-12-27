// Bildirim sunucusu testleri: node scripts/test-push.mjs
import assert from "node:assert/strict";
import { dueTimes, cleanSlots } from "../worker/src/schedule.js";
import { encrypt, vapidHeader, b64u, unb64u } from "../worker/src/webpush.js";
import { medSlots } from "../js/meds.js";

let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("✓", name); };
const at = (hm, day = 13) => { const [h, m] = hm.split(":").map(Number); return Date.UTC(2026, 11, day, h - 3, m); }; // 13 Aralık 2026 pazar

await t("Gönderim penceresi", () => {
  const T = [{ t: "09:00" }, { t: "21:00" }];
  assert.deepEqual(dueTimes(T, 0, at("21:00")), ["21:00"], "tam saatinde");
  assert.deepEqual(dueTimes(T, 0, at("20:59")), [], "erken");
  assert.deepEqual(dueTimes(T, at("20:50"), at("21:25")), ["21:00"], "gecikme");
  assert.deepEqual(dueTimes(T, at("21:00"), at("21:01")), [], "ikinci kez gönderilmez");
  assert.deepEqual(dueTimes(T, 0, at("22:05")), [], "60 dk'dan eski gönderilmez");
  assert.deepEqual(dueTimes([{ t: "23:50" }], at("23:40"), at("00:05", 14)), ["23:50"], "gece yarısı geçişi");
  assert.deepEqual(dueTimes([{ t: "00:00" }], at("23:55"), at("00:00", 14)), ["00:00"]);
});
await t("Günler ve tarih aralığı", () => {
  assert.deepEqual(dueTimes([{ t: "09:00", d: [6] }], 0, at("09:00")), ["09:00"], "pazar");
  assert.deepEqual(dueTimes([{ t: "09:00", d: [0, 2] }], 0, at("09:00")), [], "pazar değil");
  assert.deepEqual(dueTimes([{ t: "09:00", e: "2026-12-12" }], 0, at("09:00")), [], "bitmiş");
  assert.deepEqual(dueTimes([{ t: "09:00", s: "2026-12-14" }], 0, at("09:00")), [], "başlamamış");
  assert.deepEqual(dueTimes([{ t: "23:50", d: [6] }], at("23:40"), at("00:05", 14)), ["23:50"], "gece yarısından sonra dünün günü");
});
await t("Telefondan gidenler: yalnızca zaman, ad yok", () => {
  const s = medSlots([
    { id: "1", name: "Gizli", times: ["21:00", "09:00"], days: null, start: "2026-12-01", notify: true },
    { id: "2", name: "Sessiz", times: ["10:00"], start: "2026-12-01", notify: false },
    { id: "3", name: "Bitti", times: ["11:00"], start: "2026-11-01", end: "2026-12-01", notify: true },
    { id: "4", name: "Günlü", times: ["09:00"], days: [2, 0], start: "2026-12-01", end: "2026-12-30", notify: true },
  ], "2026-12-13");
  assert.deepEqual(s, [{ t: "21:00", s: "2026-12-01" }, { t: "09:00", s: "2026-12-01" }, { t: "09:00", d: [2, 0], s: "2026-12-01", e: "2026-12-30" }]);
  assert.ok(!/Gizli|Günlü/.test(JSON.stringify(s)));
  assert.equal(cleanSlots(s).length, 3);
  assert.equal(cleanSlots([{ t: "25:00" }]), null);
  assert.deepEqual(cleanSlots([{ t: "09:00", ad: "x" }]), [{ t: "09:00" }], "fazla alan atılır");
});
await t("Şifreleme: RFC 8291 örneğiyle birebir aynı", async () => {
  const out = await encrypt("When I grow up, I want to be a watermelon", {
    p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg",
  }, {
    pub: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8", d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", salt: "DGv6ra1nlYgDCS1FRnbzlw",
  });
  assert.equal(b64u(out), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
await t("İmza (VAPID) doğrulanıyor", async () => {
  const alg = { name: "ECDSA", namedCurve: "P-256" };
  const pair = await crypto.subtle.generateKey(alg, true, ["sign", "verify"]);
  const publicKey = b64u(await crypto.subtle.exportKey("raw", pair.publicKey));
  const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const h = await vapidHeader("https://web.push.apple.com/abc", { publicKey, privateKey: d, subject: "https://example.com/" });
  const [, jwt, k] = /^vapid t=(.+), k=(.+)$/.exec(h);
  const [a, b, sig] = jwt.split(".");
  assert.equal(k, publicKey);
  assert.equal(JSON.parse(new TextDecoder().decode(unb64u(b))).aud, "https://web.push.apple.com");
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pair.publicKey, unb64u(sig), new TextEncoder().encode(`${a}.${b}`)));
});
console.log(`\nTüm testler geçti (${n})`);
