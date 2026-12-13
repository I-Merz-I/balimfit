// Regl sekmesi: döngü durumu (halka), dönem bilgisi, takvim (regl / tahmin / doğurgan günler), günlük kayıt
// (akıntı, belirti, ruh hali, not), istatistik, belirti özeti, sapma uyarıları, ayarlar. Hesaplar js/cycle.js'de.
import * as db from "./db.js";
import { $, esc, state, todayISO, addDays, fmtShort, fmtLong, toast, render, openModal, closeModal } from "./core.js";
import {
  DEFAULTS, FLOW, BLEEDING, SYMPTOMS, MOODS, PHASES, cycleState, cycleStats, cycleList, calendarMarks, periodDays,
  markDay, deviations, symptomInsights, diff,
} from "./cycle.js";

let calMonth = null; // "YYYY-MM"

const monthOf = (iso) => iso.slice(0, 7);
const monthName = (ym) => new Date(`${ym}-15T12:00:00`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
const shiftMonth = (ym, n) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const relDays = (n) => (n === 0 ? "bugün" : n === 1 ? "yarın" : n > 0 ? `${n} gün sonra` : `${-n} gün önce`);

export async function loadCycle() {
  const [periods, days, s] = await Promise.all([db.allPeriods(), db.allCycleDays(), db.getSetting("cycleSettings", null)]);
  return { periods, days, settings: { ...DEFAULTS, ...(s ?? {}) } };
}

/** Kayıt değişikliklerini (markDay sonucu) veritabanına yaz */
async function applyOps(ops) {
  for (const id of ops.del) await db.deletePeriod(id);
  for (const p of ops.save) await db.savePeriod(p);
}

// ---------- görünüm ----------

export async function renderRegl() {
  const box = $("#reglBody");
  const today = todayISO();
  const { periods, days, settings } = await loadCycle();
  calMonth ??= monthOf(today);
  if (!periods.length) {
    box.innerHTML = onboardingHtml(today, settings) + calendarHtml(periods, days, settings, today) + footHtml(settings, periods);
    return;
  }
  const st = cycleState(periods, settings, today);
  const age = Number(state.profile?.age) || 25;
  box.innerHTML = statusHtml(st, settings, today) + phaseHtml(st) + calendarHtml(periods, days, settings, today)
    + statsHtml(periods, settings, today) + insightsHtml(periods, days, today, age) + footHtml(settings, periods);
}

function onboardingHtml(today, settings) {
  return `<form class="card form" id="cycStart">
    <h3 class="card-title">Regl takibine başla</h3>
    <p class="small muted" style="margin:0">Birkaç bilgiyle sonraki reglini tahmin edelim. Kayıt arttıkça tahmin senin döngüne göre düzelir.</p>
    <label>Son reglin ne zaman başladı?<input class="inp" type="date" name="start" max="${today}" value="${today}" required /></label>
    <div class="row">
      <label>Kaç gün sürüyor?<input class="inp" name="periodLen" inputmode="numeric" value="${settings.periodLen}" /></label>
      <label>Döngün kaç gün?<input class="inp" name="cycleLen" inputmode="numeric" value="${settings.cycleLen}" /></label>
    </div>
    <p class="small muted" style="margin:0">Döngü: bir reglin ilk gününden sonrakinin ilk gününe kadar. Bilmiyorsan 28 bırak.</p>
    <button class="btn primary" type="submit">Başla</button>
  </form>`;
}

/** Halka: döngü günleri; pembe regl, yeşil doğurgan dönem, nokta bugün */
function ringSvg(st, settings) {
  const N = Math.max(st.stats.cycleLen, st.cycleDay);
  const C = 2 * Math.PI * 52;
  const arc = (from, to, cls) => {
    const a = Math.max(0, from) / N, b = Math.min(N, to) / N;
    return b > a ? `<circle class="${cls}" cx="60" cy="60" r="52" stroke-dasharray="${((b - a) * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-a * C).toFixed(1)}" />` : "";
  };
  const pLen = st.ongoing ? Math.max(st.periodDay, st.stats.periodLen) : (st.last.end ? diff(st.last.start, st.last.end) + 1 : st.stats.periodLen);
  const fs = diff(st.last.start, st.fertile[0]), fe = diff(st.last.start, st.ovulation) + 1;
  const ang = ((Math.min(st.cycleDay, N) - 0.5) / N) * 2 * Math.PI;
  const x = 60 + 52 * Math.sin(ang), y = 60 - 52 * Math.cos(ang);
  return `<svg class="cyc-ring" viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)">
      <circle class="bg" cx="60" cy="60" r="52" />
      ${arc(0, pLen, "per")}
      ${settings.showFertile !== false && fs > pLen ? arc(fs, fe, "fer") : ""}
    </g><circle class="now" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" /></svg>`;
}

function statusHtml(st, settings, today) {
  let big, small;
  const lines = [];
  if (st.ongoing) {
    big = `${st.periodDay}. gün`;
    small = "regl";
    const end = st.ongoing.end ?? addDays(st.ongoing.start, st.stats.periodLen - 1);
    lines.push(st.ongoing.end === today ? "Bugün bitti olarak işaretli" : `Tahmini bitiş: <b>${esc(fmtShort(end))}</b>`);
  } else if (st.late) {
    big = `${st.late} gün`;
    small = "gecikti";
    lines.push(`Beklenen: ${esc(fmtShort(st.next))} · döngünün ${st.cycleDay}. günü`);
  } else {
    big = `${st.cycleDay}. gün`;
    small = "döngü";
    lines.push(`Sonraki regl: <b>${esc(fmtShort(st.next))}</b> (${relDays(st.daysToNext)})`);
    if (settings.showFertile !== false && st.ovulation >= today) lines.push(`Tahmini yumurtlama: ${esc(fmtShort(st.ovulation))}`);
  }
  if (!st.stats.fromHistory) lines.push(`<span class="muted">Tahmin ${st.stats.cycleLen} günlük döngüye göre; 2. reglden sonra senin ortalamana geçer.</span>`);
  const ph = PHASES[st.phase];
  return `<div class="card cyc-status">
    <div class="cyc-top">
      <div class="cyc-ring-wrap">${ringSvg(st, settings)}<div class="cyc-center"><strong>${esc(big)}</strong><span>${esc(small)}</span></div></div>
      <div class="cyc-side"><div class="cyc-phase">${ph.ico} ${esc(ph.name)}</div>${lines.map((l) => `<div class="small">${l}</div>`).join("")}</div>
    </div>
    <div class="row" style="margin-top:12px">
      ${st.ongoing && st.ongoing.end !== today ? `<button class="btn primary" data-cyc="end">Regl bitti</button>` : !st.ongoing ? `<button class="btn primary" data-cyc="start">Regl başladı</button>` : ""}
      <button class="btn" data-cday="${today}">Bugünü kaydet</button>
    </div>
  </div>`;
}

function phaseHtml(st) {
  const ph = PHASES[st.phase];
  return `<div class="card">
    <h3 class="card-title">${ph.ico} ${esc(ph.name)}</h3>
    <p class="small" style="margin:0 0 6px">${esc(ph.text)}</p>
    <p class="small muted" style="margin:0"><b>Beslenme ve spor:</b> ${esc(ph.tip)}</p>
  </div>`;
}

function calendarHtml(periods, days, settings, today) {
  const marks = calendarMarks(periods, days, settings, today);
  const first = `${calMonth}-01`;
  const lead = (new Date(`${first}T12:00:00`).getDay() + 6) % 7; // pazartesi 0
  const dim = new Date(Number(calMonth.slice(0, 4)), Number(calMonth.slice(5, 7)), 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span></span>`);
  for (let n = 1; n <= dim; n++) {
    const d = `${calMonth}-${String(n).padStart(2, "0")}`;
    const m = marks[d] ?? {};
    const cls = [m.period && "per", m.predicted && "pred", m.fertile && "fer", m.ovulation && "ov", d === today && "today", d > today && "future"].filter(Boolean).join(" ");
    cells.push(`<button class="${cls}" data-cday="${d}" aria-label="${esc(fmtLong(d))}">${n}${m.log || m.spot ? `<i class="${m.spot ? "spot" : ""}"></i>` : ""}</button>`);
  }
  const show = settings.showFertile !== false;
  return `<div class="card cal-card">
    <div class="cal-head"><button class="icon-btn" data-cal="-1" aria-label="Önceki ay">‹</button><b>${esc(monthName(calMonth))}</b><button class="icon-btn" data-cal="1" aria-label="Sonraki ay">›</button></div>
    <div class="cal-grid cal-wd">${["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map((w) => `<span>${w}</span>`).join("")}</div>
    <div class="cal-grid">${cells.join("")}</div>
    <div class="cal-legend"><span><i class="lg per"></i>Regl</span><span><i class="lg pred"></i>Tahmini regl</span>${show ? `<span><i class="lg fer"></i>Doğurgan</span><span><i class="lg ov"></i>Yumurtlama</span>` : ""}<span><i class="lg dot"></i>Kayıt</span></div>
    <p class="small muted" style="margin:8px 0 0">Bir güne dokun: regl, akıntı, belirti, ruh hali. Regl dün başladıysa o güne dokunup işaretle.</p>
  </div>`;
}

function statsHtml(periods, settings, today) {
  const s = cycleStats(periods, settings, today);
  const cyc = cycleList(periods).slice(-6);
  if (!cyc.length) {
    return `<div class="card"><h3 class="card-title">Döngülerin</h3><p class="small muted" style="margin:0">İkinci regl kaydından sonra ortalama döngü ve regl süren burada görünür.</p></div>`;
  }
  const max = Math.max(45, ...cyc.map((c) => c.len));
  const bars = [...cyc].reverse().map((c) => `<div class="cyc-bar"><span class="lbl">${esc(fmtShort(c.start))}</span>
    <span class="track"><span class="len" style="width:${(c.len / max) * 100}%"><span class="pl" style="width:${((c.periodLen ?? s.periodLen) / c.len) * 100}%"></span></span></span>
    <span class="n">${c.len} g</span></div>`).join("");
  return `<div class="card">
    <h3 class="card-title">Döngülerin</h3>
    <div class="kv">
      <span>Ortalama döngü</span><span>${s.cycleLen} gün${s.cycles ? ` (${s.cycles} döngü)` : ""}</span>
      <span>Ortalama regl</span><span>${s.periodLen} gün</span>
      ${s.shortest != null ? `<span>En kısa – en uzun</span><span>${s.shortest} – ${s.longest} gün</span>` : ""}
    </div>
    <div style="margin-top:8px">${bars}</div>
    <p class="small muted" style="margin:8px 0 0">Normal sınırlar (FIGO): döngü 24–38 gün, regl en fazla 8 gün; en kısa ile en uzun döngü arasındaki fark 18–25 yaşta 9 güne kadar normal.</p>
  </div>`;
}

function insightsHtml(periods, days, today, age) {
  const dev = deviations(periods, days, today, age);
  const sym = symptomInsights(periods, days, today);
  let html = "";
  if (dev.length) {
    html += dev.map((d) => `<div class="note ${d.level === "warn" ? "warn-note" : "info-note"}"><span class="ico">${d.level === "warn" ? "⚠️" : "ℹ️"}</span><div class="note-body"><b>${esc(d.title)}:</b> ${esc(d.text)}
      ${d.level === "warn" ? `<br><span class="small">Bu bir teşhis değil. Birkaç döngü böyle sürerse kadın doğum uzmanına danışmak iyi olur.</span>` : ""}</div></div>`).join("");
  }
  if (sym.length) {
    html += `<div class="card"><h3 class="card-title">Sık kaydettiğin belirtiler</h3>
      ${sym.map((x) => `<div class="hist-row"><span>${esc(x.label)}${x.when ? ` <span class="small muted">· ${esc(x.when)}</span>` : ""}</span><span>${x.n} gün</span></div>`).join("")}
      <p class="small muted" style="margin:6px 0 0">Son 3 döngüye göre.</p></div>`;
  }
  return html;
}

function footHtml(settings, periods) {
  const list = [...periods].reverse().slice(0, 12).map((p) => `<div class="hist-row"><span>${esc(fmtShort(p.start))} – ${p.end ? esc(fmtShort(p.end)) : "…"}</span>
    <button class="linkbtn" data-pdel="${p.id}" style="color:var(--bad)">sil</button></div>`).join("");
  return `<div class="card">
    <details class="sub-details">
      <summary>Geçmiş regl ekle</summary>
      <form class="form" id="pPastForm">
        <div class="row">
          <label>Başladı<input class="inp" type="date" name="start" max="${todayISO()}" required /></label>
          <label>Bitti<input class="inp" type="date" name="end" max="${todayISO()}" required /></label>
        </div>
        <button class="btn" type="submit">Ekle</button>
      </form>
    </details>
    ${list ? `<details class="sub-details" style="margin-top:8px"><summary>Tüm regl kayıtları</summary>${list}</details>` : ""}
    <details class="sub-details" style="margin-top:8px">
      <summary>Regl ayarları</summary>
      <form class="form" id="cycSettings">
        <div class="row">
          <label>Tipik döngü (gün)<input class="inp" name="cycleLen" inputmode="numeric" value="${settings.cycleLen}" /></label>
          <label>Tipik regl (gün)<input class="inp" name="periodLen" inputmode="numeric" value="${settings.periodLen}" /></label>
        </div>
        <p class="small muted" style="margin:0">Yalnızca kayıt azken kullanılır; 2. reglden sonra kendi ortalaman geçer.</p>
        <label style="flex-direction:row;align-items:center;gap:8px;color:var(--ink)"><input type="checkbox" name="showFertile" ${settings.showFertile !== false ? "checked" : ""} style="width:20px;height:20px" /> Doğurgan dönem ve yumurtlama tahminini göster</label>
        <button class="btn" type="submit">Kaydet</button>
      </form>
    </details>
  </div>
  <p class="small muted">Tahminler son 6 döngünün ortalamasına ve klasik takvim yöntemine dayanır (yumurtlama ≈ sonraki regl − 14 gün). Yumurtlama günü döngüden döngüye değiştiği için <b>doğum kontrolü için kullanılamaz</b>. Kayıtlar yalnızca bu telefonda durur.</p>`;
}

// ---------- günlük kayıt penceresi ----------

async function openDay(date) {
  const today = todayISO();
  if (date > today) return toast("İleri tarihe kayıt girilmez");
  const { periods, days, settings } = await loadCycle();
  const st = cycleStats(periods, settings, today);
  const isPeriod = periodDays(periods, today, st.periodLen).has(date);
  const rec = days[date] ?? {};
  const sel = { flow: rec.flow ?? (isPeriod ? null : "yok"), symptoms: new Set(rec.symptoms ?? []), moods: new Set(rec.moods ?? []) };
  let flowTouched = false;
  const chips = (obj, attr, on) => Object.entries(obj).map(([k, l]) => `<button type="button" class="chip ${on(k) ? "on" : ""}" ${attr}="${k}">${esc(l)}</button>`).join("");
  const paint = (root) => {
    root.querySelector("#dFlow").innerHTML = chips({ yok: "Yok", ...FLOW }, "data-flow", (k) => sel.flow === k);
    root.querySelector("#dSym").innerHTML = chips(SYMPTOMS, "data-sym", (k) => sel.symptoms.has(k));
    root.querySelector("#dMood").innerHTML = chips(MOODS, "data-mood", (k) => sel.moods.has(k));
    root.querySelector("#dFlowHint").textContent = !flowTouched && isPeriod && !rec.flow ? "Regl günü olarak işaretli. Miktarı seçebilirsin." : "";
  };
  openModal({
    title: fmtLong(date),
    full: true,
    html: `<div class="day-log">
      <h3 class="section-title" style="margin-top:0">Regl / akıntı</h3>
      <div class="chips" id="dFlow"></div>
      <p class="small muted" id="dFlowHint" style="margin:6px 0 0"></p>
      <h3 class="section-title">Belirtiler</h3>
      <div class="chips" id="dSym"></div>
      <h3 class="section-title">Ruh hali</h3>
      <div class="chips" id="dMood"></div>
      <label class="small muted" style="display:block">Not<textarea class="inp" id="dNote" rows="2" style="width:100%;margin-top:4px" placeholder="isteğe bağlı">${esc(rec.note ?? "")}</textarea></label>
      <button class="btn primary" id="dSave" style="width:100%;margin-top:12px">Kaydet</button></div>`,
    onMount: (root) => {
      paint(root);
      root.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button");
        if (!b) return;
        if (b.dataset.flow) {
          sel.flow = b.dataset.flow;
          flowTouched = true;
        } else if (b.dataset.sym) {
          if (sel.symptoms.has(b.dataset.sym)) sel.symptoms.delete(b.dataset.sym);
          else sel.symptoms.add(b.dataset.sym);
        } else if (b.dataset.mood) {
          if (sel.moods.has(b.dataset.mood)) sel.moods.delete(b.dataset.mood);
          else sel.moods.add(b.dataset.mood);
        } else if (b.id === "dSave") {
          let flow = rec.flow ?? null;
          if (flowTouched) {
            flow = sel.flow === "yok" ? null : sel.flow;
            const on = BLEEDING.has(flow);
            if (on !== isPeriod) await applyOps(markDay(periods, date, on, today, st.periodLen));
          }
          await db.saveCycleDay({ date, flow, symptoms: [...sel.symptoms], moods: [...sel.moods], note: root.querySelector("#dNote").value });
          closeModal();
          toast("Kaydedildi");
          return render();
        } else return;
        paint(root);
      });
    },
  });
}

// ---------- olaylar ----------

export function bindRegl() {
  const box = $("#reglBody");
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const today = todayISO();
    if (t.dataset.cal) {
      calMonth = shiftMonth(calMonth, Number(t.dataset.cal));
      return render();
    }
    if (t.dataset.cday) return openDay(t.dataset.cday);
    const { periods, settings } = await loadCycle();
    const st = cycleStats(periods, settings, today);
    if (t.dataset.cyc === "start") {
      await applyOps(markDay(periods, today, true, today, st.periodLen));
      toast("Regl başlangıcı kaydedildi");
      return render();
    }
    if (t.dataset.cyc === "end") {
      const cur = cycleState(periods, settings, today).ongoing;
      if (cur) await db.savePeriod({ ...cur, end: today });
      toast("Regl bitişi kaydedildi");
      return render();
    }
    if (t.dataset.pdel) {
      const p = periods.find((x) => x.id === t.dataset.pdel);
      if (!p || !confirm(`${fmtShort(p.start)} başlayan regl kaydı silinsin mi?`)) return;
      await db.deletePeriod(p.id);
      return render();
    }
  });
  box.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const today = todayISO();
    const num = (v, lo, hi) => {
      const n = Math.round(Number(String(v).replace(",", ".")));
      return n >= lo && n <= hi ? n : null;
    };
    if (f.id === "cycStart") {
      const start = f.start.value;
      const periodLen = num(f.periodLen.value, 1, 12), cycleLen = num(f.cycleLen.value, 18, 60);
      if (!start || start > today) return toast("Tarihi seç");
      if (!periodLen || !cycleLen) return toast("Regl 1–12, döngü 18–60 gün olmalı");
      await db.setSetting("cycleSettings", { ...DEFAULTS, ...(await db.getSetting("cycleSettings", {})), periodLen, cycleLen });
      const end = addDays(start, periodLen - 1);
      await db.savePeriod(end < today ? { start, end } : { start });
      toast("Kaydedildi");
      return render();
    }
    if (f.id === "cycSettings") {
      const periodLen = num(f.periodLen.value, 1, 12), cycleLen = num(f.cycleLen.value, 18, 60);
      if (!periodLen || !cycleLen) return toast("Regl 1–12, döngü 18–60 gün olmalı");
      await db.setSetting("cycleSettings", { periodLen, cycleLen, showFertile: f.showFertile.checked });
      toast("Ayarlar kaydedildi");
      return render();
    }
    if (f.id === "pPastForm") {
      const start = f.start.value, end = f.end.value;
      if (!start || !end || end < start || end > today) return toast("Bitiş, başlangıçtan sonra ve bugünden önce olmalı");
      if (diff(start, end) > 14) return toast("Regl en fazla 15 gün girilebilir");
      for (let d = start; d <= end; d = addDays(d, 1)) {
        const { periods, settings } = await loadCycle();
        await applyOps(markDay(periods, d, true, today, cycleStats(periods, settings, today).periodLen));
      }
      toast("Eklendi");
      return render();
    }
  });
}

/** Yemek ekranı için kısa not (yalnızca bugün; regl sırasında ya da öncesinde) */
export async function cycleNoteHtml() {
  const today = todayISO();
  const { periods, settings } = await loadCycle();
  if (!periods.length) return "";
  const st = cycleState(periods, settings, today);
  if (st.phase === "regl") {
    return `<div class="note"><span class="ico">🩸</span><div class="note-body"><b>Regl ${st.periodDay}. gün.</b> Demir için kırmızı et, mercimek, ıspanak (yanında limon) iyi gelir; tartıdaki dalgalanma normal.</div></div>`;
  }
  if (st.phase === "regl-oncesi") {
    return `<div class="note"><span class="ico">🌧</span><div class="note-body"><b>Regl ${relDays(st.daysToNext)} bekleniyor.</b> İştah ve tatlı isteği artabilir, tartıda geçici +0,5–1 kg su tutulması normal. Proteinli ara öğün tokluğu uzatır.</div></div>`;
  }
  return "";
}

/** Yemek sekmesindeki çip: { text, note } ya da null (yalnızca regl, gecikme ve regl öncesinde) */
export async function cycleChip() {
  const today = todayISO();
  const { periods, settings } = await loadCycle();
  if (!periods.length) return null;
  const st = cycleState(periods, settings, today);
  let text = null;
  if (st.phase === "regl") text = `Regl ${st.periodDay}. gün`;
  else if (st.phase === "gecikme") text = `Regl ${st.late} gün gecikti`;
  else if (st.phase === "regl-oncesi") text = st.daysToNext <= 0 ? "Regl bugün bekleniyor" : `Regl ${relDays(st.daysToNext)}`;
  return text ? { text, note: await cycleNoteHtml() } : null;
}
