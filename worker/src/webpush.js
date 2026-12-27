// Web Push gönderimi, bağımlılıksız (WebCrypto): VAPID (RFC 8292) + aes128gcm şifreleme (RFC 8291).

const enc = new TextEncoder();
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
const jwk = (pub, d) => ({ kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ...(d ? { d } : {}) });

async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}

/** Mesajı telefonun anahtarıyla şifrele. fixed: yalnızca test için { salt, pub, d } */
export async function encrypt(text, { p256dh, auth }, fixed) {
  const alg = { name: "ECDH", namedCurve: "P-256" };
  const uaPub = unb64u(p256dh);
  let priv, pub;
  if (fixed) {
    pub = unb64u(fixed.pub);
    priv = await crypto.subtle.importKey("jwk", jwk(pub, fixed.d), alg, false, ["deriveBits"]);
  } else {
    const pair = await crypto.subtle.generateKey(alg, true, ["deriveBits"]);
    priv = pair.privateKey;
    pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  }
  const salt = fixed ? unb64u(fixed.salt) : crypto.getRandomValues(new Uint8Array(16));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, alg, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, priv, 256));
  const ikm = await hkdf(unb64u(auth), secret, concat(enc.encode("WebPush: info\0"), uaPub, pub), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(enc.encode(text), new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}

/** Gönderenin kim olduğunu kanıtlayan imzalı başlık */
export async function vapidHeader(endpoint, { publicKey, privateKey, subject }, now = Date.now()) {
  const part = (o) => b64u(enc.encode(JSON.stringify(o)));
  const data = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const key = await crypto.subtle.importKey("jwk", jwk(unb64u(publicKey), privateKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(data));
  return `vapid t=${data}.${b64u(sig)}, k=${publicKey}`;
}

/** Bildirimi gönder → HTTP durum kodu (201 gönderildi, 404/410 abonelik bitmiş, 0 bağlanılamadı) */
export async function sendPush(sub, payload, vapid, { ttl = 3600, urgency = "high" } = {}) {
  try {
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapidHeader(sub.endpoint, vapid), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
        TTL: String(ttl), Urgency: urgency,
      },
      body: await encrypt(JSON.stringify(payload), sub.keys),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.log("gönderilemedi", res.status, (await res.text()).slice(0, 200));
    return res.status;
  } catch (err) {
    console.log("bağlanılamadı", err.name);
    return 0;
  }
}
