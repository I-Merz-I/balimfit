// BalımFit bildirim sunucusu (Cloudflare Workers + D1, ücretsiz plan). Kurulum: README → Bildirimler.
// Telefondan yalnızca bildirim adresi ve saatler gelir; ilaç adı, yemek ya da regl bilgisi hiç gelmez.
// Her dakika saati gelenlere şifreli kısa bir sinyal gider; bildirimin metnini telefon kendi kayıtlarından yazar.
import { dueTimes, cleanSlots, EVENING } from "./schedule.js";
import { sendPush, unb64u } from "./webpush.js";

const MAX_DEVICES = 20; // kişisel uygulama
const PUSH_HOST = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const ID = /^[0-9a-f-]{36}$/;

const vapid = (env) => ({ publicKey: env.VAPID_PUBLIC, privateKey: env.VAPID_PRIVATE, subject: env.APP_URL });

function validSub(sub) {
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === "https:" && PUSH_HOST.test(u.hostname) && sub.endpoint.length < 1000 &&
      unb64u(sub.keys.p256dh).length === 65 && unb64u(sub.keys.auth).length === 16;
  } catch {
    return false;
  }
}

async function saveDevice(env, body) {
  const slots = cleanSlots(body.slots);
  if (!ID.test(body.id) || !validSub(body.sub) || !slots) return [400, { error: "gecersiz" }];
  const now = Date.now(), text = JSON.stringify(slots), evening = body.evening === false ? 0 : 1;
  const sub = JSON.stringify({ endpoint: body.sub.endpoint, keys: { p256dh: body.sub.keys.p256dh, auth: body.sub.keys.auth } });
  // Aynı telefon yeni kimlikle geldiyse (veriler silinmiş) eski kaydı kalmasın: bildirim iki kez gelmesin
  await env.DB.prepare("DELETE FROM devices WHERE endpoint = ? AND id <> ?").bind(body.sub.endpoint, body.id).run();
  const old = await env.DB.prepare("SELECT slots FROM devices WHERE id = ?").bind(body.id).first();
  if (!old && (await env.DB.prepare("SELECT COUNT(*) AS n FROM devices").first()).n >= MAX_DEVICES) return [507, { error: "dolu" }];
  // Saatler değiştiyse geçmiş saatler için bildirim gitmesin: sayaç şimdiden başlar
  await env.DB.prepare(`INSERT INTO devices (id, endpoint, sub, slots, evening, last_sent, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
    ON CONFLICT(id) DO UPDATE SET endpoint = ?2, sub = ?3, evening = ?5, updated_at = ?6,
      last_sent = CASE WHEN slots = ?4 THEN last_sent ELSE ?6 END, slots = ?4`)
    .bind(body.id, body.sub.endpoint, sub, text, evening, now).run();
  return [200, { ok: true }];
}

async function testDevice(env, body) {
  if (!ID.test(body.id)) return [400, { error: "gecersiz" }];
  const now = Date.now();
  const r = await env.DB.prepare("UPDATE devices SET last_test = ? WHERE id = ? AND last_test < ?").bind(now, body.id, now - 5000).run();
  const row = await env.DB.prepare("SELECT sub FROM devices WHERE id = ?").bind(body.id).first();
  if (!row) return [404, { error: "kayitsiz" }];
  if (!r.meta.changes) return [429, { error: "bekle" }];
  const status = await sendPush(JSON.parse(row.sub), { type: "test" }, vapid(env), { ttl: 60 });
  if (status === 404 || status === 410) await env.DB.prepare("DELETE FROM devices WHERE id = ?").bind(body.id).run();
  return [status >= 200 && status < 300 ? 200 : 502, { ok: status >= 200 && status < 300, status }];
}

async function removeDevice(env, body) {
  if (!ID.test(body.id)) return [400, { error: "gecersiz" }];
  await env.DB.prepare("DELETE FROM devices WHERE id = ?").bind(body.id).run();
  return [200, { ok: true }];
}

const ROUTES = { "PUT /device": saveDevice, "DELETE /device": removeDevice, "POST /test": testDevice };

/** Saati gelen herkese gönder. now: testte değiştirilebilir */
export async function runDue(env, now = Date.now()) {
  const { results } = await env.DB.prepare("SELECT id, sub, slots, evening, last_sent FROM devices").all();
  await Promise.all(results.map(async (d) => {
    const times = dueTimes(JSON.parse(d.slots), d.last_sent, now);
    const evening = !!d.evening && dueTimes([{ t: EVENING }], d.last_sent, now).length > 0;
    if (!times.length && !evening) return;
    // Önce işaretle, sonra gönder: aynı dakikada iki çalışma olsa da bildirim bir kez gider
    const mark = await env.DB.prepare("UPDATE devices SET last_sent = ? WHERE id = ? AND last_sent = ?").bind(now, d.id, d.last_sent).run();
    if (!mark.meta.changes) return;
    const status = await sendPush(JSON.parse(d.sub), { type: "due", times, evening }, vapid(env), { ttl: 3 * 3600 });
    if (status === 404 || status === 410) await env.DB.prepare("DELETE FROM devices WHERE id = ?").bind(d.id).run();
    else if (status === 0 || status === 429 || status >= 500) { // geçici sorun: gelecek dakika yeniden denenir
      await env.DB.prepare("UPDATE devices SET last_sent = ? WHERE id = ? AND last_sent = ?").bind(d.last_sent, d.id, now).run();
    }
  }));
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") ?? "";
    const allowed = env.ORIGINS.split(",").includes(origin);
    const headers = {
      "Access-Control-Allow-Origin": allowed ? origin : env.ORIGINS.split(",")[0], Vary: "Origin",
      "Access-Control-Allow-Methods": "PUT, POST, DELETE", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const run = ROUTES[`${req.method} ${new URL(req.url).pathname}`];
    if (!run || !allowed) return Response.json({ error: "yok" }, { status: run ? 403 : 404, headers });
    const text = await req.text();
    if (text.length > 20000) return Response.json({ error: "buyuk" }, { status: 413, headers });
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return Response.json({ error: "gecersiz" }, { status: 400, headers });
    }
    const [status, out] = await run(env, body ?? {});
    return Response.json(out, { status, headers });
  },
  async scheduled(_ev, env, ctx) {
    ctx.waitUntil(runDue(env));
  },
};
