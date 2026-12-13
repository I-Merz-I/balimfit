// Regl döngüsü hesapları (saf fonksiyonlar; DOM yok, node ile test edilir: scripts/test-cycle.mjs).
//
// Kaynaklar:
// - Normal sınırlar (FIGO 2018): döngü 24–38 gün, kanama ≤ 8 gün, en kısa–en uzun farkı 18–25 yaşta ≤ 9 gün.
// - Sapma uyarıları Apple Sağlık "döngü sapmaları"na göre (son 6 ay): düzensiz (en kısa–en uzun ≥ 17 gün),
//   seyrek (6 ayda 1–2 regl), uzun süren (≥ 10 gün, en az 2 kez), sürekli lekelenme (en az 2 döngüde).
// - Tahmin: son 6 döngünün ortalaması (kayıt yoksa kullanıcının girdiği tipik değerler). Yumurtlama tahmini klasik
//   takvim yöntemi: sonraki regl − 14 gün; doğurgan pencere yumurtlama günüyle biten 6 gün (Wilcox 1995).
//   Yumurtlama günü döngüden döngüye çok değişir: doğum kontrolü için KULLANILMAZ.
//
// periods: [{ id, start, end? }]   end yoksa: bugün sürüyor ya da varsayılan süre kadar sürdü sayılır
// days:    { [date]: { flow?: "lekelenme"|"az"|"orta"|"yogun", symptoms?: [], moods?: [], note? } }

export const DEFAULTS = { cycleLen: 28, periodLen: 5, showFertile: true };
export const LUTEAL_DAYS = 14;
export const FERTILE_DAYS = 6;
export const PMS_DAYS = 5;
const AVG_MIN = 15, AVG_MAX = 60; // ortalamaya giren döngüler (dışındakiler büyük olasılıkla eksik kayıt)
const HISTORY = 6;

export const FLOW = { lekelenme: "Lekelenme", az: "Az", orta: "Orta", yogun: "Yoğun" };
export const BLEEDING = new Set(["az", "orta", "yogun"]);
export const SYMPTOMS = {
  kramp: "Kramp", sirt: "Bel / sırt ağrısı", basagrisi: "Baş ağrısı", siskinlik: "Şişkinlik", gogus: "Göğüs hassasiyeti",
  sivilce: "Sivilce", yorgunluk: "Yorgunluk", uykusuzluk: "Uykusuzluk", bulanti: "Bulantı", ishal: "İshal", kabizlik: "Kabızlık",
  istah: "İştah arttı", tatli: "Tatlı isteği", tuzlu: "Tuzlu isteği",
};
export const MOODS = { iyi: "İyi", enerjik: "Enerjik", sakin: "Sakin", duygusal: "Duygusal", sinirli: "Sinirli", huzunlu: "Hüzünlü", kaygili: "Kaygılı" };

// ---------- tarih ----------

const utc = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export function addD(iso, n) {
  const d = new Date(utc(iso) + n * 86400000);
  return d.toISOString().slice(0, 10);
}
/** b − a (gün) */
export const diff = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sorted = (periods) => [...periods].filter((p) => p?.start).sort((a, b) => a.start.localeCompare(b.start));

// ---------- regl aralıkları ----------

/** Bitişi girilmemiş reglin varsayılan son günü */
const assumedEnd = (p, periodLen) => addD(p.start, periodLen - 1);

/** Reglin (bugüne kadar) son günü */
export function effEnd(p, today, periodLen = DEFAULTS.periodLen) {
  if (p.end) return p.end;
  const a = assumedEnd(p, periodLen);
  if (a < today) return a;
  return today < p.start ? p.start : today;
}

/** Şu an süren regl: bitişi girilmemiş ve varsayılan süresi dolmamış, ya da bugün bitti olarak işaretli */
export function ongoing(periods, today, periodLen = DEFAULTS.periodLen) {
  return sorted(periods).reverse().find((p) => p.start <= today && (p.end ? p.end >= today : assumedEnd(p, periodLen) >= today)) ?? null;
}

/** Kayıtlı regl günleri (bugünden sonrası hariç) */
export function periodDays(periods, today, periodLen = DEFAULTS.periodLen) {
  const set = new Set();
  for (const p of periods) {
    if (!p?.start) continue;
    const e = effEnd(p, today, periodLen);
    for (let d = p.start; d <= e; d = addD(d, 1)) set.add(d);
  }
  return set;
}

/**
 * Bir günü regl günü yap (on) ya da regl günlerinden çıkar. Komşu reglle birleştirir, ortadan çıkarılınca böler.
 * Döner: { save: [period], del: [id] } (yeni reglin id'si yoktur; veritabanı verir)
 */
const withEnd = (p, end) => {
  const { end: _old, ...rest } = p;
  return end ? { ...rest, end } : rest;
};

export function markDay(periods, date, on, today, periodLen = DEFAULTS.periodLen) {
  const ranges = sorted(periods).map((p) => ({ p, s: p.start, e: effEnd(p, today, periodLen) }));
  const inside = ranges.find((r) => r.s <= date && date <= r.e);
  if (on) {
    if (inside) return { save: [], del: [] };
    const before = ranges.find((r) => r.e === addD(date, -1));
    const after = ranges.find((r) => r.s === addD(date, 1));
    // süren (bitişi girilmemiş) regl açık kalır; bugün eklenen gün de reglin sürdüğü anlamına gelir
    if (before && after) return { save: [withEnd(before.p, after.p.end)], del: [after.p.id] };
    if (before) return { save: [withEnd(before.p, date === today ? undefined : date)], del: [] };
    if (after) return { save: [{ ...after.p, start: date }], del: [] };
    return { save: [date === today ? { start: date } : { start: date, end: date }], del: [] };
  }
  if (!inside) return { save: [], del: [] };
  const { p, s, e } = inside;
  if (s === e) return { save: [], del: [p.id] };
  if (date === s) return { save: [{ ...p, start: addD(date, 1) }], del: [] };
  if (date === e) return { save: [{ ...p, end: addD(date, -1) }], del: [] };
  return { save: [{ ...p, end: addD(date, -1) }, withEnd({ start: addD(date, 1) }, p.end)], del: [] };
}

// ---------- döngüler ve istatistik ----------

/** Tamamlanmış döngüler: { start, next, len, periodLen|null } */
export function cycleList(periods) {
  const ps = sorted(periods);
  const out = [];
  for (let i = 0; i < ps.length - 1; i++) {
    out.push({ start: ps[i].start, next: ps[i + 1].start, len: diff(ps[i].start, ps[i + 1].start), periodLen: ps[i].end ? diff(ps[i].start, ps[i].end) + 1 : null });
  }
  return out;
}

export function cycleStats(periods, settings = DEFAULTS, today) {
  const s = { ...DEFAULTS, ...settings };
  const cyc = cycleList(periods).filter((c) => c.len >= AVG_MIN && c.len <= AVG_MAX).slice(-HISTORY);
  const plens = sorted(periods).filter((p) => p.end && (!today || p.end < today || p.end === today)).map((p) => diff(p.start, p.end) + 1)
    .filter((n) => n >= 1 && n <= 15).slice(-HISTORY);
  const lens = cyc.map((c) => c.len);
  return {
    cycleLen: lens.length ? Math.round(mean(lens)) : s.cycleLen,
    periodLen: plens.length ? Math.round(mean(plens)) : s.periodLen,
    cycles: lens.length,
    periods: plens.length,
    shortest: lens.length ? Math.min(...lens) : null,
    longest: lens.length ? Math.max(...lens) : null,
    fromHistory: lens.length > 0,
  };
}

/**
 * Bugünkü durum + sonraki regller.
 * Döner: { none } | { last, cycleDay, stats, ongoing, periodDay, next, daysToNext, late, ovulation, fertile:[s,e],
 *          phase, predicted: [{ start, end, ovulation, fertileStart }] }
 */
export function cycleState(periods, settings = DEFAULTS, today, count = 4) {
  const ps = sorted(periods);
  if (!ps.length) return { none: true };
  const st = cycleStats(ps, settings, today);
  const cur = ongoing(ps, today, st.periodLen);
  const last = [...ps].reverse().find((p) => p.start <= today) ?? ps[ps.length - 1];
  const next = addD(last.start, st.cycleLen);
  const late = !cur && next < today ? diff(next, today) : 0;
  const predicted = [];
  for (let k = 0; k < count + 1 && predicted.length < count; k++) {
    const s = addD(next, k * st.cycleLen);
    if (s < today || (k === 0 && late)) continue;
    const ov = addD(s, -LUTEAL_DAYS);
    predicted.push({ start: s, end: addD(s, st.periodLen - 1), ovulation: ov, fertileStart: addD(ov, -(FERTILE_DAYS - 1)) });
  }
  const ovulation = addD(next, -LUTEAL_DAYS);
  const fertile = [addD(ovulation, -(FERTILE_DAYS - 1)), ovulation];
  const daysToNext = diff(today, next);
  let phase;
  if (cur) phase = "regl";
  else if (late) phase = "gecikme";
  else if (today < fertile[0]) phase = "folikuler";
  else if (today <= ovulation) phase = "dogurgan";
  else if (daysToNext <= PMS_DAYS) phase = "regl-oncesi";
  else phase = "luteal";
  return {
    last, stats: st, ongoing: cur, cycleDay: diff(last.start, today) + 1, periodDay: cur ? diff(cur.start, today) + 1 : null,
    next, daysToNext, late, ovulation, fertile, phase, predicted,
  };
}

/**
 * Halka için döngünün her günü: [{ day, date, phase, ov }]. Uzunluk döngü süresi kadar (gecikmede bugüne kadar).
 * phase: "regl" | "folikuler" | "dogurgan" | "luteal" | "regl-oncesi" | "gecikme" (cycleState ile aynı kurallar).
 */
export function dayPhases(st, settings = DEFAULTS) {
  if (!st || st.none) return [];
  const N = Math.max(st.stats.cycleLen, st.cycleDay);
  const pLen = st.ongoing
    ? Math.max(st.periodDay, st.ongoing.end ? diff(st.ongoing.start, st.ongoing.end) + 1 : st.stats.periodLen)
    : st.last.end ? diff(st.last.start, st.last.end) + 1 : st.stats.periodLen;
  const show = settings?.showFertile !== false;
  const out = [];
  for (let day = 1; day <= N; day++) {
    const date = addD(st.last.start, day - 1);
    const toNext = diff(date, st.next);
    let phase;
    if (day <= pLen) phase = "regl";
    else if (toNext <= 0) phase = "gecikme";
    else if (date < st.fertile[0]) phase = "folikuler";
    else if (date <= st.ovulation) phase = show ? "dogurgan" : "folikuler";
    else if (toNext <= PMS_DAYS) phase = "regl-oncesi";
    else phase = "luteal";
    out.push({ day, date, phase, ov: show && date === st.ovulation && day > pLen });
  }
  return out;
}

/** Takvim için: tarih → { period, spot, predicted, fertile, ovulation, log } */
export function calendarMarks(periods, days, settings, today) {
  const st = cycleState(periods, settings, today);
  const pdays = periodDays(periods, today, st.stats?.periodLen ?? DEFAULTS.periodLen);
  const marks = {};
  const m = (d) => (marks[d] ??= {});
  for (const d of pdays) m(d).period = true;
  for (const [d, v] of Object.entries(days ?? {})) {
    if (v.flow === "lekelenme" && !pdays.has(d)) m(d).spot = true;
    if (v.symptoms?.length || v.moods?.length || v.note) m(d).log = true;
  }
  if (st.none) return marks;
  // süren reglin kalan günleri (tahmin)
  if (st.ongoing && !st.ongoing.end) {
    for (let d = addD(today, 1); d <= addD(st.ongoing.start, st.stats.periodLen - 1); d = addD(d, 1)) m(d).predicted = true;
  }
  const show = settings?.showFertile !== false;
  const windows = [{ ovulation: st.ovulation, fertileStart: st.fertile[0] }, ...st.predicted];
  for (const w of windows) {
    if (!show || w.ovulation < st.last.start) continue;
    for (let d = w.fertileStart; d <= w.ovulation; d = addD(d, 1)) if (!pdays.has(d) && d > st.last.start) m(d).fertile = true;
    if (!pdays.has(w.ovulation)) m(w.ovulation).ovulation = true;
  }
  for (const p of st.predicted) for (let d = p.start; d <= p.end; d = addD(d, 1)) if (!pdays.has(d)) m(d).predicted = true;
  return marks;
}

// ---------- sapmalar (son 6 ay) ----------

export function deviations(periods, days, today, age = 25) {
  const ps = sorted(periods);
  const from = addD(today, -182);
  const out = [];
  const cyc = cycleList(ps).filter((c) => c.next >= from);
  const lens = cyc.map((c) => c.len);
  if (lens.length >= 2) {
    const spread = Math.max(...lens) - Math.min(...lens);
    const limit = age >= 26 && age <= 41 ? 7 : 9;
    if (spread >= 17) out.push({ key: "duzensiz", level: "warn", title: "Düzensiz döngü", text: `Son 6 ayda en kısa döngün ${Math.min(...lens)}, en uzunu ${Math.max(...lens)} gün (fark ${spread} gün).` });
    else if (spread > limit) out.push({ key: "degisken", level: "info", title: "Döngü uzunluğun değişiyor", text: `Son 6 ayda ${Math.min(...lens)}–${Math.max(...lens)} gün arası (fark ${spread} gün; yaşına göre ${limit} güne kadar normal sayılır). Tahminler bu yüzden birkaç gün kayabilir.` });
  }
  const short = lens.filter((n) => n < 24).length;
  if (short >= 2) out.push({ key: "sik", level: "warn", title: "Sık regl", text: `Son 6 ayda ${short} döngün 24 günden kısa sürdü.` });
  const long = lens.filter((n) => n > 38).length;
  if (long >= 2) out.push({ key: "uzun-dongu", level: "warn", title: "Uzun döngü", text: `Son 6 ayda ${long} döngün 38 günden uzun sürdü.` });
  if (ps.length && ps[0].start <= from) {
    const n = ps.filter((p) => p.start >= from).length;
    if (n >= 1 && n <= 2) out.push({ key: "seyrek", level: "warn", title: "Seyrek regl", text: `Son 6 ayda yalnızca ${n} kez regl kaydedildi.` });
  }
  const prolonged = ps.filter((p) => p.start >= from && p.end && diff(p.start, p.end) + 1 >= 10).length;
  if (prolonged >= 2) out.push({ key: "uzun-regl", level: "warn", title: "Uzun süren regl", text: `Son 6 ayda ${prolonged} kez 10 gün ya da daha uzun sürdü.` });
  const pdays = periodDays(ps, today);
  const spotCycles = new Set();
  for (const [d, v] of Object.entries(days ?? {})) {
    if (d < from || v.flow !== "lekelenme" || pdays.has(d)) continue;
    const owner = [...ps].reverse().find((p) => p.start <= d);
    spotCycles.add(owner?.start ?? "önce");
  }
  if (spotCycles.size >= 2) out.push({ key: "lekelenme", level: "warn", title: "Ara lekelenme", text: `Son 6 ayda ${spotCycles.size} döngüde regl dışında lekelenme kaydedildi.` });
  return out;
}

// ---------- belirtiler ----------

/** Son ~3 döngüdeki en sık belirtiler ve genelde ne zaman oldukları */
export function symptomInsights(periods, days, today, limit = 5) {
  const ps = sorted(periods);
  const from = ps.length >= 3 ? ps[ps.length - 3].start : addD(today, -90);
  const pdays = periodDays(ps, today);
  const counts = {};
  for (const [d, v] of Object.entries(days ?? {})) {
    if (d < from || d > today) continue;
    for (const k of v.symptoms ?? []) {
      const c = (counts[k] ??= { n: 0, regl: 0, once: 0, diger: 0 });
      c.n++;
      if (pdays.has(d)) c.regl++;
      else if (ps.some((p) => p.start > d && diff(d, p.start) <= PMS_DAYS)) c.once++;
      else c.diger++;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, limit)
    .map(([k, c]) => {
      const top = [["regl", c.regl], ["once", c.once], ["diger", c.diger]].sort((a, b) => b[1] - a[1])[0];
      const when = c.n >= 2 && top[1] / c.n >= 0.6 ? { regl: "çoğunlukla regl sırasında", once: "çoğunlukla regl öncesi", diger: "döngünün diğer günlerinde" }[top[0]] : "";
      return { key: k, label: SYMPTOMS[k] ?? k, n: c.n, when };
    });
}

// ---------- dönem bilgisi ----------

export const PHASES = {
  regl: {
    name: "Regl", ico: "🩸",
    text: "Rahim iç zarı dökülüyor. Kramp ve yorgunluk olabilir.",
    tip: "Demir kaybını karşılamak için kırmızı et, mercimek, nohut, ıspanak; yanında C vitamini (limon, biber) emilimi artırır. Hafif yürüyüş ve esneme krampa iyi gelebilir; ağır antrenman zorlarsa hafifletmek normal.",
  },
  folikuler: {
    name: "Foliküler dönem", ico: "🌱",
    text: "Regl bitti, östrojen yükseliyor. Çoğu kişide enerji ve ruh hali iyileşir.",
    tip: "Genelde antrenmanda en güçlü hissedilen günler; ağırlık artırmayı denemek için iyi bir zaman.",
  },
  dogurgan: {
    name: "Tahmini doğurgan dönem", ico: "✨",
    text: "Yumurtlama bu günlerde olabilir (takvim tahmini; gerçek gün döngüden döngüye kayar).",
    tip: "Bu tahmin doğum kontrolü için kullanılamaz.",
  },
  luteal: {
    name: "Luteal dönem", ico: "🌙",
    text: "Yumurtlama sonrası progesteron yükselir; vücut ısısı ve iştah biraz artabilir.",
    tip: "Bu dönemde dinlenme harcaması günde birkaç on kcal artabilir, iştah ise genelde daha çok artar (çalışmalarda ortalama ~170 kcal/gün). Proteinli, lifli ara öğünler tokluğu uzatır.",
  },
  "regl-oncesi": {
    name: "Regl öncesi", ico: "🌧",
    text: "Regl yaklaşıyor. Şişkinlik, göğüs hassasiyeti, tatlı isteği ve duygusal dalgalanma sık görülür.",
    tip: "Tartıda geçici +0,5–1 kg su tutulması normal; uygulama bu günlerde kilo ortalamanı az etkiler. Tuzu azaltmak ve su içmek şişkinliğe iyi gelebilir.",
  },
  gecikme: {
    name: "Gecikme", ico: "⏳",
    text: "Regl tahmin edilen tarihten sonra henüz başlamadı.",
    tip: "Stres, uyku düzeni, hızlı kilo değişimi ve yoğun spor döngüyü birkaç gün kaydırabilir. Uzun sürerse ya da başka belirti varsa doktora danış.",
  },
};
