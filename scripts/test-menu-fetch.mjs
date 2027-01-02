// Menü toplayıcının "yeniden bakılsın mı" kuralı: node scripts/test-menu-fetch.mjs
import assert from "node:assert/strict";
import { needsFetch } from "./fetch-menus.mjs";

const K = { kyk: { kahvalti: {}, aksam: {} } };
const src = (iso) => ({ ok: true, updated: `${iso}T05:00:00Z` });
const P = (days, iso = "2027-01-02") => ({ days, sources: { uni: src(iso), kyk: src(iso) } });
const full = { "2027-01-02": K, "2027-01-03": K };
assert.equal(needsFetch(P(full), "2027-01-02"), false, "tam ve güncel: istek atılmaz");
assert.equal(needsFetch(P(full, "2027-01-01"), "2027-01-02"), true, "veri dünkü: bakılır");
assert.equal(needsFetch(P({ "2026-12-31": K }, "2026-12-31"), "2026-12-31"), true, "ayın son günü, yarın yok: bakılır");
assert.equal(needsFetch(P({ "2027-01-02": { uni: {} }, "2027-01-03": K }), "2027-01-02"), true, "bugün yalnız üniversite var: bakılır");
assert.equal(needsFetch(P({ ...full, "2027-01-02": { kyk: { kahvalti: {} } } }), "2027-01-02"), true, "akşam eksik: bakılır");
assert.equal(needsFetch({ ...P(full), sources: { uni: { ...src("2027-01-02"), ok: false }, kyk: src("2027-01-02") } }, "2027-01-02"), true, "üniversite hatalı: bakılır");
assert.equal(needsFetch({ days: {}, sources: {} }, "2027-01-02"), true, "hiç veri yok");
console.log("Tüm testler geçti");
