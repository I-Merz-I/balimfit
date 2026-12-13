// js/ozel-gun.js testleri.  Çalıştırma:  node scripts/test-ozel.mjs
import assert from "node:assert/strict";
import * as O from "../js/ozel-gun.js";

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

t("her yıl: doğum günü, yaş", () => {
  const d = { kind: "dogum", date: "2006-05-20", repeat: "yil" };
  assert.deepEqual(O.dayMatch(d, "2026-05-20"), { years: 20, months: 240, yearly: true });
  assert.equal(O.dayMatch(d, "2026-05-21"), null);
  assert.equal(O.dayMatch(d, "2006-05-20"), null); // doğduğu gün kutlanmaz
  assert.equal(O.dayTitle(d, O.dayMatch(d, "2026-05-20")).sub, "20 yaşına girdin");
});
t("her ay: ay dönümü, 12. ayda yıl dönümü", () => {
  const d = { kind: "sevgili", date: "2025-03-10", repeat: "ay" };
  assert.equal(O.dayMatch(d, "2025-03-10"), null);
  assert.deepEqual(O.dayMatch(d, "2025-04-10"), { months: 1, years: 0, yearly: false });
  assert.equal(O.dayTitle(d, O.dayMatch(d, "2025-09-10")).sub, "6. ayımız");
  const y = O.dayMatch(d, "2026-03-10");
  assert.ok(y.yearly && y.years === 1);
  assert.equal(O.dayTitle(d, y).title, "Mutlu yıl dönümü!");
});
t("31'i ve 29 Şubat kısa aylarda ayın son günü", () => {
  const d = { date: "2025-01-31", repeat: "ay" };
  assert.ok(O.dayMatch(d, "2025-04-30"));
  assert.equal(O.dayMatch(d, "2025-04-29"), null);
  assert.ok(O.dayMatch(d, "2025-02-28"));
  const l = { date: "2024-02-29", repeat: "yil" };
  assert.ok(O.dayMatch(l, "2025-02-28"));
  assert.ok(O.dayMatch(l, "2028-02-29"));
  assert.equal(O.dayMatch(l, "2028-02-28"), null);
});
t("bir kez ve boş tarih", () => {
  assert.ok(O.dayMatch({ date: "2027-01-05", repeat: "bir" }, "2027-01-05"));
  assert.equal(O.dayMatch({ date: "2027-01-05", repeat: "bir" }, "2028-01-05"), null);
  assert.equal(O.dayMatch({ date: "", repeat: "yil" }, "2027-01-05"), null);
});
t("Sevgililer Günü varsayılanı ve 'bugün sayılmaz'", () => {
  const days = O.defaultOzel().days;
  assert.equal(O.daysOn(days, "2027-02-14").length, 1);
  assert.ok(O.isFreeDay(days, "2027-02-14"));
  const ay = [{ id: "s", kind: "sevgili", date: "2025-03-10", repeat: "ay", free: true }];
  assert.equal(O.isFreeDay(ay, "2025-04-10"), false); // ay dönümünde sayılır
  assert.equal(O.isFreeDay(ay, "2026-03-10"), true); // yıl dönümünde sayılmaz
});
t("selam saatleri", () => {
  assert.equal(O.greetWord(7).word, "Günaydın");
  assert.equal(O.greetWord(12).word, "Afiyet olsun");
  assert.equal(O.greetWord(20).word, "İyi akşamlar");
  assert.equal(O.greetWord(2).word, "İyi geceler");
  assert.equal(O.greetWord(23).word, "İyi geceler");
});
t("notlar her gün sırayla döner", () => {
  const pool = ["a", "b", "c"];
  const seq = ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"].map((d) => O.noteFor(pool, d));
  assert.equal(new Set(seq.slice(0, 3)).size, 3);
  assert.equal(seq[3], seq[0]);
  assert.equal(O.noteFor([], "2026-12-13"), null);
});
t("hedef tutuldu / zor gün", () => {
  assert.ok(O.goalMet({ kcal: 1500, meals: 3 }, 1600));
  assert.ok(!O.goalMet({ kcal: 900, meals: 3 }, 1600)); // çok az: kutlanmaz
  assert.ok(!O.goalMet({ kcal: 1500, meals: 1 }, 1600)); // tek öğün
  assert.ok(!O.goalMet({ kcal: 1700, meals: 3 }, 1600));
  assert.ok(O.hardDay({ kcal: 1900, meals: 3 }, 1600));
  assert.ok(!O.hardDay(undefined, 1600));
});
t("verilen kilo", () => {
  const w = [{ date: "2026-12-01", kg: 71 }, { date: "2026-12-10", kg: 69.9 }];
  assert.equal(O.kgLost(w), 1);
  assert.equal(O.kgLost(w, 73), 3);
  assert.equal(O.kgLost([{ date: "2026-12-01", kg: 71 }]), 0);
  assert.equal(O.kgLost([{ date: "2026-12-01", kg: 70 }, { date: "2026-12-05", kg: 72 }]), 0);
});
t("normalizeOzel boş satırları atar, eksikleri tamamlar", () => {
  const o = O.normalizeOzel({ hitap: ["balım", " ", "canım"], notes: { gunluk: ["x", ""] } });
  assert.deepEqual(o.hitap, ["balım", "canım"]);
  assert.deepEqual(o.notes.gunluk, ["x"]);
  assert.deepEqual(o.notes.kilo, []);
  assert.equal(o.days.length, 4);
  assert.equal(O.normalizeOzel(null).love, O.DEFAULT_LOVE);
});

console.log(failed ? `\n${failed} test başarısız` : "\nTüm testler geçti");
process.exit(failed ? 1 : 0);
