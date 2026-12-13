// Hedef hesabı, tartı trendi, kendini düzelten harcama tahmini ve spor kalorisi.
// Saf fonksiyonlar: DOM/IndexedDB yok, node ile test edilebilir (scripts/test-goal.mjs).
//
// Kaynaklar (12.12.2026 araştırması):
//  - BMR: Mifflin-St Jeor (Frankenfield 2005 sistematik derleme: en isabetli denklem)
//  - Adım basamakları: Tudor-Locke & Bassett 2004 (katsayı eşleştirmesi yaklaşık)
//  - Kilo başına enerji: Hall 2008 (Forbes eğrisi), yağ oranı: Deurenberg 1991
//  - Kilo düştükçe harcama: Hall 2011 (~24 kcal/gün/kg)
//  - Protein: 1,2–1,6 g/kg kilo verirken (Leidy 2015); <1,0 g/kg kas kaybı riski (2024 meta-analiz)
//  - Trend: %10 üstel hareketli ortalama (Hacker's Diet)
//  - Koşu bandı: ACSM metabolik denklemleri; diğerleri: Compendium of Physical Activities

export const KCAL_PER_KG_FAT = 9440; // ρF = 39,5 MJ/kg
export const KCAL_PER_KG_LEAN = 1816; // ρL = 7,6 MJ/kg
const FORBES_C = 10.4;

export const ACTIVITY_BY_STEPS = [
  { max: 5000, factor: 1.2, label: "Hareketsiz" },
  { max: 7500, factor: 1.375, label: "Az hareketli" },
  { max: 10000, factor: 1.45, label: "Orta hareketli" },
  { max: 12500, factor: 1.55, label: "Hareketli" },
  { max: Infinity, factor: 1.7, label: "Çok hareketli" },
];

/** Adım bilinmiyorsa: "Günün çoğu nasıl geçiyor?" */
export const LIFESTYLES = {
  oturarak: { factor: 1.2, label: "Çoğunlukla oturarak" },
  yuruyerek: { factor: 1.375, label: "Ders/iş + günlük yürüyüş" },
  ayakta: { factor: 1.55, label: "Çoğunlukla ayakta / yürüyerek" },
};

export const MIN_KCAL = { kadin: 1200, erkek: 1500 };
export const DEFICIT_OPTIONS = Array.from({ length: 12 }, (_, i) => 200 + i * 50); // 200..750

const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

// ---------- tarih yardımcıları (YYYY-MM-DD, yerel) ----------

export function addDaysISO(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
  const t = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86400000);
}

// ---------- profil ----------

/**
 * profile: { sex: "kadin"|"erkek", age, heightCm, steps?, lifestyle?, deficit,
 *            dietStart?: ISO, startWeight?, tdeeAdjust? (uyarlama ile onaylanan fark, kcal) }
 */
export function profileComplete(p) {
  return !!(p && (p.sex === "kadin" || p.sex === "erkek") && p.age > 0 && p.heightCm > 0
    && (p.steps > 0 || LIFESTYLES[p.lifestyle]) && p.deficit >= 0);
}

export function bmrMSJ({ sex, age, heightCm }, kg) {
  return 10 * kg + 6.25 * heightCm - 5 * age + (sex === "erkek" ? 5 : -161);
}

export function activity(p) {
  if (p.steps > 0) {
    const a = ACTIVITY_BY_STEPS.find((x) => p.steps < x.max);
    return { factor: a.factor, label: a.label, by: "steps" };
  }
  const l = LIFESTYLES[p.lifestyle] ?? LIFESTYLES.oturarak;
  return { factor: l.factor, label: l.label, by: "lifestyle" };
}

export const bmi = (kg, heightCm) => kg / (heightCm / 100) ** 2;

/** Deurenberg 1991: %yağ = 1,2·BMI + 0,23·yaş − 10,8·(erkek) − 5,4 */
export function bodyFatPct(p, kg) {
  return Math.min(60, Math.max(5, 1.2 * bmi(kg, p.heightCm) + 0.23 * p.age - 10.8 * (p.sex === "erkek" ? 1 : 0) - 5.4));
}

/** Verilen/alınan 1 kg vücut ağırlığının enerjisi (kcal/kg), Hall 2008 + Forbes */
export function energyPerKg(p, kg) {
  const fatKg = (bodyFatPct(p, kg) / 100) * kg;
  const leanShare = FORBES_C / (FORBES_C + fatKg);
  return KCAL_PER_KG_FAT * (1 - leanShare) + KCAL_PER_KG_LEAN * leanShare;
}

/** BMI 25'e karşılık gelen kilo (protein referansı için) */
export const bmi25Weight = (heightCm) => 25 * (heightCm / 100) ** 2;

/** Yağ: kalorinin %30'u (EFSA aralığı %20–35); karbonhidrat: protein ve yağdan kalan */
export const FAT_SHARE = 0.3;
export function carbFatTargets(goal, protein) {
  const fat = Math.round((goal * FAT_SHARE) / 9);
  const carb = Math.max(0, Math.round((goal - protein * 4 - fat * 9) / 4));
  return { carb, fat };
}

export function proteinTargets(p, kg) {
  const ref = Math.min(kg, bmi25Weight(p.heightCm));
  return { target: Math.round(1.4 * ref), min: Math.round(1.0 * kg), ref: round(ref, 1) };
}

/**
 * Günün hedefleri. exerciseKcal: o gün tamamlanan sporun net kalorisi.
 * Döner: { bmr, factor, activityLabel, tdeeFormula, tdee, deficit, goal, floor, floored, deficitWarn,
 *          protein, proteinMin, carb, fat, weeklyLossKg, kcalPerKg }
 */
export function computeTargets(p, kg, exerciseKcal = 0) {
  const bmr = bmrMSJ(p, kg);
  const act = activity(p);
  const tdeeFormula = bmr * act.factor;
  const tdee = tdeeFormula + (Number(p.tdeeAdjust) || 0);
  const deficit = Number(p.deficit) || 0;
  const floor = MIN_KCAL[p.sex] ?? 1200;
  const floored = tdee - deficit < floor;
  const baseGoal = Math.max(tdee - deficit, floor);
  const goal = baseGoal + Math.max(0, exerciseKcal);
  const kcalPerKg = energyPerKg(p, kg);
  const realDeficit = tdee - baseGoal;
  const prot = proteinTargets(p, kg);
  const cf = carbFatTargets(Math.round(goal), prot.target);
  return {
    bmr: Math.round(bmr),
    factor: act.factor,
    activityLabel: act.label,
    tdeeFormula: Math.round(tdeeFormula),
    tdee: Math.round(tdee),
    deficit,
    goal: Math.round(goal),
    exerciseKcal: Math.round(Math.max(0, exerciseKcal)),
    floor,
    floored,
    deficitWarn: deficit > 0.25 * tdee,
    protein: prot.target,
    proteinMin: prot.min,
    proteinRef: prot.ref,
    carb: cf.carb,
    fat: cf.fat,
    weeklyLossKg: round((Math.max(0, realDeficit) * 7) / kcalPerKg, 2),
    kcalPerKg: Math.round(kcalPerKg),
  };
}

// ---------- tartı trendi ----------

/**
 * weights: [{date, kg}] (aynı gün birden çoksa sonuncusu), periods: [{start, end?}]
 * Döner: [{date, trend, kg|null, interp, period}] ilk tartıdan `until` gününe kadar her gün.
 * Tartılmayan günler iki tartı arasında doğrusal doldurulur (son tartıdan sonrası trend sabit kalır).
 * Regl günleri ve önceki 2 gün trende düşük ağırlıkla (α 0,025) girer.
 */
export const TREND_ALPHA = 0.1;
const PERIOD_ALPHA = 0.025;
export const PERIOD_DEFAULT_DAYS = 5;
export const PERIOD_PRE_DAYS = 2;

export function periodDaySet(periods = [], today) {
  const set = new Set();
  for (const pr of periods) {
    if (!pr?.start) continue;
    const end = pr.end ?? addDaysISO(pr.start, PERIOD_DEFAULT_DAYS - 1);
    const last = today && end > today ? today : end;
    for (let d = addDaysISO(pr.start, -PERIOD_PRE_DAYS); d <= last; d = addDaysISO(d, 1)) set.add(d);
  }
  return set;
}

export function weightTrend(weights, periods = [], until) {
  const byDate = new Map();
  for (const w of [...weights].sort((a, b) => a.date.localeCompare(b.date))) {
    if (w?.date && w.kg > 0) byDate.set(w.date, Number(w.kg));
  }
  const dates = [...byDate.keys()].sort();
  if (!dates.length) return [];
  const end = until && until > dates[dates.length - 1] ? until : dates[dates.length - 1];
  const pset = periodDaySet(periods, end);
  const out = [];
  let trend = byDate.get(dates[0]);
  let wi = 0;
  for (let d = dates[0]; d <= end; d = addDaysISO(d, 1)) {
    let kg = byDate.get(d) ?? null;
    let value = kg;
    let interp = false;
    if (kg == null) {
      while (wi < dates.length - 1 && dates[wi + 1] <= d) wi++;
      const prev = dates[wi], next = dates[wi + 1];
      if (next && next > d) {
        const t = daysBetween(prev, d) / daysBetween(prev, next);
        value = byDate.get(prev) + (byDate.get(next) - byDate.get(prev)) * t;
        interp = true;
      }
    } else {
      while (wi < dates.length - 1 && dates[wi + 1] <= d) wi++;
    }
    const period = pset.has(d);
    if (value != null) trend += (period ? PERIOD_ALPHA : TREND_ALPHA) * (value - trend);
    out.push({ date: d, trend: round(trend, 2), kg, interp, period });
  }
  return out;
}

// ---------- kendini düzeltme (uyarlama) ----------

export const ADAPT = { windowMax: 28, windowMin: 21, minMealsPerDay: 2, minWeighInsPerWeek: 2, skipFirstDays: 14, suggestDiff: 100 };

/**
 * days: { [date]: { kcal, meals, exercise } } kayıtlı günler (meals = kayıt olan öğün sayısı)
 * Döner: { ok, reason?, from, to, days, loggedDays, avgIntake, avgExercise, trendChange, kcalPerKg,
 *          tdeeTotal, baseTdee, adjust, suggest }
 */
export function adaptiveEstimate({ profile, weights, periods, days, today }) {
  const to = addDaysISO(today, -1); // bugün henüz bitmedi
  let from = addDaysISO(to, -(ADAPT.windowMax - 1));
  if (profile.dietStart) {
    // Diyetin ilk 14 günü su/glikojen kaybı yüzünden dışlanır (diyet eskiyse pencereyi etkilemez)
    const minFrom = addDaysISO(profile.dietStart, ADAPT.skipFirstDays);
    if (minFrom > from) from = minFrom;
  }
  const span = daysBetween(from, to) + 1;
  const base = { ok: false, from, to, days: span };
  if (span < ADAPT.windowMin) return { ...base, reason: "Yeterli gün yok (en az 21 gün kayıt + tartı gerekiyor)." };

  const trend = weightTrend(weights, periods, to);
  const tFrom = trend.find((t) => t.date === from);
  const tTo = trend.find((t) => t.date === to);
  if (!tFrom || !tTo) return { ...base, reason: "Bu dönemin başında ve sonunda tartı verisi yok." };

  const weighIns = weights.filter((w) => w.date >= from && w.date <= to).length;
  if (weighIns < Math.ceil((span / 7) * ADAPT.minWeighInsPerWeek)) {
    return { ...base, reason: `Haftada en az ${ADAPT.minWeighInsPerWeek} tartı gerekiyor.` };
  }
  const pset = periodDaySet(periods, today);
  if (pset.has(to)) return { ...base, reason: "Regl dönemi: öneri birkaç gün sonra (su tutulması tartıyı şaşırtır)." };

  let intake = 0, ex = 0, n = 0;
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    const day = days[d];
    if (day && day.meals >= ADAPT.minMealsPerDay) {
      intake += day.kcal;
      ex += day.exercise || 0;
      n++;
    }
  }
  if (n < Math.ceil(span * 0.66)) return { ...base, loggedDays: n, reason: "Günlerin çoğunda en az 2 öğün kaydı gerekiyor." };

  const avgIntake = intake / n;
  const avgExercise = ex / n;
  const midKg = (tFrom.trend + tTo.trend) / 2;
  const kcalPerKg = energyPerKg(profile, midKg);
  const trendChange = tTo.trend - tFrom.trend; // negatif = kayıp
  const tdeeTotal = avgIntake - (trendChange * kcalPerKg) / span;
  const baseTdee = tdeeTotal - avgExercise;
  const formula = bmrMSJ(profile, tTo.trend) * activity(profile).factor;
  const adjust = Math.round(baseTdee - formula);
  const current = Number(profile.tdeeAdjust) || 0;
  return {
    ok: true,
    from, to, days: span,
    loggedDays: n,
    avgIntake: Math.round(avgIntake),
    avgExercise: Math.round(avgExercise),
    trendChange: round(trendChange, 2),
    kcalPerKg: Math.round(kcalPerKg),
    tdeeTotal: Math.round(tdeeTotal),
    baseTdee: Math.round(baseTdee),
    formulaTdee: Math.round(formula),
    adjust,
    suggest: Math.abs(adjust - current) > ADAPT.suggestDiff,
  };
}

/**
 * Kayıtlara göre beklenen kilo değişimi ile tartı trendini karşılaştırır.
 * days: { [date]: {kcal, meals, exercise} }; yalnızca ≥2 öğünlü günler sayılır.
 */
export function expectedVsActual({ profile, weights, periods, days, from, to }) {
  const trend = weightTrend(weights, periods, to);
  const a = trend.find((t) => t.date === from), b = trend.find((t) => t.date === to);
  if (!a || !b) return null;
  let balance = 0, n = 0;
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    const day = days[d];
    if (!day || day.meals < ADAPT.minMealsPerDay) continue;
    const t = trend.find((x) => x.date === d)?.trend ?? a.trend;
    const tdee = bmrMSJ(profile, t) * activity(profile).factor + (Number(profile.tdeeAdjust) || 0) + (day.exercise || 0);
    balance += day.kcal - tdee;
    n++;
  }
  if (!n) return null;
  const span = daysBetween(from, to) + 1;
  // kaydı olmayan günler ortalama açıkla sayılır
  const totalBalance = (balance / n) * span;
  const kcalPerKg = energyPerKg(profile, (a.trend + b.trend) / 2);
  return { expectedKg: round(totalBalance / kcalPerKg, 1), actualKg: round(b.trend - a.trend, 1), loggedDays: n, days: span };
}

// ---------- spor kalorisi (net: dinlenme harcaması düşülmüş) ----------

const MLO2_TO_KCAL = 5 / 1000; // 1 L O2 ≈ 5 kcal
export const WALK_MAX_KMH = 6.5;

/** Koşu bandı (ACSM). speedKmh, inclinePct, minutes, kg → net kcal */
export function treadmillKcal({ speedKmh, inclinePct = 0, minutes, kg }) {
  const S = (Number(speedKmh) * 1000) / 60; // m/dk
  const G = Math.max(0, Number(inclinePct) || 0) / 100;
  if (!(S > 0) || !(minutes > 0) || !(kg > 0)) return 0;
  const running = Number(speedKmh) > WALK_MAX_KMH;
  const netVO2 = running ? 0.2 * S + 0.9 * S * G : 0.1 * S + 1.8 * S * G; // 3,5 dinlenme hariç
  return Math.round(netVO2 * kg * MLO2_TO_KCAL * minutes);
}

/** Compendium MET değerleri (bisiklet: 2011 kodları 02011/02012/02013; ağırlık: 2024 kondisyon) */
export const MET = {
  bisiklet: { hafif: 3.5, orta: 6.8, zor: 8.8 },
  agirlik: { normal: 3.5, agir: 5.0 },
};

export const metKcal = (met, minutes, kg) => (met > 1 && minutes > 0 && kg > 0 ? Math.round((met - 1) * kg * (minutes / 60)) : 0);

/**
 * Ağırlık antrenmanı süresi tahmini, yalnızca set ve tekrardan: tekrar başına ~3 sn iş + set başına ~90 sn
 * (hazırlık + toparlanma; ağırlık MET değeri setler arası molaları da içeren normal bir antrenmana göredir).
 * Dinlenme süresi girilmez, gün gün değişebildiği için sabit ortalama kullanılır.
 */
export const REP_SEC = 3;
export const SET_OVERHEAD_SEC = 90;
export function strengthMinutes(totalSets, totalReps) {
  return Math.round((totalReps * REP_SEC + totalSets * SET_OVERHEAD_SEC) / 60);
}
