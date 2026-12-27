// İlaç hatırlatması hesapları (saf fonksiyonlar; DOM yok, node ile test edilir: scripts/test-meds.mjs).
//
// med: { id, name, times: ["09:00", "21:00"], days: null | [0..6] (Pt=0), start: "YYYY-MM-DD", end?, notify }
// log: medLog kayıtları [{ key, date, medId, time, takenAt }]

export const DEFAULT_TIMES = {
  1: ["09:00"],
  2: ["09:00", "21:00"],
  3: ["08:00", "14:00", "20:00"],
  4: ["08:00", "12:00", "16:00", "20:00"],
};
export const DUE_BEFORE_MIN = 30; // saatinden bu kadar önce "sırası geldi" sayılır
export const MISSED_AFTER_MIN = 180; // saatinden bu kadar sonra işaretlenmemişse "içilmedi"

export const toMin = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + m;
};
export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t));

/** Haftanın günü, pazartesi 0 */
export function weekdayIdx(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** İlaç o gün alınacak mı */
export function activeOn(med, date) {
  if (!med?.times?.length) return false;
  if (med.start && date < med.start) return false;
  if (med.end && date > med.end) return false;
  if (Array.isArray(med.days) && med.days.length && !med.days.includes(weekdayIdx(date))) return false;
  return true;
}

/** O günün dozları, saate göre gruplu: [{ time, meds: [med] }] */
export function dosesFor(meds, date) {
  const by = new Map();
  for (const m of meds) {
    if (!activeOn(m, date)) continue;
    for (const t of new Set(m.times)) {
      if (!by.has(t)) by.set(t, []);
      by.get(t).push(m);
    }
  }
  return [...by.entries()].sort((a, b) => toMin(a[0]) - toMin(b[0])).map(([time, list]) => ({ time, meds: list }));
}

/** Bir saatteki ilaçların işaretleri: { taken: Set(medId), takenAt: en son işaret zamanı | null } */
export function slotLog(slot, log) {
  const taken = new Set();
  let takenAt = null;
  for (const l of log) {
    if (l.time !== slot.time || !slot.meds.some((m) => m.id === l.medId)) continue;
    taken.add(l.medId);
    takenAt = Math.max(takenAt ?? 0, l.takenAt ?? 0) || takenAt;
  }
  return { taken, takenAt };
}

/**
 * Saat satırının durumu: "done" (hepsi içildi) | "due" (sırası geldi) | "missed" (içilmedi) | "later" (henüz erken)
 * nowMin: bugünün dakikası (0–1439)
 */
export function slotState(slot, log, date, today, nowMin) {
  const { taken } = slotLog(slot, log);
  if (slot.meds.every((m) => taken.has(m.id))) return "done";
  if (date < today) return "missed";
  if (date > today) return "later";
  const t = toMin(slot.time);
  if (nowMin >= t + MISSED_AFTER_MIN) return "missed";
  if (nowMin >= t - DUE_BEFORE_MIN) return "due";
  return "later";
}

/** Bildirim saatleri (bildirimi açık, süresi bitmemiş ilaçlar), sıralı ve tekrarsız */
export function notifyTimes(meds, today) {
  const set = new Set();
  for (const m of meds) {
    if (m.notify === false || (m.end && m.end < today)) continue;
    for (const t of m.times ?? []) if (validTime(t)) set.add(t);
  }
  return [...set].sort((a, b) => toMin(a) - toMin(b));
}

/**
 * Bildirim sunucusuna gidecek zamanlar: [{ t: "09:00", d?: [günler], s?: ilk gün, e?: son gün }].
 * İlaç adı, doz ya da kimlik gitmez.
 */
export function medSlots(meds, today) {
  return meds.filter((m) => m.notify !== false && !(m.end && m.end < today)).flatMap((m) => (m.times ?? []).filter(validTime).map((t) => ({
    t, ...(Array.isArray(m.days) && m.days.length && m.days.length < 7 ? { d: m.days } : {}), ...(m.start ? { s: m.start } : {}), ...(m.end ? { e: m.end } : {}),
  })));
}

/** "A", "A ve B", "A, B ve C" */
export function joinNames(names) {
  const n = names.filter(Boolean);
  if (n.length <= 1) return n[0] ?? "";
  return `${n.slice(0, -1).join(", ")} ve ${n[n.length - 1]}`;
}

const WD = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];
/** "günde 2 kez · 09:00, 21:00 · her gün" (bitiş tarihi biçimi arayüzde eklenir) */
export function medSummary(med) {
  const times = [...(med.times ?? [])].sort((a, b) => toMin(a) - toMin(b));
  const days = Array.isArray(med.days) && med.days.length && med.days.length < 7
    ? [...med.days].sort((a, b) => a - b).map((d) => WD[d]).join(", ")
    : "her gün";
  return `günde ${times.length} kez · ${times.join(", ")} · ${days}`;
}
