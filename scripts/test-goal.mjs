// js/goal.js hesap testleri.  Çalıştırma:  node scripts/test-goal.mjs
import assert from "node:assert/strict";
import * as G from "../js/goal.js";

let failed = 0;
const t = (name, fn) => {
  try {
    fn();
    console.log("✓", name);
  } catch (err) {
    failed++;
    console.error("✗", name, "\n ", err.message);
  }
};
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} ≉ ${b} (±${tol})`);

const ornek = { sex: "kadin", age: 20, heightCm: 155, steps: 6000, deficit: 500 };

t("Mifflin-St Jeor: 155 cm, 71 kg, 20 yaş kadın → 1418", () => near(G.bmrMSJ(ornek, 71), 1417.75, 0.01));
t("Adım katsayıları", () => {
  assert.equal(G.activity({ steps: 4000 }).factor, 1.2);
  assert.equal(G.activity({ steps: 5000 }).factor, 1.375);
  assert.equal(G.activity({ steps: 9999 }).factor, 1.45);
  assert.equal(G.activity({ steps: 10000 }).factor, 1.55);
  assert.equal(G.activity({ steps: 13000 }).factor, 1.7);
  assert.equal(G.activity({ lifestyle: "ayakta" }).factor, 1.55);
});
t("Hedef: 1418 × 1,375 − 500 ≈ 1450", () => {
  const r = G.computeTargets(ornek, 71);
  assert.equal(r.tdee, 1949);
  assert.equal(r.goal, 1449);
  assert.equal(r.floored, false);
  near(r.weeklyLossKg, 0.49, 0.02, "haftalık kayıp");
});
t("Alt sınır 1200 (kadın), spor kalorisi üstüne eklenir", () => {
  const r = G.computeTargets({ ...ornek, steps: 3000, deficit: 750 }, 71, 200);
  assert.equal(r.floored, true);
  assert.equal(r.goal, 1400);
  assert.equal(r.deficitWarn, true);
});
t("Onaylanmış uyarlama farkı harcamaya eklenir", () => {
  assert.equal(G.computeTargets({ ...ornek, tdeeAdjust: -150 }, 71).goal, 1299);
});
t("Protein: 1,4 × BMI-25 kilosu (60,1) ≈ 84; alt eşik 71", () => {
  const p = G.proteinTargets(ornek, 71);
  assert.equal(p.target, 84);
  assert.equal(p.min, 71);
  assert.equal(G.proteinTargets(ornek, 55).target, 77); // normal kiloda mevcut kilo
});
t("Yağ oranı (Deurenberg) ve kilo başına enerji (Hall)", () => {
  near(G.bodyFatPct(ornek, 71), 34.7, 0.2, "%yağ");
  near(G.energyPerKg(ornek, 71), 7180, 30, "kcal/kg");
  assert.ok(G.energyPerKg(ornek, 60) < G.energyPerKg(ornek, 71), "yağ azaldıkça düşer");
});
t("Koşu bandı ACSM: 71 kg, 5,5 km/h, %8, 30 dk ≈ 240 net", () => {
  near(G.treadmillKcal({ speedKmh: 5.5, inclinePct: 8, minutes: 30, kg: 71 }), 238, 3);
  assert.ok(G.treadmillKcal({ speedKmh: 9, inclinePct: 0, minutes: 30, kg: 71 }) > 300, "koşu");
  assert.equal(G.treadmillKcal({ speedKmh: 0, minutes: 30, kg: 71 }), 0);
});
t("MET: ağırlık 45 dk normal ≈ 133; süre tahmini", () => {
  assert.equal(G.metKcal(G.MET.agirlik.normal, 45, 71), 133);
  assert.equal(G.strengthMinutes(15, 180), 32); // 5 hareket × 3 set × 12 tekrar
});
t("Trend: %10 üstel ortalama, boş günler doğrusal", () => {
  const tr = G.weightTrend([{ date: "2026-12-01", kg: 70 }, { date: "2026-12-03", kg: 72 }], [], "2026-12-05");
  assert.equal(tr.length, 5);
  assert.equal(tr[0].trend, 70);
  near(tr[1].trend, 70.1, 0.001, "ara gün 71 → 70,1");
  assert.equal(tr[1].interp, true);
  near(tr[2].trend, 70.29, 0.001);
  assert.equal(tr[4].trend, tr[2].trend, "son tartıdan sonra sabit");
});
t("Regl günleri trendi az etkiler", () => {
  const w = [{ date: "2026-12-01", kg: 70 }, { date: "2026-12-02", kg: 71 }];
  const normal = G.weightTrend(w, [], "2026-12-02");
  const regl = G.weightTrend(w, [{ start: "2026-12-02" }], "2026-12-02");
  assert.ok(regl[1].trend < normal[1].trend);
  assert.equal(regl[1].period, true);
  assert.ok(G.periodDaySet([{ start: "2026-12-10" }], "2026-12-31").has("2026-12-08"), "önceki 2 gün");
  assert.equal(G.periodDaySet([{ start: "2026-12-10" }], "2026-12-31").has("2026-12-15"), false, "5 gün");
});

// Uyarlama: 28 gün, günde 1900 kcal, trend 71 → ~69,8 (−1,2 kg)
function scenario({ days = 28, intake = 1900, lossKg = 1.2, weighEvery = 2, meals = 2, dietStart, periods = [] } = {}) {
  const today = "2026-12-31";
  const start = G.addDaysISO(today, -days - 20);
  const w = [], d = {};
  // trend oturması için 20 gün öncesinden sabit eğimli tartılar
  const total = days + 20;
  for (let i = 0; i <= total; i++) {
    const date = G.addDaysISO(start, i);
    if (i % weighEvery === 0) w.push({ date, kg: 71 + 20 * (lossKg / days) - (lossKg / days) * i });
    d[date] = { kcal: intake, meals, exercise: 0 };
  }
  return { profile: { ...ornek, dietStart }, weights: w, periods, days: d, today };
}
t("Uyarlama: 1900 kcal, 28 günde −1,2 kg → harcama ≈ 2210", () => {
  const r = G.adaptiveEstimate(scenario());
  assert.equal(r.ok, true, r.reason);
  near(r.trendChange, -1.2, 0.1, "trend");
  near(r.tdeeTotal, 2205, 40, "harcama");
  assert.equal(r.suggest, true);
});
t("Uyarlama: az tartı / az kayıt / regl / yeni diyet → öneri yok", () => {
  assert.equal(G.adaptiveEstimate(scenario({ weighEvery: 7 })).ok, false);
  assert.equal(G.adaptiveEstimate(scenario({ meals: 1 })).ok, false);
  assert.equal(G.adaptiveEstimate(scenario({ periods: [{ start: "2026-12-29" }] })).ok, false);
  const r = G.adaptiveEstimate(scenario({ dietStart: "2026-12-10" }));
  assert.equal(r.ok, false, "diyet 21 gün önce başladı → ilk 14 gün dışlanınca pencere kısa");
  assert.equal(G.adaptiveEstimate(scenario({ dietStart: "2026-10-15" })).ok, true, "eski diyet");
});
t("Beklenen vs gerçek", () => {
  const s = scenario();
  const r = G.expectedVsActual({ ...s, from: "2026-12-03", to: "2026-12-30" });
  // formül harcamayı 1949 sanıyor (1900 yiyince ~−0,2 kg bekler), tartı −1,1 kg diyor
  near(r.expectedKg, -0.2, 0.1, "beklenen");
  near(r.actualKg, -1.1, 0.15, "gerçek");
});

t("Karbonhidrat ve yağ hedefi", () => {
  assert.deepEqual(G.carbFatTargets(1201, 84), { carb: 126, fat: 40 });
  const r = G.computeTargets({ sex: "kadin", age: 20, heightCm: 155, lifestyle: "oturarak", deficit: 500 }, 71, 100);
  assert.equal(r.fat, Math.round((r.goal * 0.3) / 9), "yağ sporla artan hedefin %30'u");
  near(r.protein * 4 + r.carb * 4 + r.fat * 9, r.goal, 6, "makrolar hedefi doldurur");
});

if (failed) {
  console.error(`\n${failed} test başarısız`);
  process.exit(1);
}
console.log("\nTüm testler geçti");
