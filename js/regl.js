// Regl sekmesi (geçici, sade sürüm): başladı / bitti işaretleme, geçmiş, ortalama döngü.
// Kayıtlar kilo trendinde kullanılır (regl ve öncesi 2 gün ortalamayı az etkiler, uyarlama beklemeye alınır).
import * as db from "./db.js";
import { $, esc, todayISO, addDays, fmtShort, fmtNum, toast, render } from "./core.js";
import { PERIOD_DEFAULT_DAYS, daysBetween } from "./goal.js";
import { activePeriod } from "./weight.js";

/** Başlangıçlar arası ortalama gün (en az 2 kayıt, 15–60 gün arası makul aralıklar) */
function avgCycle(periods) {
  const gaps = [];
  for (let i = 1; i < periods.length; i++) {
    const g = daysBetween(periods[i - 1].start, periods[i].start);
    if (g >= 15 && g <= 60) gaps.push(g);
  }
  return gaps.length ? Math.round(gaps.slice(-6).reduce((a, b) => a + b, 0) / Math.min(6, gaps.length)) : null;
}

export async function renderRegl() {
  const periods = await db.allPeriods();
  const today = todayISO();
  const active = activePeriod(periods, today);
  const last = periods[periods.length - 1];
  const cycle = avgCycle(periods);

  let now;
  if (active) {
    now = `<div class="small muted">Şu an</div>
      <div class="big">🩸 Regl: ${fmtNum(daysBetween(active.start, today) + 1)}. gün</div>
      <div class="small muted">Başlangıç: ${esc(fmtShort(active.start))}</div>
      <button class="btn primary" data-pend="${active.id}">Bugün bitti</button>`;
  } else {
    const ago = last ? daysBetween(last.start, today) : null;
    const next = last && cycle ? addDays(last.start, cycle) : null;
    now = `<div class="small muted">${last ? `Son regl: ${esc(fmtShort(last.start))} (${ago ? `${fmtNum(ago)} gün önce` : "bugün"})` : "Henüz kayıt yok"}</div>
      ${next ? `<div class="big">Sıradaki: ~${esc(fmtShort(next))}</div><div class="small muted">ortalama döngün ${fmtNum(cycle)} gün</div>` : ""}
      <button class="btn primary" data-pstart="today">Bugün başladı</button>`;
  }

  const list = [...periods].reverse().map((p) => {
    const len = p.end ? daysBetween(p.start, p.end) + 1 : null;
    return `<div class="hist-row"><span>${esc(fmtShort(p.start))} – ${p.end ? `${esc(fmtShort(p.end))} · ${fmtNum(len)} gün` : p === active ? "devam ediyor" : `(${PERIOD_DEFAULT_DAYS} gün varsayıldı)`}</span>
      <button class="linkbtn" data-pdel="${p.id}" style="color:var(--bad)">sil</button></div>`;
  }).join("");

  $("#reglBody").innerHTML = `
    <div class="card regl-now">${now}</div>
    <div class="card">
      <details class="sub-details">
        <summary>Geçmiş tarih gir</summary>
        <form class="form" id="pPastForm">
          <div class="row">
            <label>Başladı<input class="inp" type="date" name="start" max="${today}" required /></label>
            <label>Bitti (isteğe bağlı)<input class="inp" type="date" name="end" max="${today}" /></label>
          </div>
          <button class="btn" type="submit">Kaydet</button>
        </form>
      </details>
    </div>
    ${list ? `<h3 class="section-title">Geçmiş</h3><div class="card" style="padding:6px 14px">${list}</div>` : ""}
    <p class="small muted">Regl öncesi ve sırasında vücut su tutar (~0,5 kg). Bu günler kilo ortalamanı az etkiler ve hedef uyarlaması birkaç gün bekler.
      Bitişi girmezsen ${PERIOD_DEFAULT_DAYS} gün sayılır. Kayıtlar yalnızca bu telefonda durur.</p>`;
}

export function bindRegl() {
  const box = $("#reglBody");
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const periods = await db.allPeriods();
    const today = todayISO();
    if (t.dataset.pstart) {
      if (periods.some((p) => p.start === today)) return toast("Bugün zaten kayıtlı");
      await db.savePeriod({ start: today });
      toast("Regl başlangıcı kaydedildi");
      return render();
    }
    if (t.dataset.pend) {
      const p = periods.find((x) => x.id === t.dataset.pend);
      if (p) await db.savePeriod({ ...p, end: today });
      toast("Regl bitişi kaydedildi");
      return render();
    }
    if (t.dataset.pdel) {
      const p = periods.find((x) => x.id === t.dataset.pdel);
      if (!p || !confirm(`${fmtShort(p.start)} kaydı silinsin mi?`)) return;
      await db.deletePeriod(p.id);
      return render();
    }
  });
  box.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "pPastForm") return;
    ev.preventDefault();
    const f = ev.target;
    const start = f.start.value, end = f.end.value;
    const today = todayISO();
    if (!start || start > today) return toast("Başlangıç tarihini seç");
    if (end && (end < start || end > today)) return toast("Bitiş, başlangıçtan sonra ve bugünden önce olmalı");
    const periods = await db.allPeriods();
    const same = periods.find((p) => p.start === start);
    await db.savePeriod({ ...(same ?? {}), start, ...(end ? { end } : {}) });
    toast(same ? "Kayıt güncellendi" : "Kaydedildi");
    render();
  });
}
