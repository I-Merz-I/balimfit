// Spor haftası, gün tahmini ve hafta listesi testleri: node scripts/test-sport.mjs
import { weekStart, weekDays, weekLabel, rangeLabel, weekTotals, weeklyBars, shortDate,
  guessWeekdays, plannedDays, weekPlan, weekRows, weekdayIndex } from "../js/sport-week.js";

let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? "✓" : "✗ HATA:", m); };

// hafta Pazartesi başlar
ok(weekStart("2026-12-13") === "2026-12-07", `Pazar → Pazartesi 7 Ara: ${weekStart("2026-12-13")}`);
ok(weekStart("2026-12-07") === "2026-12-07", "Pazartesi kendisi");
ok(weekStart("2026-12-10") === "2026-12-07", "Perşembe → 7 Ara");
ok(weekStart("2027-01-01") === "2026-12-28", `yıl geçişi: ${weekStart("2027-01-01")}`);
ok(weekDays("2026-12-07").join() === "2026-12-07,2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13", "7 gün");
ok(weekDays("2026-03-23")[6] === "2026-03-29", "yaz saati haftası kaymaz");

// etiketler
ok(weekLabel(0) === "Bu hafta" && weekLabel(-1) === "Geçen hafta" && weekLabel(-3) === "3 hafta önce", "hafta adları");
ok(rangeLabel("2026-12-07") === "7–13 Aralık", `aralık: ${rangeLabel("2026-12-07")}`);
ok(rangeLabel("2026-11-30") === "30 Kas – 6 Ara", `ay geçişi: ${rangeLabel("2026-11-30")}`);
ok(rangeLabel("2026-12-28") === "28 Ara – 3 Oca", `yıl geçişi: ${rangeLabel("2026-12-28")}`);
ok(shortDate("2026-11-30") === "30 Kas", "kısa tarih");

const W = [
  { date: "2026-12-07", dayId: "a", kcal: 233, finishedAt: 1 },
  { date: "2026-12-09", dayId: "b", kcal: 193, finishedAt: 2 },
  { date: "2026-12-11", dayId: "c", kcal: 364, finishedAt: 3 },
  { date: "2026-12-12", name: "Koşu bandı", kcal: 150, finishedAt: 4 }, // programsız
];

// haftalık toplamlar
const t = weekTotals(W, weekDays("2026-12-07"));
ok(t.kcal === 940 && t.days === 4 && t.byDay["2026-12-12"] === 150, `hafta toplamı: ${JSON.stringify(t)}`);
const two = weekTotals([{ date: "2026-12-07", kcal: 100 }, { date: "2026-12-07", kcal: 50 }], weekDays("2026-12-07"));
ok(two.days === 1 && two.byDay["2026-12-07"] === 150, "aynı gün iki kayıt tek gün");
const bars = weeklyBars([...W, { date: "2026-11-30", kcal: 426 }], "2026-12-07", 6);
ok(bars.length === 6 && bars[5].offset === 0 && bars[5].kcal === 940 && bars[4].kcal === 426 && bars[0].start === "2026-11-02",
  `son 6 hafta: ${bars.map((b) => `${b.start}:${b.kcal}`).join(" ")}`);

// gün tahmini (adından)
const g = (n) => JSON.stringify(guessWeekdays(n));
ok(g("Pazartesi") === "[0]" && g("Salı") === "[1]" && g("perş") === "[3]" && g("cuma") === "[4]", "Kullanıcının adları: Pazartesi, Salı, perş, cuma");
ok(g("PAZARTESİ: bacak + koşu bandı") === "[0]", `büyük harf + iki nokta: ${g("PAZARTESİ: bacak + koşu bandı")}`);
ok(g("Cumartesi") === "[5]" && g("Pazar") === "[6]", "cumartesi ≠ cuma, pazar ≠ pazartesi");
ok(g("carsamba ust vucut") === "[2]" && g("persembe") === "[3]" && g("sali") === "[1]", "Türkçe karaktersiz yazım");
ok(g("Salı ve Cuma: kardiyo") === "[1,4]" && g("pzt-çrş") === "[0,2]", `birden çok gün: ${g("Salı ve Cuma: kardiyo")} ${g("pzt-çrş")}`);
ok(g("Bacak + koşu bandı") === "[]" && g("Üst vücut") === "[]" && g("Salata") === "[]", "gün adı yoksa serbest");
ok(JSON.stringify(plannedDays({ name: "Cuma", wd: [] })) === "[]" && JSON.stringify(plannedDays({ name: "x", wd: [2] })) === "[2]", "kayıtlı wd tahminden önce gelir");
ok(weekdayIndex("2026-12-07") === 0 && weekdayIndex("2026-12-13") === 6, "Pazartesi 0, Pazar 6");

// haftalık plan
const U = [{ id: "pt", name: "Pazartesi" }, { id: "sa", name: "Salı" }, { id: "pe", name: "perş" }, { id: "cu", name: "cuma" }];
const days = weekDays("2026-12-07");
// kullanıcının durumu: üçü de Pazartesi'ye yazılmış
const wrong = [{ date: "2026-12-07", dayId: "pt", kcal: 276 }, { date: "2026-12-07", dayId: "sa", kcal: 350 }, { date: "2026-12-07", dayId: "pe", kcal: 276 }];
const wp = weekPlan(U, wrong, days);
ok(wp.map((o) => `${o.date.slice(8)}:${o.day.id}:${o.wo ? o.wo.date.slice(8) : "-"}`).join(" ") === "07:pt:07 08:sa:07 10:pe:07 11:cu:-",
  `plan + farklı günde yapılanlar: ${wp.map((o) => `${o.date.slice(8)}:${o.day.id}:${o.wo ? o.wo.date.slice(8) : "-"}`).join(" ")}`);
const twice = weekPlan([{ id: "k", name: "Kardiyo", wd: [1, 3] }], [{ date: "2026-12-10", dayId: "k", kcal: 1 }], days);
ok(twice.length === 2 && !twice[0].wo && twice[1].wo, "iki kez planlı gün: yalnız Perşembe yapıldı");
const twoEarly = weekPlan([{ id: "k", name: "Kardiyo", wd: [1, 3] }], [{ date: "2026-12-07", dayId: "k", kcal: 1 }], days);
ok(twoEarly[0].wo && !twoEarly[1].wo, "erken yapılan ilk plana sayılır");
ok(weekPlan(U, [{ date: "2026-11-30", dayId: "pt", kcal: 1 }], days)[0].wo === null, "geçen haftanın kaydı bu haftaya sayılmaz");

// hafta listesi (7 satır)
const row = (r) => `${r.date.slice(8)}[${r.done.map((w) => w.dayId ?? "k").join(",")}|${r.plan.map((p) => p.day.id + (p.wo ? ">" + p.wo.date.slice(8) : "")).join(",")}]`;
const wr = weekRows(U, wrong, days);
ok(wr.rows.length === 7 && wr.rows.map(row).join(" ") === "07[pt,sa,pe|] 08[|sa>07] 09[|] 10[|pe>07] 11[|cu] 12[|] 13[|]",
  `kullanıcının durumu: ${wr.rows.map(row).join(" ")}`);
ok(wr.plan.length === 4 && wr.plan.filter((o) => o.wo).length === 3, "sayaç 3/4");
// düzelt: Salı kaydını Salı'ya, perş kaydını Perşembe'ye taşıyınca
const fixed = weekRows(U, [wrong[0], { ...wrong[1], date: "2026-12-08" }, { ...wrong[2], date: "2026-12-10" }], days);
ok(fixed.rows.map(row).join(" ") === "07[pt|] 08[sa|] 09[|] 10[pe|] 11[|cu] 12[|] 13[|]", `taşınınca: ${fixed.rows.map(row).join(" ")}`);
const withCardio = weekRows(U, [{ date: "2026-12-09", name: "Koşu bandı", kcal: 150 }], days);
ok(withCardio.rows[2].done.length === 1 && !withCardio.rows[2].plan.length && withCardio.plan.every((o) => !o.wo),
  "programsız kardiyo kendi gününde, plana sayılmaz");
const past = weekRows(U, [{ date: "2026-11-30", dayId: "pt", kcal: 1 }], days);
ok(past.rows.every((r) => !r.done.length) && past.plan.every((o) => !o.wo), "geçen haftanın kaydı listede yok");
ok(weekRows([{ id: "x", name: "Bacak" }], [], days).plan.length === 0, "günü seçilmemiş antrenman listede yok");
ok(weekRows([], [], days).rows.every((r) => !r.done.length && !r.plan.length), "boş program: 7 boş satır");

console.log(fails ? `\n${fails} test BAŞARISIZ` : "\nHepsi geçti");
process.exit(fails ? 1 : 0);
