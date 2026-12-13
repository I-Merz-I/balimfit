// Regl sekmesi: gün gün döngü halkası (her gün bir nokta), evre notu, bugünün tek dokunuşla kaydı, takvim,
// döngü geçmişi (nokta sıraları), sapma uyarıları ve pencerelerde ayarlar. Hesaplar js/cycle.js'de.
import * as db from "./db.js";
import { $, esc, state, todayISO, addDays, fmtShort, fmtLong, toast, render, openModal, closeModal } from "./core.js";
import {
  DEFAULTS, FLOW, BLEEDING, SYMPTOMS, MOODS, PHASES, cycleState, cycleStats, cycleList, calendarMarks, periodDays,
  markDay, deviations, symptomInsights, diff, dayPhases, LUTEAL_DAYS, FERTILE_DAYS,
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
const dayMonth = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

// evre: kısa ad, renk sınıfı, ikon
const PH_SHORT = {
  regl: "Regl", folikuler: "Foliküler dönem", dogurgan: "Doğurgan dönem", luteal: "Luteal dönem",
  "regl-oncesi": "Regl öncesi", gecikme: "Gecikme",
};
const ICO = {
  regl: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  folikuler: '<path d="M12 20v-8M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z"/>',
  dogurgan: '<path d="M12 4l1.8 4.6L18.5 10l-4.7 1.4L12 16l-1.8-4.6L5.5 10l4.7-1.4z"/><path d="M18 16l.7 1.8 1.8.7-1.8.7L18 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  luteal: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  "regl-oncesi": '<path d="M7 17h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 10a3.5 3.5 0 0 0 1 7z"/><path d="M9 20l-1 2M13 20l-1 2"/>',
  gecikme: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
};
const svgIco = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k] ?? ICO.luteal}</svg>`;

export async function loadCycle() {
  const [periods, days, s] = await Promise.all([db.allPeriods(), db.allCycleDays(), db.getSetting("cycleSettings", null)]);
  return { periods, days, settings: { ...DEFAULTS, ...(s ?? {}) } };
}

/** Kayıt değişikliklerini (markDay sonucu) veritabanına yaz */
async function applyOps(ops) {
  for (const id of ops.del) await db.deletePeriod(id);
  for (const p of ops.save) await db.savePeriod(p);
}

/** Üst çubuk (Regl sekmesinde gün okları yok; başlık döngü durumunu söyler) */
function setHeader(main, sub) {
  $("#dateMain").textContent = main;
  $("#dateSub").textContent = sub;
}

// ---------- görünüm ----------

export async function renderRegl() {
  const box = $("#reglBody");
  const today = todayISO();
  const { periods, days, settings } = await loadCycle();
  calMonth ??= monthOf(today);
  if (!periods.length) {
    setHeader("Regl", "takibe başla");
    box.innerHTML = onboardingHtml(today, settings) + calendarHtml(periods, days, settings, today) + tailHtml();
    return;
  }
  const st = cycleState(periods, settings, today);
  if (st.ongoing) setHeader(`Regl ${st.periodDay}. gün`, fmtLong(today));
  else if (st.late) setHeader(`${st.late} gün gecikti`, `döngünün ${st.cycleDay}. günü`);
  else setHeader(`${st.cycleDay}. gün`, `döngü · ${fmtLong(today)}`);
  const age = Number(state.profile?.age) || 25;
  box.innerHTML = ringCardHtml(st, settings, today) + phaseHtml(st) + todayLogHtml(st, days, today)
    + `<div class="sec-h"><b>Takvim</b><span>bir güne dokun</span></div>` + calendarHtml(periods, days, settings, today)
    + historyHtml(periods, days, settings, st, today, age) + tailHtml();
}

function onboardingHtml(today, settings) {
  return `<form class="card form rg-start" id="cycStart">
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

/** Gün gün halka: her gün bir nokta; geçen günler dolu, gelecek günler boş, bugün büyük ve numaralı */
function ringSvg(st, settings, today) {
  const S = 250, c = S / 2, r = 104;
  const list = dayPhases(st, settings);
  const N = list.length;
  const gap = (2 * Math.PI * r) / N;
  const dotR = Math.min(7, gap * 0.31), smallR = Math.min(4.5, gap * 0.22), nowR = Math.min(15, gap * 0.66);
  const pt = (day, rad) => {
    const a = ((day - 0.5) / N) * 2 * Math.PI;
    return [(c + rad * Math.sin(a)).toFixed(1), (c - rad * Math.cos(a)).toFixed(1)];
  };
  let dots = "", labels = "";
  for (const d of list) {
    const [x, y] = pt(d.day, r);
    const past = d.date < today, isToday = d.date === today;
    const cls = `cd ${d.phase}`;
    const label = `${esc(fmtLong(d.date))}: döngünün ${d.day}. günü, ${PH_SHORT[d.phase].toLocaleLowerCase("tr-TR")}`;
    let vis;
    if (isToday) {
      vis = `<circle class="${cls} halo" cx="${x}" cy="${y}" r="${(nowR + 3.5).toFixed(1)}" />
        <circle class="${cls} now" cx="${x}" cy="${y}" r="${nowR.toFixed(1)}" />
        ${nowR >= 10 ? `<text class="cd-n" x="${x}" y="${(Number(y) + 4.5).toFixed(1)}">${d.day}</text>` : ""}`;
    } else if (past) {
      vis = `<circle class="${cls} past" cx="${x}" cy="${y}" r="${(d.phase === "folikuler" ? smallR : dotR).toFixed(1)}" />`;
    } else {
      vis = `<circle class="${cls} fut" cx="${x}" cy="${y}" r="${(d.phase === "folikuler" ? smallR : dotR - 1).toFixed(1)}" />`;
    }
    // geçmiş günlere ve bugüne dokununca o günün kaydı açılır
    dots += d.date <= today
      ? `<g class="cd-hit" data-cday="${d.date}" role="button" tabindex="0" aria-label="${label}"><circle cx="${x}" cy="${y}" r="${(gap / 2).toFixed(1)}" fill="transparent" />${vis}</g>`
      : `<g aria-label="${label}">${vis}</g>`;
    if (d.day === 1 && !isToday) {
      const [lx, ly] = pt(1, r - 22);
      labels += `<text class="cd-l" x="${lx}" y="${(Number(ly) + 4).toFixed(1)}">1. gün</text>`;
    }
    if (d.ov && !isToday) {
      const [lx, ly] = pt(d.day, r - 21);
      labels += `<text class="cd-l" x="${lx}" y="${(Number(ly) + 4).toFixed(1)}">${d.day}</text>`;
    }
  }
  return `<svg class="cyc-dots" viewBox="0 0 ${S} ${S}">${dots}${labels}</svg>`;
}

function ringCardHtml(st, settings, today) {
  let big, sub;
  if (st.ongoing) {
    big = `${st.periodDay}. gün`;
    const end = st.ongoing.end ?? addDays(st.ongoing.start, st.stats.periodLen - 1);
    sub = st.ongoing.end === today ? "regl · bugün bitti" : st.ongoing.end ? `regl · ${fmtShort(end)} bitti` : `regl · tahmini bitiş ${fmtShort(end)}`;
  } else if (st.late) {
    big = `${st.late} gün`;
    sub = `gecikti · beklenen ${fmtShort(st.next)}`;
  } else if (st.daysToNext <= 0) {
    big = "Bugün";
    sub = "regl bekleniyor";
  } else if (st.daysToNext === 1) {
    big = "Yarın";
    sub = `regl bekleniyor · ${dayMonth(st.next)}`;
  } else {
    big = `${st.daysToNext} gün`;
    sub = `sonra regl · ${dayMonth(st.next)}`;
  }
  const show = settings.showFertile !== false;
  const legend = [["regl", "Regl"], ...(show ? [["dogurgan", "Doğurgan"]] : []), ["luteal", "Luteal"], ["regl-oncesi", "Regl öncesi"]]
    .map(([k, n]) => `<span class="${k === st.phase ? "on" : ""}"><i class="lgd-${k}"></i>${n}</span>`).join("");
  const strong = st.phase === "regl-oncesi" || st.phase === "gecikme";
  let btn = "";
  if (st.ongoing && st.ongoing.end !== today) btn = `<button class="btn rg-btn" data-cyc="end">Regl bitti</button>`;
  else if (!st.ongoing) btn = `<button class="btn rg-btn ${strong ? "strong" : ""}" data-cyc="start">Regl başladı</button>`;
  return `<div class="card rg-ring">
    <div class="rg-ringw">${ringSvg(st, settings, today)}
      <div class="rg-mid"><span class="rg-pill ph-${st.phase}">${esc(PH_SHORT[st.phase])}</span><b>${esc(big)}</b><span>${esc(sub)}</span></div>
    </div>
    <div class="rg-lgd">${legend}</div>
    ${!st.stats.fromHistory ? `<p class="small muted rg-est">Tahmin ${st.stats.cycleLen} günlük döngüye göre; 2. reglden sonra senin ortalamana geçer.</p>` : ""}
    ${btn}
  </div>`;
}

function phaseHtml(st) {
  const ph = PHASES[st.phase];
  return `<button class="card rg-phase" data-phase="${st.phase}">
    <span class="rg-ico ph-${st.phase}">${svgIco(st.phase)}</span>
    <span class="rg-pt"><b>${esc(ph.name)}</b><span>${esc(ph.text)}</span></span>
    <span class="sp-chev" aria-hidden="true">›</span></button>`;
}

const DEF_SYM = ["siskinlik", "kramp", "basagrisi", "yorgunluk", "tatli"];
const DEF_MOOD = ["iyi", "sinirli", "duygusal", "kaygili"];

/** Sık kaydedilenler önde: geçmişte en çok seçilenler, yoksa varsayılanlar */
function topKeys(days, field, defs, n, today) {
  const cnt = {};
  for (const [d, v] of Object.entries(days)) if (d < today) for (const k of v[field] ?? []) cnt[k] = (cnt[k] ?? 0) + 1;
  const ranked = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
  return [...new Set([...ranked, ...defs])].slice(0, n);
}

function todayLogHtml(st, days, today) {
  const rec = days[today] ?? {};
  const symOn = new Set(rec.symptoms ?? []), moodOn = new Set(rec.moods ?? []);
  const syms = [...new Set([...topKeys(days, "symptoms", DEF_SYM, 5, today), ...symOn])].filter((k) => SYMPTOMS[k]);
  const moods = [...new Set([...topKeys(days, "moods", DEF_MOOD, 4, today), ...moodOn])].filter((k) => MOODS[k]);
  const chip = (attr, k, label, on) => `<button class="rg-chip ${on ? "on" : ""}" ${attr}="${k}" aria-pressed="${on}">${esc(label)}</button>`;
  const flow = st.ongoing && today <= (st.ongoing.end ?? today)
    ? `<h4>Akıntı</h4><div class="rg-chips">${["az", "orta", "yogun"].map((k) => chip("data-lflow", k, FLOW[k], rec.flow === k)).join("")}</div>`
    : "";
  return `<div class="card rg-log">
    <div class="rg-lh"><b>Bugün</b><span>dokun, kaydolsun</span></div>
    ${flow}
    <h4>Belirti</h4><div class="rg-chips">${syms.map((k) => chip("data-lsym", k, SYMPTOMS[k], symOn.has(k))).join("")}<button class="linkbtn rg-all" data-cday="${today}">tümü</button></div>
    <h4>Ruh hali</h4><div class="rg-chips">${moods.map((k) => chip("data-lmood", k, MOODS[k], moodOn.has(k))).join("")}<button class="linkbtn rg-all" data-cday="${today}">tümü</button></div>
    ${rec.note ? `<p class="small muted rg-note">Not: ${esc(rec.note)}</p>` : ""}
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
    <div class="cal-legend"><span><i class="lg per"></i>Regl</span><span><i class="lg pred"></i>Tahmini</span>${show ? `<span><i class="lg fer"></i>Doğurgan</span>` : ""}<span><i class="lg dot"></i>Kayıt</span></div>
  </div>`;
}

/** Bir döngünün nokta sırası: regl pembe, doğurgan pencere soluk yeşil */
function dotRow(len, pLen, show, nowIdx = -1, ov = len - LUTEAL_DAYS - 1) {
  // ov: yumurtlama günü (0 tabanlı)
  return Array.from({ length: len }, (_, i) => {
    const cls = i < pLen ? "p" : show && i <= ov && i > ov - FERTILE_DAYS ? "f" : "";
    return `<i class="${cls} ${i === nowIdx ? "now" : ""}"></i>`;
  }).join("");
}

function historyHtml(periods, days, settings, st, today, age) {
  const s = cycleStats(periods, settings, today);
  const show = settings.showFertile !== false;
  const cyc = cycleList(periods).slice(-5).reverse();
  const curP = st.ongoing ? Math.max(st.periodDay, st.stats.periodLen) : st.last.end ? diff(st.last.start, st.last.end) + 1 : s.periodLen;
  const rows = [`<div class="rg-hr"><div class="rg-ht"><b>${esc(fmtShort(st.last.start))} – bugün</b><span>${st.cycleDay}. gün</span></div>
      <div class="rg-dots">${dotRow(st.cycleDay, Math.min(curP, st.cycleDay), show && !st.late, st.cycleDay - 1, diff(st.last.start, st.ovulation))}</div></div>`,
    ...cyc.map((c) => `<div class="rg-hr"><div class="rg-ht"><b>${esc(fmtShort(c.start))} – ${esc(fmtShort(addDays(c.next, -1)))}</b><span>${c.len} gün${c.periodLen ? ` · regl ${c.periodLen} gün` : ""}</span></div>
      <div class="rg-dots">${c.len <= 60 ? dotRow(c.len, c.periodLen ?? s.periodLen, show) : ""}</div></div>`)];
  const dev = deviations(periods, days, today, age);
  const sym = symptomInsights(periods, days, today);
  const notes = dev.map((d) => `<div class="note ${d.level === "warn" ? "warn-note" : "info-note"}"><span class="ico">${d.level === "warn" ? "⚠️" : "ℹ️"}</span><div class="note-body"><b>${esc(d.title)}:</b> ${esc(d.text)}
      ${d.level === "warn" ? `<br><span class="small">Bu bir teşhis değil. Birkaç döngü böyle sürerse kadın doğum uzmanına danışmak iyi olur.</span>` : ""}</div></div>`).join("");
  return `<div class="sec-h"><b>Döngülerin</b><span>${s.fromHistory ? `ortalama ${s.cycleLen} gün` : "ilk döngü"}</span></div>
    ${s.fromHistory ? `<div class="card rg-kv"><div><b>${s.cycleLen}</b><span>gün döngü</span></div><div><b>${s.periodLen}</b><span>gün regl</span></div><div><b>${s.cycles}</b><span>kayıtlı döngü</span></div></div>` : ""}
    <div class="card rg-hist">${rows.join("")}</div>
    ${notes}
    ${sym.length ? `<div class="card rg-sym"><div class="rg-lh"><b>Sık kaydettiğin belirtiler</b><span>son 3 döngü</span></div>
      ${sym.map((x) => `<div class="rg-sr"><span>${esc(x.label)}${x.when ? `<small>${esc(x.when)}</small>` : ""}</span><b>${x.n} gün</b></div>`).join("")}</div>` : ""}
    <p class="small muted rg-foot">Normal sınırlar (FIGO): döngü 24–38 gün, regl en fazla 8 gün.</p>`;
}

function tailHtml() {
  const row = (k, t, s = "") => `<button data-ropen="${k}"><span class="rg-pt"><b>${t}</b>${s ? `<span>${s}</span>` : ""}</span><span class="sp-chev" aria-hidden="true">›</span></button>`;
  return `<div class="card sp-rows rg-rows">
    ${row("past", "Geçmiş regl ekle")}
    ${row("list", "Regl kayıtları", "düzelt ya da sil")}
    ${row("settings", "Regl ayarları", "tipik döngü, doğurgan günleri göster")}
  </div>
  <p class="small muted rg-foot">Tahminler son 6 döngünün ortalamasına ve takvim yöntemine dayanır (yumurtlama ≈ sonraki regl − 14 gün); <b>doğum kontrolü için kullanılamaz</b>. Kayıtlar yalnızca bu telefonda.</p>`;
}

// ---------- pencereler ----------

function openPhase(key) {
  const ph = PHASES[key];
  if (!ph) return;
  openModal({
    title: ph.name,
    html: `<div class="rg-phm"><span class="rg-ico ph-${key}">${svgIco(key)}</span><p>${esc(ph.text)}</p>
      <h4>Beslenme ve spor</h4><p class="small">${esc(ph.tip)}</p></div>`,
  });
}

const num = (v, lo, hi) => {
  const n = Math.round(Number(String(v).replace(",", ".")));
  return n >= lo && n <= hi ? n : null;
};

function openPast() {
  const today = todayISO();
  openModal({
    title: "Geçmiş regl ekle",
    html: `<form class="form" id="pPastForm">
      <div class="row">
        <label>Başladı<input class="inp" type="date" name="start" max="${today}" required /></label>
        <label>Bitti<input class="inp" type="date" name="end" max="${today}" required /></label>
      </div>
      <p class="small muted" style="margin:0">Eski reglleri girersen ortalama döngün hemen hesaplanır.</p>
      <button class="btn primary" type="submit">Ekle</button></form>`,
    onMount: (root) => root.querySelector("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const start = f.start.value, end = f.end.value;
      if (!start || !end || end < start || end > today) return toast("Bitiş, başlangıçtan sonra ve bugünden önce olmalı");
      if (diff(start, end) > 14) return toast("Regl en fazla 15 gün girilebilir");
      for (let d = start; d <= end; d = addDays(d, 1)) {
        const { periods, settings } = await loadCycle();
        await applyOps(markDay(periods, d, true, today, cycleStats(periods, settings, today).periodLen));
      }
      closeModal();
      toast("Eklendi");
      render();
    }),
  });
}

async function openList() {
  const { periods } = await loadCycle();
  const list = [...periods].reverse();
  openModal({
    title: "Regl kayıtları",
    html: list.length
      ? `<ul class="mlist">${list.map((p) => `<li><div class="rg-pl"><span class="name">${esc(fmtShort(p.start))} – ${p.end ? esc(fmtShort(p.end)) : "sürüyor"}<span class="sub">${p.end ? `${diff(p.start, p.end) + 1} gün` : ""}</span></span>
          <button class="linkbtn" data-pdel="${p.id}" style="color:var(--bad)">Sil</button></div></li>`).join("")}</ul>
        <p class="small muted">Bir günü düzeltmek için takvimde o güne dokun.</p>`
      : `<p class="muted">Henüz kayıt yok.</p>`,
    onMount: (root) => root.addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-pdel]");
      if (!b) return;
      const p = periods.find((x) => x.id === b.dataset.pdel);
      if (!p || !confirm(`${fmtShort(p.start)} başlayan regl kaydı silinsin mi?`)) return;
      await db.deletePeriod(p.id);
      await render();
      openList();
    }),
  });
}

async function openSettings() {
  const { settings } = await loadCycle();
  openModal({
    title: "Regl ayarları",
    html: `<form class="form" id="cycSettings">
      <div class="row">
        <label>Tipik döngü (gün)<input class="inp" name="cycleLen" inputmode="numeric" value="${settings.cycleLen}" /></label>
        <label>Tipik regl (gün)<input class="inp" name="periodLen" inputmode="numeric" value="${settings.periodLen}" /></label>
      </div>
      <p class="small muted" style="margin:0">Yalnızca kayıt azken kullanılır; 2. reglden sonra kendi ortalaman geçer.</p>
      <label class="chk-row sw-row"><input class="sw" type="checkbox" name="showFertile" ${settings.showFertile !== false ? "checked" : ""} /> Doğurgan dönem ve yumurtlama tahminini göster</label>
      <button class="btn primary" type="submit">Kaydet</button></form>`,
    onMount: (root) => root.querySelector("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const periodLen = num(f.periodLen.value, 1, 12), cycleLen = num(f.cycleLen.value, 18, 60);
      if (!periodLen || !cycleLen) return toast("Regl 1–12, döngü 18–60 gün olmalı");
      await db.setSetting("cycleSettings", { periodLen, cycleLen, showFertile: f.showFertile.checked });
      closeModal();
      toast("Ayarlar kaydedildi");
      render();
    }),
  });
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
  const chips = (obj, attr, on) => Object.entries(obj).map(([k, l]) => `<button type="button" class="rg-chip ${on(k) ? "on" : ""}" ${attr}="${k}">${esc(l)}</button>`).join("");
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
      <h4>Regl / akıntı</h4>
      <div class="rg-chips" id="dFlow"></div>
      <p class="small muted" id="dFlowHint" style="margin:6px 0 0"></p>
      <h4>Belirtiler</h4>
      <div class="rg-chips" id="dSym"></div>
      <h4>Ruh hali</h4>
      <div class="rg-chips" id="dMood"></div>
      <label class="small muted" style="display:block;margin-top:18px">Not<textarea class="inp" id="dNote" rows="2" style="width:100%;margin-top:4px" placeholder="isteğe bağlı">${esc(rec.note ?? "")}</textarea></label>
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

/** Bugünün kaydında tek çipi aç/kapat (pencere açmadan) */
async function toggleToday(field, key) {
  const today = todayISO();
  const rec = (await db.allCycleDays())[today] ?? { date: today };
  const next = { date: today, flow: rec.flow ?? null, symptoms: rec.symptoms ?? [], moods: rec.moods ?? [], note: rec.note ?? "" };
  if (field === "flow") next.flow = rec.flow === key ? null : key;
  else {
    const set = new Set(next[field]);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    next[field] = [...set];
  }
  await db.saveCycleDay(next);
  return render();
}

// ---------- olaylar ----------

export function bindRegl() {
  const box = $("#reglBody");
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button, [data-cday]");
    if (!t) return;
    const today = todayISO();
    if (t.dataset.cal) {
      calMonth = shiftMonth(calMonth, Number(t.dataset.cal));
      return render();
    }
    if (t.dataset.cday) return openDay(t.dataset.cday);
    if (t.dataset.lsym) return toggleToday("symptoms", t.dataset.lsym);
    if (t.dataset.lmood) return toggleToday("moods", t.dataset.lmood);
    if (t.dataset.lflow) return toggleToday("flow", t.dataset.lflow);
    if (t.dataset.phase) return openPhase(t.dataset.phase);
    if (t.dataset.ropen === "past") return openPast();
    if (t.dataset.ropen === "list") return openList();
    if (t.dataset.ropen === "settings") return openSettings();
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
  });
  box.addEventListener("keydown", (ev) => {
    const g = ev.target.closest?.("g[data-cday]");
    if (g && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      openDay(g.dataset.cday);
    }
  });
  box.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const today = todayISO();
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
