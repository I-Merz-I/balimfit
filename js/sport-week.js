// Spor sekmesinin saf hesapları (DOM ve veritabanı yok; Node'da test edilir: scripts/test-sport.mjs).
// Hafta Pazartesi başlar. Tarihler "YYYY-AA-GG".

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const MONTHS3 = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

const parse = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
export const plusDays = (s, n) => {
  const dt = parse(s);
  dt.setDate(dt.getDate() + n);
  return iso(dt);
};

/** Tarihin içinde olduğu haftanın Pazartesi'si */
export function weekStart(s) {
  const dt = parse(s);
  return plusDays(s, -((dt.getDay() + 6) % 7));
}

/** Pazartesi'den başlayan 7 gün */
export const weekDays = (start) => Array.from({ length: 7 }, (_, i) => plusDays(start, i));

/** 0 → "Bu hafta", -1 → "Geçen hafta", -3 → "3 hafta önce" */
export const weekLabel = (offset) => (offset >= 0 ? "Bu hafta" : offset === -1 ? "Geçen hafta" : `${-offset} hafta önce`);

/** "7–13 Aralık"; ay değişiyorsa "30 Kas – 6 Ara" */
export function rangeLabel(start) {
  const a = parse(start), b = parse(plusDays(start, 6));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} ${MONTHS[a.getMonth()]}`;
  return `${a.getDate()} ${MONTHS3[a.getMonth()]} – ${b.getDate()} ${MONTHS3[b.getMonth()]}`;
}

/** Kısa hafta etiketi (grafik altı): "30 Kas" */
export const shortDate = (s) => `${parse(s).getDate()} ${MONTHS3[parse(s).getMonth()]}`;

/** Haftanın toplamları: { byDay: {tarih: kcal}, kcal, days } */
export function weekTotals(workouts, days) {
  const byDay = {};
  for (const w of workouts) if (days.includes(w.date)) byDay[w.date] = (byDay[w.date] ?? 0) + (w.kcal || 0);
  return { byDay, kcal: Object.values(byDay).reduce((t, k) => t + k, 0), days: Object.keys(byDay).length };
}

/** Son n haftanın toplam kalorisi (eskiden yeniye). Her öğe { start, offset, kcal } */
export function weeklyBars(workouts, currentStart, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const offset = i - (n - 1);
    const start = plusDays(currentStart, offset * 7);
    return { start, offset, kcal: weekTotals(workouts, weekDays(start)).kcal };
  });
}

// ---------- antrenmana gün atama ----------

/** Pazartesi = 0 … Pazar = 6 */
export const weekdayIndex = (s) => (parse(s).getDay() + 6) % 7;
export const WD_SHORT = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

const ASCII = { ı: "i", İ: "i", ş: "s", ç: "c", ğ: "g", ü: "u", ö: "o", â: "a", î: "i", û: "u" };
const EXACT = { pzt: 0, pts: 0, pzts: 0, ptesi: 0, sal: 1, crs: 2, car: 2, cars: 2, crsb: 2, per: 3, pers: 3, prs: 3, prsb: 3,
  cum: 4, cmt: 5, cts: 5, ctesi: 5, paz: 6 };
// uzun adlar önce: "cumartesi" "cuma"dan, "pazartesi" "pazar"dan önce denenir
const PREFIX = [["pazartesi", 0], ["cumartesi", 5], ["carsamba", 2], ["persembe", 3], ["sali", 1], ["cuma", 4], ["pazar", 6]];

/** Program gününün adından haftanın günleri ("Pazartesi: bacak" → [0], "Salı ve Cuma" → [1, 4]) */
export function guessWeekdays(name) {
  const words = String(name ?? "").toLocaleLowerCase("tr-TR").replace(/[ıişçğüöâîû]/g, (c) => ASCII[c] ?? c).split(/[^a-z]+/).filter(Boolean);
  const out = new Set();
  for (const w of words) {
    if (w in EXACT) out.add(EXACT[w]);
    else {
      const p = PREFIX.find(([k]) => w.startsWith(k));
      if (p) out.add(p[1]);
    }
  }
  return [...out].sort((a, b) => a - b);
}

/** Antrenmana atanmış günler: kayıtlıysa o, eski kayıtlarda addan tahmin (boş = gün seçilmemiş) */
export const plannedDays = (d) => (Array.isArray(d.wd) ? d.wd : guessWeekdays(d.name));

/**
 * Haftanın planlı antrenmanları [{ date, day, wo }] (tarih sırasıyla). wo: o planı karşılayan kayıt ya da null.
 * Önce aynı gün yapılmış kayıt; yoksa aynı hafta içinde o program günü için kullanılmamış başka bir kayıt
 * (planlanandan farklı günde yapılmış).
 */
export function weekPlan(program, workouts, days) {
  const occ = [];
  days.forEach((date, i) => {
    for (const day of program) if (plannedDays(day).includes(i)) occ.push({ date, day, wo: null });
  });
  const wos = workouts.filter((w) => w.dayId && days.includes(w.date));
  const used = new Set();
  const take = (o, match) => {
    const w = wos.find((x) => !used.has(x) && x.dayId === o.day.id && match(x));
    if (w) {
      o.wo = w;
      used.add(w);
    }
  };
  for (const o of occ) take(o, (x) => x.date === o.date);
  for (const o of occ) if (!o.wo) take(o, () => true);
  return occ;
}

/**
 * Hafta listesinin 7 satırı ve plan. rows[i] = { date, done, plan }
 * - done: o tarihte yapılmış kayıtlar (programsız kardiyo dahil)
 * - plan: o güne planlı olup o gün yapılmamış antrenmanlar [{ day, wo }]; wo varsa aynı hafta başka gün yapılmış
 * plan: weekPlan (özetteki "2/4" sayısı)
 */
export function weekRows(program, workouts, days) {
  const plan = weekPlan(program, workouts, days);
  const rows = days.map((date) => ({
    date,
    done: workouts.filter((w) => w.date === date),
    plan: plan.filter((o) => o.date === date && o.wo?.date !== date).map(({ day, wo }) => ({ day, wo })),
  }));
  return { rows, plan };
}
