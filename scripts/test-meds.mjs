// js/meds.js ve scripts/med-due.mjs testleri.  Çalıştırma:  node scripts/test-meds.mjs
import assert from "node:assert/strict";
import * as M from "../js/meds.js";
import { dueTimes } from "./med-due.mjs";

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

const demir = { id: "a", name: "Demir hapı", times: ["21:00", "09:00"], days: null, start: "2026-12-01", notify: true };
const dvit = { id: "b", name: "D vitamini", times: ["21:00"], days: null, start: "2026-12-01", notify: true };
const anti = { id: "c", name: "Antibiyotik", times: ["23:00"], days: null, start: "2026-12-10", end: "2026-12-16", notify: true };
const haftalik = { id: "d", name: "B12", times: ["10:00"], days: [0, 3], start: "2026-12-01", notify: false }; // Pt, Pe

t("Haftanın günü (pazartesi 0)", () => {
  assert.equal(M.weekdayIdx("2026-12-14"), 0); // Pazartesi
  assert.equal(M.weekdayIdx("2026-12-13"), 6); // Pazar
});

t("Günün dozları saate göre gruplanır", () => {
  const d = M.dosesFor([demir, dvit, anti, haftalik], "2026-12-13");
  assert.deepEqual(d.map((s) => s.time), ["09:00", "21:00", "23:00"]);
  assert.deepEqual(d[1].meds.map((m) => m.id), ["a", "b"]);
  assert.equal(M.dosesFor([haftalik], "2026-12-14").length, 1, "Pazartesi var");
  assert.equal(M.dosesFor([haftalik], "2026-12-15").length, 0, "Salı yok");
  assert.equal(M.dosesFor([anti], "2026-12-17").length, 0, "bitişten sonra yok");
  assert.equal(M.dosesFor([anti], "2026-12-09").length, 0, "başlangıçtan önce yok");
  assert.equal(M.dosesFor([anti], "2026-12-16").length, 1, "bitiş günü dahil");
});

t("Satır durumu", () => {
  const [, akşam] = M.dosesFor([demir, dvit], "2026-12-13");
  const today = "2026-12-13";
  assert.equal(M.slotState(akşam, [], today, today, M.toMin("20:00")), "later");
  assert.equal(M.slotState(akşam, [], today, today, M.toMin("20:30")), "due", "30 dk önceden");
  assert.equal(M.slotState(akşam, [], today, today, M.toMin("23:59")), "due");
  const sabah = M.dosesFor([demir], today)[0];
  assert.equal(M.slotState(sabah, [], today, today, M.toMin("12:00")), "missed", "3 saat geçti");
  assert.equal(M.slotState(akşam, [], "2026-12-12", today, 0), "missed", "dün");
  assert.equal(M.slotState(akşam, [], "2026-12-14", today, 0), "later", "yarın");
  const half = [{ key: "x", date: today, medId: "a", time: "21:00", takenAt: 5 }];
  assert.equal(M.slotState(akşam, half, today, today, M.toMin("21:10")), "due", "biri içildi, diğeri değil");
  const full = [...half, { key: "y", date: today, medId: "b", time: "21:00", takenAt: 9 }];
  assert.equal(M.slotState(akşam, full, today, today, M.toMin("21:10")), "done");
  assert.equal(M.slotLog(akşam, full).takenAt, 9);
  const other = [{ key: "z", date: today, medId: "a", time: "09:00", takenAt: 1 }];
  assert.equal(M.slotLog(akşam, other).taken.size, 0, "başka saatin işareti sayılmaz");
});

t("Bildirim saatleri, isimler, özet", () => {
  assert.deepEqual(M.notifyTimes([demir, dvit, anti, haftalik], "2026-12-13"), ["09:00", "21:00", "23:00"]);
  assert.deepEqual(M.notifyTimes([anti], "2026-12-20"), [], "süresi biten");
  assert.equal(M.joinNames(["A"]), "A");
  assert.equal(M.joinNames(["A", "B"]), "A ve B");
  assert.equal(M.joinNames(["A", "B", "C"]), "A, B ve C");
  assert.equal(M.medSummary(demir), "günde 2 kez · 09:00, 21:00 · her gün");
  assert.equal(M.medSummary(haftalik), "günde 1 kez · 10:00 · Pt, Pe");
  assert.ok(M.validTime("09:05") && !M.validTime("24:00") && !M.validTime("9:5"));
});

t("Gönderim penceresi (med-due)", () => {
  // 13 Aralık 2026 21:00 Türkiye = 18:00 UTC
  const at = (hhmm, day = 13) => Date.UTC(2026, 11, day, Number(hhmm.slice(0, 2)) - 3, Number(hhmm.slice(3)));
  const T = ["09:00", "21:00"];
  assert.deepEqual(dueTimes(T, 0, at("21:00")), ["21:00"], "tam saatinde");
  assert.deepEqual(dueTimes(T, 0, at("20:59")), [], "erken");
  assert.deepEqual(dueTimes(T, at("20:50"), at("21:25")), ["21:00"], "25 dk gecikme");
  assert.deepEqual(dueTimes(T, at("21:02"), at("21:10")), [], "ikinci kez gönderilmez");
  assert.deepEqual(dueTimes(T, 0, at("22:05")), [], "60 dk'dan eski gönderilmez");
  assert.deepEqual(dueTimes(["23:50"], at("23:40"), at("00:05", 14)), ["23:50"], "gece yarısı geçişi");
  assert.deepEqual(dueTimes(["00:00"], at("23:55"), at("00:00", 14)), ["00:00"]);
  assert.deepEqual(dueTimes(["9:00", "21:00"], 0, at("09:10")), ["09:00"], "tek haneli saat");
});

console.log(failed ? `\n${failed} test başarısız` : "\nHepsi geçti");
process.exit(failed ? 1 : 0);
