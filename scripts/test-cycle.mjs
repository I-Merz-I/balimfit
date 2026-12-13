// js/cycle.js testleri.  Çalıştırma:  node scripts/test-cycle.mjs
import assert from "node:assert/strict";
import * as C from "../js/cycle.js";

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

const P = (start, end, id = start) => ({ id, start, ...(end ? { end } : {}) });

t("Tarih yardımcıları", () => {
  assert.equal(C.addD("2026-12-30", 3), "2027-01-02");
  assert.equal(C.diff("2026-11-14", "2026-12-13"), 29);
});

t("Bitişi girilmemiş regl: bugün sürüyor ya da 5 gün sayılır", () => {
  assert.equal(C.effEnd(P("2026-12-12"), "2026-12-13"), "2026-12-13");
  assert.equal(C.effEnd(P("2026-12-01"), "2026-12-13"), "2026-12-05");
  assert.equal(C.ongoing([P("2026-12-12")], "2026-12-13").start, "2026-12-12");
  assert.equal(C.ongoing([P("2026-12-01")], "2026-12-13"), null);
  assert.equal(C.ongoing([P("2026-12-10", "2026-12-13")], "2026-12-13").start, "2026-12-10", "bugün biten hâlâ sürüyor sayılır");
});

t("Gün işaretleme: komşuya ekle, birleştir, yeni, böl, sil", () => {
  const today = "2026-12-13";
  const ps = [P("2026-11-14", "2026-11-18", "a"), P("2026-11-20", "2026-11-21", "b")];
  assert.deepEqual(C.markDay(ps, "2026-11-19", true, today), { save: [{ id: "a", start: "2026-11-14", end: "2026-11-21" }], del: ["b"] });
  assert.deepEqual(C.markDay(ps, "2026-11-22", true, today).save, [{ id: "b", start: "2026-11-20", end: "2026-11-22" }]);
  assert.deepEqual(C.markDay(ps, "2026-11-13", true, today).save, [{ id: "a", start: "2026-11-13", end: "2026-11-18" }]);
  assert.deepEqual(C.markDay(ps, "2026-12-01", true, today).save, [{ start: "2026-12-01", end: "2026-12-01" }]);
  assert.deepEqual(C.markDay(ps, today, true, today).save, [{ start: today }], "bugün işaretlenen yeni regl açık kalır");
  assert.deepEqual(C.markDay(ps, "2026-11-16", false, today).save, [{ id: "a", start: "2026-11-14", end: "2026-11-15" }, { start: "2026-11-17", end: "2026-11-18" }]);
  assert.deepEqual(C.markDay(ps, "2026-11-14", false, today).save, [{ id: "a", start: "2026-11-15", end: "2026-11-18" }]);
  assert.deepEqual(C.markDay(ps, "2026-11-18", false, today).save, [{ id: "a", start: "2026-11-14", end: "2026-11-17" }]);
  assert.deepEqual(C.markDay([P("2026-12-01", "2026-12-01", "x")], "2026-12-01", false, today), { save: [], del: ["x"] });
  assert.deepEqual(C.markDay(ps, "2026-11-16", true, today), { save: [], del: [] });
  // süren (açık) regl: eklenen/çıkarılan günler onu kapatmaz
  const open = [P("2026-11-14", "2026-11-18", "a"), { id: "o", start: today }];
  assert.deepEqual(C.markDay(open, C.addD(today, -1), true, today), { save: [{ id: "o", start: C.addD(today, -1) }], del: [] }, "dün eklendi, açık kaldı");
  const open2 = [{ id: "o", start: C.addD(today, -3) }];
  assert.deepEqual(C.markDay(open2, C.addD(today, -3), false, today).save, [{ id: "o", start: C.addD(today, -2) }], "ilk gün çıkarıldı, açık kaldı");
  assert.deepEqual(C.markDay(open2, C.addD(today, -1), false, today).save, [{ id: "o", start: C.addD(today, -3), end: C.addD(today, -2) }, { start: today }], "ortadan bölündü, ikinci parça açık");
  assert.deepEqual(C.markDay([P(C.addD(today, -4), C.addD(today, -1), "c")], today, true, today).save, [{ id: "c", start: C.addD(today, -4) }], "bitişten sonraki güne (bugün) eklenince regl sürüyor");
});

t("İstatistik: son döngülerin ortalaması; kayıt yoksa varsayılan", () => {
  const ps = [P("2026-08-01", "2026-08-05"), P("2026-08-29", "2026-09-02"), P("2026-09-28", "2026-10-03"), P("2026-10-27", "2026-10-31"), P("2026-11-25", "2026-11-29")];
  const s = C.cycleStats(ps, C.DEFAULTS, "2026-12-13");
  assert.equal(s.cycleLen, 29); // 28, 30, 29, 29
  assert.equal(s.periodLen, 5);
  assert.equal(s.shortest, 28);
  assert.equal(s.longest, 30);
  const s0 = C.cycleStats([P("2026-12-01")], { cycleLen: 32, periodLen: 6 }, "2026-12-13");
  assert.equal(s0.cycleLen, 32);
  assert.equal(s0.fromHistory, false);
  // eksik kayıt (90 gün) ortalamaya girmez
  assert.equal(C.cycleStats([P("2026-01-01", "2026-01-05"), P("2026-04-01", "2026-04-05"), P("2026-04-29", "2026-05-03")], C.DEFAULTS, "2026-06-01").cycleLen, 28);
});

t("Durum: dönemler, sonraki regl, yumurtlama, gecikme", () => {
  const ps = [P("2026-10-30", "2026-11-03"), P("2026-11-27", "2026-12-01")]; // 28 gün
  const at = (d) => C.cycleState(ps, C.DEFAULTS, d);
  assert.equal(at("2026-11-29").phase, "regl");
  assert.equal(at("2026-11-29").periodDay, 3);
  const s = at("2026-12-05");
  assert.equal(s.next, "2026-12-25");
  assert.equal(s.ovulation, "2026-12-11");
  assert.deepEqual(s.fertile, ["2026-12-06", "2026-12-11"]);
  assert.equal(s.phase, "folikuler");
  assert.equal(s.cycleDay, 9);
  assert.equal(at("2026-12-08").phase, "dogurgan");
  assert.equal(at("2026-12-15").phase, "luteal");
  assert.equal(at("2026-12-21").phase, "regl-oncesi");
  const late = at("2026-12-28");
  assert.equal(late.phase, "gecikme");
  assert.equal(late.late, 3);
  assert.equal(late.predicted[0].start, "2027-01-22", "gecikmede bir sonraki tahmin");
  assert.equal(at("2026-12-05").predicted.length, 4);
});

t("Takvim işaretleri", () => {
  const ps = [P("2026-10-30", "2026-11-03"), P("2026-11-27", "2026-12-01")];
  const m = C.calendarMarks(ps, { "2026-12-03": { flow: "lekelenme" }, "2026-12-04": { symptoms: ["kramp"] } }, C.DEFAULTS, "2026-12-05");
  assert.ok(m["2026-11-28"].period);
  assert.ok(m["2026-12-03"].spot);
  assert.ok(m["2026-12-04"].log);
  assert.ok(m["2026-12-11"].ovulation && m["2026-12-11"].fertile);
  assert.ok(m["2026-12-25"].predicted && m["2026-12-29"].predicted && !m["2026-12-30"]?.predicted);
  const off = C.calendarMarks(ps, {}, { ...C.DEFAULTS, showFertile: false }, "2026-12-05");
  assert.ok(!off["2026-12-11"]);
});

t("Sapmalar (Apple / FIGO ölçütleri)", () => {
  const today = "2026-12-13";
  const regular = [P("2026-06-01", "2026-06-05"), P("2026-06-29", "2026-07-03"), P("2026-07-28", "2026-08-01"), P("2026-08-25", "2026-08-29"), P("2026-09-23", "2026-09-27"), P("2026-10-21", "2026-10-25"), P("2026-11-19", "2026-11-23")];
  assert.deepEqual(C.deviations(regular, {}, today, 20), []);
  const irregular = [P("2026-06-01", "2026-06-05"), P("2026-06-23", "2026-06-27"), P("2026-08-05", "2026-08-09"), P("2026-09-01", "2026-09-05"), P("2026-10-20", "2026-10-24"), P("2026-11-15", "2026-11-19")];
  assert.ok(C.deviations(irregular, {}, today, 20).some((d) => d.key === "duzensiz"));
  const prolonged = [P("2026-09-01", "2026-09-11"), P("2026-10-01", "2026-10-11"), P("2026-10-30", "2026-11-03")];
  assert.ok(C.deviations(prolonged, {}, today, 20).some((d) => d.key === "uzun-regl"));
  const spots = { "2026-09-15": { flow: "lekelenme" }, "2026-10-15": { flow: "lekelenme" } };
  assert.ok(C.deviations(prolonged, spots, today, 20).some((d) => d.key === "lekelenme"));
  const sparse = [P("2026-03-01", "2026-03-05"), P("2026-08-01", "2026-08-05"), P("2026-11-01", "2026-11-05")];
  assert.ok(C.deviations(sparse, {}, today, 20).some((d) => d.key === "seyrek"));
});

t("Belirti özeti", () => {
  const ps = [P("2026-10-30", "2026-11-03"), P("2026-11-27", "2026-12-01")];
  const days = {
    "2026-11-27": { symptoms: ["kramp"] }, "2026-11-28": { symptoms: ["kramp", "yorgunluk"] }, "2026-10-30": { symptoms: ["kramp"] },
    "2026-11-24": { symptoms: ["siskinlik"] }, "2026-11-25": { symptoms: ["siskinlik", "tatli"] },
  };
  const r = C.symptomInsights(ps, days, "2026-12-05");
  assert.equal(r[0].key, "kramp");
  assert.equal(r[0].n, 3);
  assert.equal(r[0].when, "çoğunlukla regl sırasında");
  assert.equal(r.find((x) => x.key === "siskinlik").when, "çoğunlukla regl öncesi");
});

t("Halka günleri (dayPhases)", () => {
  // son regl 22–26 Kasım, 29 günlük döngü, bugün 13 Aralık = 22. gün
  const ps = [P("2026-09-24", "2026-09-28"), P("2026-10-23", "2026-10-28"), P("2026-11-22", "2026-11-26")];
  const st = C.cycleState(ps, C.DEFAULTS, "2026-12-13");
  assert.equal(st.cycleDay, 22);
  const d = C.dayPhases(st, C.DEFAULTS);
  assert.equal(d.length, st.stats.cycleLen);
  assert.equal(d[0].phase, "regl");
  assert.equal(d[4].phase, "regl");
  assert.equal(d[5].phase, "folikuler");
  const ov = d.find((x) => x.ov);
  assert.equal(ov.date, st.ovulation);
  assert.equal(ov.phase, "dogurgan");
  assert.equal(d.filter((x) => x.phase === "dogurgan").length, C.FERTILE_DAYS);
  assert.equal(d.filter((x) => x.phase === "regl-oncesi").length, C.PMS_DAYS);
  assert.equal(d[d.length - 1].phase, "regl-oncesi");
  assert.equal(d[21].phase, st.phase, "bugünün evresi cycleState ile aynı");
  // doğurgan gizliyse
  const h = C.dayPhases(st, { ...C.DEFAULTS, showFertile: false });
  assert.equal(h.filter((x) => x.phase === "dogurgan").length, 0);
  assert.ok(!h.some((x) => x.ov));
  // gecikme: halka bugüne kadar uzar
  const late = C.cycleState(ps, C.DEFAULTS, "2027-01-02");
  assert.ok(late.late > 0);
  const l = C.dayPhases(late, C.DEFAULTS);
  assert.equal(l.length, late.cycleDay);
  assert.equal(l[l.length - 1].phase, "gecikme");
  // süren regl
  const on = C.cycleState([...ps, P("2026-12-20")], C.DEFAULTS, "2026-12-21");
  const o = C.dayPhases(on, C.DEFAULTS);
  assert.equal(o[1].phase, "regl");
  assert.equal(C.dayPhases({ none: true }).length, 0);
});

console.log(failed ? `\n${failed} test başarısız` : "\nTüm testler geçti");
process.exit(failed ? 1 : 0);
