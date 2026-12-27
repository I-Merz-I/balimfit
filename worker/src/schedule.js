// Saati gelen bildirimler (saf fonksiyonlar; test: scripts/test-push.mjs).
// slot: { t: "09:00", d?: [0..6] (Pt=0), s?: "YYYY-MM-DD" ilk gün, e?: son gün } — ilaç adı yok, yalnızca zaman.

export const WINDOW_MIN = 60; // sunucu aksarsa en çok bu kadar geç kalmış bildirim yine gönderilir
export const EVENING = "21:00";
const TR_OFFSET_MIN = 180; // Türkiye UTC+3 (yaz saati yok)
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** (last, now] aralığına ve son WINDOW_MIN dakikaya düşen saatler, sıralı ve tekrarsız */
export function dueTimes(slots, last, now) {
  const from = Math.max(last || 0, now - WINDOW_MIN * 60000);
  const local = new Date(now + TR_OFFSET_MIN * 60000); // UTC alanları Türkiye saatini gösterir
  const out = new Set();
  for (const back of [0, 1]) {
    const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - back);
    const iso = new Date(day).toISOString().slice(0, 10);
    const wd = (new Date(day).getUTCDay() + 6) % 7;
    for (const s of slots) {
      if ((s.s && iso < s.s) || (s.e && iso > s.e) || (s.d?.length && !s.d.includes(wd))) continue;
      const [h, m] = s.t.split(":").map(Number);
      const at = day + (h * 60 + m - TR_OFFSET_MIN) * 60000;
      if (at > from && at <= now) out.add(s.t);
    }
  }
  return [...out].sort();
}

/** Telefondan gelen listeyi doğrula ve sadeleştir (bilinmeyen alanlar atılır) */
export function cleanSlots(list) {
  if (!Array.isArray(list) || list.length > 100) return null;
  const out = [];
  for (const x of list) {
    if (!TIME.test(x?.t)) return null;
    const s = { t: x.t };
    if (Array.isArray(x.d) && x.d.length && x.d.length < 7) s.d = [...new Set(x.d.map(Number))].filter((n) => n >= 0 && n <= 6).sort();
    if (DATE.test(x.s)) s.s = x.s;
    if (DATE.test(x.e)) s.e = x.e;
    out.push(s);
  }
  return out;
}
