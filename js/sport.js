// Spor: kullanıcının kendi programı (antrenman → günler + hareketler + kardiyo), hareket seçici (free-exercise-db görselleri).
// Ana ekran haftanın 7 günü alt alta tek liste: her antrenman kendi gününde, bugünün antrenmanı açık ("Yaptım").
// "Yaptım" → kısa kontrol (yapılmayan hareketin tikini kaldır, kardiyo dakikası, yapıldığı gün). Program düzenleme
// "Programım"da. Yakılan net kalori son 7 güne yayılarak hedefe eklenir (core.js exerciseFor).
import * as db from "./db.js";
import {
  $, esc, state, todayISO, addDays, fmtShort, fmtLong, fmtNum, fmtKg, parseNum, toast, render, openModal, closeModal,
  loadExercises, weightAt, exerciseFor, EXERCISE_DAYS,
} from "./core.js";
import { treadmillKcal, metKcal, MET, strengthMinutes, WALK_MAX_KMH } from "./goal.js";
import {
  weekStart, weekDays, weekTotals, weeklyBars, shortDate, guessWeekdays, plannedDays, weekRows, weekdayIndex, WD_SHORT,
} from "./sport-week.js";

const MACHINES = { bant: "Koşu bandı", bisiklet: "Bisiklet" };
const BIKE_LEVEL = { hafif: "Hafif", orta: "Orta", zor: "Zor" };
const ICO = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  dumb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  run: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="14" cy="4.5" r="1.8"/><path d="M8 20l3-5 3 2 1 4M11 15l1-5 3 3 3 1M12 10l-3 1-2 3"/></svg>',
  bike: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l2 7h-6M14 6h2"/></svg>',
};

let editing = null; // düzenlenen antrenman
let prefetched = false;

const imgUrl = (ex, i) => (ex?.img?.[i] ? state.exercises.imgBase + ex.img[i] : null);
const exName = (ex) => ex?.tr || ex?.n || "";
const num = (v, d = 0) => {
  const n = parseNum(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};
const kgText = (kg) => (kg ? ` · ${fmtKg(kg, kg % 1 ? 1 : 0)} kg` : "");
const setText = (it) => `${it.sets} × ${it.reps}${kgText(it.kg)}`;
const cardioIco = (it) => (it.machine === "bisiklet" ? ICO.bike : ICO.run);
/** "7 Aralık Pazartesi" → "Pazartesi" */
const dayWord = (date) => fmtLong(date).split(" ").pop();

/** Gösterilen hafta (üstteki oklar) */
function sportWeek() {
  const today = todayISO();
  const start = addDays(weekStart(today), 7 * (state.sportWeek || 0));
  return { today, start, days: weekDays(start) };
}

/** Üstteki oklar (Spor'da hafta değiştirir; 0 = bu haftaya dön) */
export function shiftSportWeek(n) {
  state.sportWeek = n === 0 ? 0 : Math.min(0, (state.sportWeek || 0) + n);
  render();
}

// ---------- kalori ----------

function cardioKcal(it, kg) {
  if (it.machine === "bisiklet") return metKcal(MET.bisiklet[it.level || "orta"], it.minutes, kg);
  return treadmillKcal({ speedKmh: it.speed, inclinePct: it.incline, minutes: it.minutes, kg });
}

/** items: program kalemleri ya da yapılanlar (skip: true olanlar sayılmaz). Döner { kcal, minutes, sets } */
function estimate(items, kg) {
  let kcal = 0, minutes = 0, sets = 0, reps = 0;
  for (const it of items) {
    if (it.skip) continue;
    if (it.kind === "cardio") {
      kcal += cardioKcal(it, kg);
      minutes += Number(it.minutes) || 0;
    } else {
      const n = Number(it.sets) || 0;
      sets += n;
      reps += n * (Number(it.reps) || 0);
    }
  }
  if (sets) {
    const sm = strengthMinutes(sets, reps);
    minutes += sm;
    kcal += metKcal(MET.agirlik.normal, sm, kg);
  }
  return { kcal: Math.round(kcal), minutes: Math.round(minutes), sets };
}
const estText = (items, kg) => {
  const e = estimate(items, kg);
  return `~${fmtNum(e.minutes)} dk · ~${fmtNum(e.kcal)} kcal`;
};

function cardioText(it) {
  return it.machine === "bisiklet"
    ? `${fmtNum(it.minutes)} dk · ${BIKE_LEVEL[it.level || "orta"].toLocaleLowerCase("tr-TR")}`
    : `${fmtNum(it.minutes)} dk · ${fmtKg(it.speed, it.speed % 1 ? 1 : 0)} km/s · %${fmtNum(it.incline)} eğim`;
}

/** "3 hareket + koşu bandı" */
function progSummary(d) {
  const n = d.items.filter((it) => it.kind !== "cardio").length;
  const cardio = d.items.filter((it) => it.kind === "cardio").map((it) => (MACHINES[it.machine] ?? it.machine).toLocaleLowerCase("tr-TR"));
  return [n ? `${n} hareket` : "", ...cardio].filter(Boolean).join(" + ") || "Hareket yok";
}

// ---------- ana görünüm ----------

/** Hareket satırı (resim, ad, set × tekrar × kg, "nasıl?") */
function exRow(it, key) {
  if (it.kind === "cardio") {
    return `<div class="sp-ex"><span class="sp-cd">${cardioIco(it)}</span><span class="sp-n">${esc(MACHINES[it.machine] ?? it.machine)}<small>${esc(cardioText(it))}</small></span></div>`;
  }
  const ex = state.exercises.byId.get(it.ex);
  const u = imgUrl(ex, 0);
  const inner = `${u ? `<img src="${esc(u)}" alt="" loading="lazy" />` : `<span class="sp-cd st">${ICO.dumb}</span>`}
    <span class="sp-n">${esc(it.name)}<small>${esc(setText(it))}</small></span>${ex ? `<span class="sp-how">nasıl?</span>` : ""}`;
  return ex ? `<button type="button" class="sp-ex" data-exinfo="${esc(key)}">${inner}</button>` : `<div class="sp-ex">${inner}</div>`;
}

export async function renderSport() {
  const box = $("#sportBody");
  try {
    await loadExercises();
  } catch {
    state.exercises ??= { imgBase: "", list: [], byId: new Map() };
  }
  // eski antrenman modundan kalan yarım kayıt
  if (await db.getSetting("activeWorkout", null)) db.setSetting("activeWorkout", null);

  const { today, start, days } = sportWeek();
  const current = !state.sportWeek;
  const [program, workouts, ex] = await Promise.all([db.allProgram(), db.allWorkouts(), exerciseFor(today)]);
  const w = (await weightAt(current ? today : days[6])) || 70;
  if (!prefetched && program.length) {
    prefetched = true;
    prefetchImages(program.flatMap((d) => d.items));
  }
  const { rows, plan } = weekRows(program, workouts, days);
  const tot = weekTotals(workouts, days);

  // 1. özet: kaç antrenman yapıldı, yakılan, hedefe eklenen
  const doneN = plan.filter((o) => o.wo).length;
  const left = plan.length
    ? `<b>${fmtNum(doneN)}<span>/${fmtNum(plan.length)} antrenman</span></b>
       <div class="sp-pips" aria-hidden="true">${plan.map((o) => `<i class="${o.wo ? "on" : ""}"></i>`).join("")}</div>`
    : `<b>${fmtNum(tot.days)}<span> gün spor</span></b>`;
  const right = current
    ? `<div class="sp-bonus">${fmtNum(tot.kcal)} kcal yakıldı${ex.week ? `<small>bugün hedefine +${fmtNum(ex.avg)}</small>` : ""}</div>`
    : `<div class="sp-bonus">${fmtNum(tot.kcal)} kcal<small>o hafta yakılan</small></div>`;
  const sumCard = `<div class="card sp-sumc"><div>${left}</div>${right}</div>`;

  // 2. hafta listesi: 7 gün alt alta
  let opened = false;
  const rowHtml = (r) => {
    const isToday = r.date === today;
    const fut = r.date > today;
    const ents = r.done.map((x) => {
      const skipped = (x.items ?? []).filter((it) => it.skip).length;
      return `<button type="button" class="sp-we" data-wo-detail="${x.id}" aria-label="${esc(x.name)}: düzelt">
        <span class="sp-t"><b>${esc(x.name)}</b><span>${fmtNum(x.kcal)} kcal${skipped ? ` · ${skipped} hareket atlandı` : ""}</span></span>
        <span class="sp-ok">${ICO.check}</span></button>`;
    });
    for (const o of r.plan) {
      if (o.wo) {
        // planlı ama aynı hafta başka gün yapılmış
        ents.push(`<button type="button" class="sp-we moved" data-wo-detail="${o.wo.id}" aria-label="${esc(o.day.name)}: düzelt">
          <span class="sp-t"><b>${esc(o.day.name)}</b><span>${esc(dayWord(o.wo.date))} yapıldı</span></span></button>`);
      } else if (isToday && !opened && o.day.items.length) {
        opened = true;
        ents.push(`<div class="sp-we sp-open"><div class="sp-oh"><span class="sp-t"><b>${esc(o.day.name)}</b><span>${estText(o.day.items, w)}</span></span>
          <button type="button" class="linkbtn" data-edit-day="${o.day.id}">düzenle</button></div>
          <div class="sp-exl">${o.day.items.map((it, i) => exRow(it, `${o.day.id}:${i}`)).join("")}</div>
          <button type="button" class="btn sp-yes" data-done-day="${o.day.id}" data-date="${r.date}">Yaptım</button></div>`);
      } else {
        const mark = !fut ? `<span class="sp-ring"></span>` : r.date === addDays(today, 1) ? `<span class="sp-when">yarın</span>` : "";
        ents.push(`<button type="button" class="sp-we" data-day-info="${o.day.id}" data-date="${r.date}" aria-label="${esc(o.day.name)}, ${esc(fmtLong(r.date))}">
          <span class="sp-t"><b>${esc(o.day.name)}</b><span>${estText(o.day.items, w)}</span></span>${mark}</button>`);
      }
    }
    if (!ents.length) {
      ents.push(fut
        ? `<div class="sp-we rest"><span class="sp-t"><b>Dinlenme</b></span></div>`
        : `<button type="button" class="sp-we rest" data-add-for="${r.date}" aria-label="${esc(fmtLong(r.date))}: dinlenme, antrenman ekle"><span class="sp-t"><b>Dinlenme</b></span></button>`);
    }
    return `<div class="sp-wr${isToday ? " today" : ""}${fut ? " fut" : ""}" data-row="${r.date}"><span class="sp-dl">${isToday ? "Bugün" : WD_SHORT[weekdayIndex(r.date)]}<b>${Number(r.date.slice(8))}</b></span>
      <div class="sp-wl">${ents.join("")}</div></div>`;
  };
  const weekHas = rows.some((r) => r.done.length);
  const weekList = program.length || weekHas ? `<div class="card sp-wk">${rows.map(rowHtml).join("")}</div>` : "";

  // 3. kardiyo + Programım (program yoksa oluştur kartı)
  const noDays = program.filter((d) => !plannedDays(d).length).length;
  const rowsCard = program.length
    ? `<div class="card sp-rows">
        <button type="button" data-quick="1"><span class="sp-pl">＋</span>Programsız kardiyo kaydet</button>
        <button type="button" data-program="1"><span class="sp-pl">${ICO.dumb}</span>
          <span class="sp-t"><b>Programım</b><span>${noDays ? `${fmtNum(noDays)} antrenmanın günü seçilmedi` : `${fmtNum(program.length)} antrenman · günlerini ve hareketlerini düzenle`}</span></span>
          <span class="sp-chev">›</span></button></div>`
    : `<div class="card sp-empty"><b>Programını oluştur</b><p>Her antrenman için hareketleri (set × tekrar × kg) ve kardiyoyu (dakika, hız, eğim) gir,
        hangi günler yapacağını seç. O gün "Yaptım"a dokun; yaktığın kalori son ${EXERCISE_DAYS} güne yayılarak hedefine eklenir.</p>
        <button type="button" class="btn primary" data-new-day="1">Antrenman ekle</button></div>
      <div class="card sp-rows"><button type="button" data-quick="1"><span class="sp-pl">＋</span>Programsız kardiyo kaydet</button></div>`;

  // 4. son haftalar
  let barsHtml = "";
  if (workouts.length) {
    const bars = weeklyBars(workouts, weekStart(today), 6);
    const max = Math.max(1, ...bars.map((b) => b.kcal));
    barsHtml = `<div class="sec-h"><b>Son haftalar</b><span>kcal</span></div><div class="card sp-bars">${bars.map((b) =>
      `<button type="button" class="${b.start === start ? "on" : ""}" data-week-offset="${b.offset}"><span>${b.kcal ? fmtNum(b.kcal) : ""}</span>
        <i style="height:${Math.max(4, Math.round((b.kcal / max) * 64))}px"></i>${b.offset === 0 ? "bu hafta" : esc(shortDate(b.start))}</button>`).join("")}</div>`;
  }

  box.innerHTML = `${sumCard}${weekList}${rowsCard}${barsHtml}
    <p class="small muted sp-foot">Kalori net hesaplanır (dinlenirken zaten harcadığın çıkarılır): koşu bandı ACSM denklemi, bisiklet ve ağırlık
      Compendium MET değerleri; ağırlıkta süre set × tekrardan tahmin edilir. Günlük adımın hedefte zaten var. Hareket görselleri: free-exercise-db.</p>`;
}

// ---------- "Yaptım": kısa kontrol ----------

/** Yeni kayıt (day + date) ya da var olan kaydı düzeltme (wo). Yapılmayanın tikini kaldır, kardiyo dakikasını düzelt. */
async function openCheck({ day = null, date, wo = null }) {
  if (!wo && !day) return;
  if (!wo) {
    const existing = (await db.workoutsFor(date)).find((x) => x.dayId === day.id);
    if (existing) wo = existing;
  }
  const src = wo ?? { name: day.name, items: day.items };
  if (!wo && !src.items?.length) return;
  const items = structuredClone(src.items ?? []);
  const kg = (await weightAt(date)) || 70;
  openModal({
    title: src.name,
    html: `
      <form class="form" id="doneForm">
        <label>Yapıldığı gün<input class="inp" type="date" name="date" value="${date}" max="${todayISO()}" required /></label>
        <p class="small muted" style="margin:0">Yapmadığının tikini kaldır${items.some((it) => it.kind === "cardio") ? ", kardiyo süresi farklıysa düzelt" : ""}.</p>
        <div>${items.map((it, i) => `<label class="chk-row">
          <input type="checkbox" data-ci="${i}" ${it.skip ? "" : "checked"} />
          <span class="grow">${esc(it.kind === "cardio" ? MACHINES[it.machine] ?? it.machine : it.name)}
            ${it.kind === "cardio" ? "" : `<span class="small muted"> ${esc(setText(it))}</span>`}</span>
          ${it.kind === "cardio" ? `<input class="inp" data-cm="${i}" inputmode="decimal" value="${fmtNum(it.minutes)}" aria-label="Dakika" /> dk` : ""}
        </label>`).join("")}</div>
        <button class="btn primary sp-save" type="submit" id="doneSave">Kaydet</button>
        ${wo ? `<button class="btn danger" type="button" data-undo="1">Tiki kaldır</button>` : ""}
      </form>`,
    onMount: (root) => {
      const f = root.querySelector("#doneForm");
      const read = () => {
        f.querySelectorAll("[data-ci]").forEach((c) => (items[Number(c.dataset.ci)].skip = !c.checked));
        f.querySelectorAll("[data-cm]").forEach((c) => (items[Number(c.dataset.cm)].minutes = num(c.value)));
        return estimate(items, kg);
      };
      const upd = () => (root.querySelector("#doneSave").textContent = `Kaydet · ${fmtNum(items.length ? read().kcal : wo.kcal)} kcal`);
      f.addEventListener("input", upd);
      f.addEventListener("change", upd);
      f.addEventListener("click", async (ev) => {
        if (!ev.target.dataset.undo) return;
        await db.deleteWorkout(wo.id);
        closeModal();
        render();
        toast("Tik kaldırıldı", 5000, { label: "Geri al", fn: async () => {
          await db.saveWorkout(wo);
          render();
        } });
      });
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const e = items.length ? read() : { kcal: wo.kcal, minutes: wo.minutes };
        if (items.length && items.every((it) => it.skip)) return toast(wo ? "Hiçbiri yapılmadıysa \"Tiki kaldır\"a bas" : "En az bir hareketi işaretle");
        const when = f.elements.date.value || date;
        if (when > todayISO()) return toast("İleri bir gün seçilemez");
        if (wo) {
          await db.saveWorkout({ ...wo, date: when, items, kcal: e.kcal, minutes: e.minutes });
          closeModal();
          toast(`Güncellendi: ${fmtNum(e.kcal)} kcal`);
          return render();
        }
        const rec = { date: when, dayId: day.id, name: day.name, items, minutes: e.minutes, kcal: e.kcal, finishedAt: Date.now() };
        const saved = await db.saveWorkout(rec);
        closeModal();
        render();
        toast(`Kaydedildi: ${fmtNum(e.kcal)} kcal`, 5000, { label: "Geri al", fn: async () => {
          await db.deleteWorkout(saved.id);
          render();
        } });
      });
      upd();
    },
  });
}

async function openDoneDetail(woId) {
  const wo = (await db.allWorkouts()).find((x) => x.id === woId);
  if (wo) openCheck({ date: wo.date, wo });
}

/** Antrenmanın o günkü penceresi: hareketler resimleriyle, düzenle, "Yaptım" (gün bugün ya da geçmişse; tik o güne) */
async function openDayInfo(dayId, date) {
  const day = (await db.allProgram()).find((d) => d.id === dayId);
  if (!day) return;
  const canDo = date <= todayISO();
  const kg = (await weightAt(canDo ? date : todayISO())) || 70;
  openModal({
    title: day.name,
    html: `<p class="small muted" style="margin:0 0 6px">${esc(fmtLong(date))} · ${estText(day.items, kg)}</p>
      <div class="sp-exl">${day.items.map((it, i) => exRow(it, `${day.id}:${i}`)).join("") || `<p class="small muted">Hareket yok</p>`}</div>
      <div class="sp-go"><button type="button" class="btn" data-edit="1">Düzenle</button>
        ${canDo ? `<button type="button" class="btn sp-yes" data-yes="1" ${day.items.length ? "" : "disabled"}>Yaptım</button>` : ""}</div>`,
    onMount: (root) => root.addEventListener("click", (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.dataset.exinfo) return openExerciseInfo(t.dataset.exinfo);
      if (t.dataset.edit) return openEditor(day);
      if (t.dataset.yes) return openCheck({ day, date });
    }),
  });
}

/** Dinlenme gününe dokununca: o güne programdan bir antrenman ya da programsız kardiyo */
async function openAddFor(date) {
  const program = await db.allProgram();
  openModal({
    title: fmtLong(date),
    html: `<p class="small muted" style="margin:0">Bu gün ne yaptın? Seçtiğin bu güne yazılır.</p>
      <ul class="mlist">${program.map((d) => `<li><button type="button" class="pick" data-pick="${d.id}">
        <span class="name">${esc(d.name)}<span class="sub">${esc(progSummary(d))}</span></span><span class="sp-chev">›</span></button></li>`).join("")}
        <li><button type="button" class="pick" data-pick-cardio="1"><span class="name">Programsız kardiyo<span class="sub">koşu bandı ya da bisiklet</span></span><span class="sp-chev">›</span></button></li></ul>`,
    onMount: (root) => root.addEventListener("click", (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.dataset.pick) return openCheck({ day: program.find((d) => d.id === t.dataset.pick), date });
      if (t.dataset.pickCardio) return openQuickCardio(date);
    }),
  });
}

// ---------- Programım ----------

/** Antrenmanların listesi: günleri (dokununca hemen kaydedilir) ve hareketleri (dokununca düzenleyici) */
async function openProgram() {
  const program = await db.allProgram();
  const chips = (d) => {
    const wd = plannedDays(d);
    return WD_SHORT.map((l, i) => `<button type="button" data-pwd="${i}" class="${wd.includes(i) ? "on" : ""}" aria-pressed="${wd.includes(i)}">${l}</button>`).join("");
  };
  openModal({
    title: "Programım",
    full: true,
    html: `<div class="sp-progl">${program.map((d) => `<div class="sp-pg" data-id="${d.id}">
        <button type="button" class="sp-pgt" data-open="1"><b>${esc(d.name)}</b><span>${esc(progSummary(d))} ›</span></button>
        <div class="sp-wd" role="group" aria-label="${esc(d.name)}: günler">${chips(d)}</div>
        ${plannedDays(d).length ? "" : `<p class="small muted sp-nowd">Gün seçilmedi: haftanın listesinde görünmez. Yaptığın günleri seç.</p>`}</div>`).join("")}</div>
      <button type="button" class="btn sp-addp" data-new="1">＋ Antrenman ekle</button>
      <p class="small muted" style="margin:10px 2px 0">Günlere dokununca hemen kaydedilir. Hareketleri değiştirmek için antrenmanın adına dokun.</p>`,
    onMount: (root) => root.addEventListener("click", async (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.dataset.new) return openEditor(null, true);
      const box = t.closest("[data-id]");
      const day = box && program.find((d) => d.id === box.dataset.id);
      if (!day) return;
      if (t.dataset.open) return openEditor(day, true);
      if (t.dataset.pwd != null) {
        const i = Number(t.dataset.pwd);
        const wd = plannedDays(day);
        const next = wd.includes(i) ? wd.filter((x) => x !== i) : [...wd, i].sort((a, b) => a - b);
        if (!next.length) return toast("En az bir gün kalmalı");
        day.wd = next;
        await db.saveProgramDay(day);
        box.querySelector(".sp-wd").innerHTML = chips(day);
        box.querySelector(".sp-nowd")?.remove();
        render();
      }
    }),
  });
}

/** Hareketin nasıl yapıldığı: 2 kare animasyon + kaslar + ekipman + programdaki hedef + son yapılış */
async function openExerciseInfo(key) {
  const [dayId, i] = key.split(":");
  const day = (await db.allProgram()).find((d) => d.id === dayId);
  const it = day?.items?.[Number(i)];
  const ex = it && state.exercises.byId.get(it.ex);
  if (!ex) return;
  const last = (await db.allWorkouts()).reverse().map((w) => ({ w, x: (w.items ?? []).find((y) => y.ex === it.ex && !y.skip) })).find((r) => r.x);
  openModal({
    title: exName(ex),
    html: `${animHtml(ex)}
      <div class="kv" style="margin-top:10px">
        ${ex.m?.length ? `<span>Çalışan bölge</span><span>${esc(ex.m.join(", "))}</span>` : ""}
        ${ex.e ? `<span>Ekipman</span><span>${esc(ex.e)}</span>` : ""}
        <span>Programın</span><span>${esc(setText(it))}</span>
        ${last ? `<span>Son yapılış</span><span>${esc(`${fmtShort(last.w.date)} · ${setText(last.x)}`)}</span>` : ""}
      </div>
      ${ex.a ? `<p class="small muted">${esc(ex.a)}</p>` : ""}
      ${ex.tr && ex.n !== ex.tr ? `<p class="small muted" style="margin:0">İngilizce adı: ${esc(ex.n)} (salonda ya da videoda aramak için)</p>` : ""}`,
  });
}

// ---------- gün düzenleyici ----------

/** back: düzenleyici Programım'dan açıldıysa kaydet / sil sonrası oraya dönülür */
function openEditor(day, back = false) {
  editing = day ? structuredClone(day) : { name: "", items: [] };
  editing.back = back;
  // günler: kayıtlıysa o, yoksa addan tahmin; elle seçilmediyse ad yazıldıkça tahmin güncellenir
  editing.wdTouched = Array.isArray(editing.wd);
  editing.wd = editing.wdTouched ? [...editing.wd] : guessWeekdays(editing.name);
  showEditor();
}

function showEditor() {
  const d = editing;
  const rows = d.items.map((it, i) => {
    if (it.kind === "cardio") {
      return `<div class="edit-item" data-i="${i}">
        <span class="ex-thumb" style="display:grid;place-items:center;font-size:22px">🏃</span>
        <div class="grow">
          <div class="seg" style="margin:0">${Object.entries(MACHINES).map(([k, l]) => `<button type="button" data-machine="${k}" class="${it.machine === k ? "on" : ""}">${l}</button>`).join("")}</div>
          <div class="nums">
            <label>Dakika<input class="inp" data-f="minutes" inputmode="decimal" value="${it.minutes ?? ""}" /></label>
            ${it.machine === "bisiklet"
              ? `<label style="grid-column:span 2">Zorluk<select class="inp" data-f="level">${Object.entries(BIKE_LEVEL).map(([k, l]) => `<option value="${k}" ${it.level === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>`
              : `<label>Hız km/s<input class="inp" data-f="speed" inputmode="decimal" value="${it.speed != null ? String(it.speed).replace(".", ",") : ""}" /></label>
                 <label>Eğim %<input class="inp" data-f="incline" inputmode="decimal" value="${it.incline ?? ""}" /></label>`}
          </div>
        </div>
        <button type="button" class="del" data-rm="${i}" aria-label="Kaldır">✕</button>
      </div>`;
    }
    const ex = state.exercises.byId.get(it.ex);
    const u = imgUrl(ex, 0);
    return `<div class="edit-item" data-i="${i}">
      ${u ? `<img class="ex-thumb" src="${esc(u)}" alt="" data-preview="${i}" />` : `<span class="ex-thumb" style="display:grid;place-items:center;font-size:22px">🏋</span>`}
      <div class="grow">
        <b>${esc(it.name)}</b>${ex?.m?.length ? ` <span class="small muted">${esc(ex.m.join(", "))}</span>` : ""}
        <div class="nums">
          <label>Set<input class="inp" data-f="sets" inputmode="numeric" value="${it.sets ?? ""}" /></label>
          <label>Tekrar<input class="inp" data-f="reps" inputmode="numeric" value="${it.reps ?? ""}" /></label>
          <label>Kg<input class="inp" data-f="kg" inputmode="decimal" value="${it.kg ? String(it.kg).replace(".", ",") : ""}" /></label>
        </div>
        <div class="ex-prev" data-prev-box="${i}"></div>
      </div>
      <button type="button" class="del" data-rm="${i}" aria-label="Kaldır">✕</button>
    </div>`;
  }).join("");

  openModal({
    title: d.id ? "Antrenmanı düzenle" : "Yeni antrenman",
    full: true,
    html: `
      <form class="form" id="dayForm">
        <label>Antrenman adı<input class="inp" name="name" value="${esc(d.name)}" placeholder="ör. Bacak + koşu bandı" required /></label>
        <div class="sp-wdbox"><span class="small muted">Hangi günler?</span>
          <div class="sp-wd" role="group" aria-label="Hangi günler">${WD_SHORT.map((l, i) => `<button type="button" data-wd="${i}" class="${d.wd.includes(i) ? "on" : ""}" aria-pressed="${d.wd.includes(i)}">${l}</button>`).join("")}</div>
          <p class="small muted">Seçtiğin günlerde haftanın listesinde görünür; "Yaptım" o güne yazılır.</p></div>
        <div id="dayItems">${rows || `<p class="small muted">Henüz hareket yok.</p>`}</div>
        <div class="row"><button type="button" class="btn" data-add-ex="1" style="flex:1">＋ Hareket</button><button type="button" class="btn" data-add-cardio="1" style="flex:1">＋ Kardiyo</button></div>
        <button class="btn primary" type="submit">Kaydet</button>
        ${d.id ? `<button type="button" class="btn danger" data-del-day="1">Bu antrenmanı sil</button>` : ""}
      </form>`,
    onMount: (root) => {
      const form = root.querySelector("#dayForm");
      const paintWd = () => form.querySelectorAll("[data-wd]").forEach((b) => {
        const on = editing.wd.includes(Number(b.dataset.wd));
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on);
      });
      form.name.addEventListener("input", () => {
        if (editing.wdTouched) return;
        editing.wd = guessWeekdays(form.name.value);
        paintWd();
      });
      const sync = () => {
        editing.name = form.name.value;
        root.querySelectorAll(".edit-item").forEach((row) => {
          const it = editing.items[Number(row.dataset.i)];
          row.querySelectorAll("[data-f]").forEach((inp) => {
            const f = inp.dataset.f;
            it[f] = f === "level" ? inp.value : num(inp.value, 0);
          });
        });
      };
      form.addEventListener("click", async (ev) => {
        const t = ev.target;
        if (t.dataset.wd != null) {
          const i = Number(t.dataset.wd);
          editing.wdTouched = true;
          editing.wd = editing.wd.includes(i) ? editing.wd.filter((x) => x !== i) : [...editing.wd, i].sort((a, b) => a - b);
          return paintWd();
        }
        if (t.dataset.machine) {
          sync();
          const it = editing.items[Number(t.closest(".edit-item").dataset.i)];
          it.machine = t.dataset.machine;
          if (it.machine === "bisiklet") it.level ??= "orta";
          return showEditor();
        }
        if (t.dataset.rm != null) {
          sync();
          editing.items.splice(Number(t.dataset.rm), 1);
          return showEditor();
        }
        if (t.dataset.preview != null) {
          const box = root.querySelector(`[data-prev-box="${t.dataset.preview}"]`);
          const ex = state.exercises.byId.get(editing.items[Number(t.dataset.preview)].ex);
          box.innerHTML = box.innerHTML ? "" : animHtml(ex);
          return;
        }
        if (t.dataset.addEx) {
          sync();
          return openExercisePicker();
        }
        if (t.dataset.addCardio) {
          sync();
          editing.items.push({ kind: "cardio", machine: "bant", minutes: 30, speed: 5.5, incline: 5 });
          return showEditor();
        }
        if (t.dataset.delDay) {
          if (!confirm(`"${editing.name}" silinsin mi?`)) return;
          const back = editing.back;
          await db.deleteProgramDay(editing.id);
          editing = null;
          closeModal();
          await render();
          if (back) openProgram();
        }
      });
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        sync();
        if (!editing.name.trim()) return toast("Antrenmana bir ad ver");
        if (!editing.wd.length) return toast("Hangi günler yapacağını seç");
        const bad = editing.items.find((it) => (it.kind === "cardio" ? !(it.minutes > 0) || (it.machine === "bant" && !(it.speed > 0)) : !(it.sets > 0 && it.reps > 0)));
        if (bad) return toast(bad.kind === "cardio" ? "Kardiyoda dakika ve hızı gir" : `${bad.name}: set ve tekrar gir`);
        if (!editing.id) editing.order = (await db.allProgram()).length;
        const { wdTouched, back, ...rec } = editing;
        await db.saveProgramDay(rec);
        prefetchImages(editing.items);
        editing = null;
        closeModal();
        await render();
        if (back) openProgram();
        toast("Program kaydedildi");
      });
    },
  });
}

function animHtml(ex) {
  const a = imgUrl(ex, 0), b = imgUrl(ex, 1);
  if (!a) return "";
  return `<div class="ex-anim" style="margin-top:8px"><img src="${esc(a)}" alt="${esc(exName(ex))} başlangıç" />${b ? `<img class="b" src="${esc(b)}" alt="${esc(exName(ex))} bitiş" />` : ""}</div>`;
}

/** Programdaki hareket görsellerini indir (service worker önbelleğe alır; salonda internet olmasa da görünür) */
function prefetchImages(items) {
  for (const it of items) {
    const ex = state.exercises.byId.get(it.ex);
    for (const i of [0, 1]) {
      const u = imgUrl(ex, i);
      if (u) fetch(u, { mode: "cors" }).catch(() => {});
    }
  }
}

function openExercisePicker() {
  let results = [];
  openModal({
    title: "Hareket seç",
    full: true,
    html: `
      <input type="search" class="inp" id="exQ" placeholder="Ara: ör. squat, göğüs, dambıl, leg press…" autocomplete="off" />
      <ul class="mlist" id="exList"></ul>`,
    onMount: (root) => {
      const input = root.querySelector("#exQ");
      const list = root.querySelector("#exList");
      const show = () => {
        const words = input.value.trim().toLocaleLowerCase("tr-TR").split(/\s+/).filter(Boolean);
        const all = state.exercises.list;
        results = (words.length ? all.filter((x) => words.every((w) => x.l.includes(w))) : all.filter((x) => x.tr)).slice(0, 60);
        const q = input.value.trim();
        list.innerHTML =
          results.map((x, i) => `<li><button class="pick" data-i="${i}">
            ${imgUrl(x, 0) ? `<img class="ex-thumb" src="${esc(imgUrl(x, 0))}" alt="" loading="lazy" />` : `<span class="ex-thumb"></span>`}
            <span class="name">${esc(exName(x))}<span class="sub">${esc([x.tr ? x.n : "", x.m.join(", "), x.e].filter(Boolean).join(" · "))}</span></span></button></li>`).join("") +
          (q ? `<li><button class="pick" data-custom="1"><span class="name">✎ "${esc(q)}" adıyla ekle (görselsiz)</span></button></li>` : "");
      };
      input.addEventListener("input", show);
      list.addEventListener("click", (ev) => {
        const b = ev.target.closest("button.pick");
        if (!b) return;
        if (b.dataset.custom) {
          editing.items.push({ kind: "strength", ex: null, name: input.value.trim(), sets: 3, reps: 12, kg: 0 });
        } else {
          const x = results[Number(b.dataset.i)];
          editing.items.push({ kind: "strength", ex: x.i, name: exName(x), sets: 3, reps: 12, kg: 0 });
        }
        showEditor();
      });
      show();
      setTimeout(() => input.focus(), 200);
    },
    onClose: () => {},
  });
}

// ---------- programsız kardiyo ----------

/** date: varsayılan gün (bugün ya da dinlenme gününden gelinen gün) */
function openQuickCardio(date = todayISO()) {
  openModal({
    title: "Kardiyo kaydet",
    html: `
      <form class="form" id="qcForm">
        <label>Gün<input class="inp" type="date" name="date" value="${date}" max="${todayISO()}" required /></label>
        <div class="seg" style="margin:0">${Object.entries(MACHINES).map(([k, l], i) => `<button type="button" data-m="${k}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div>
        <div class="row"><label>Dakika<input class="inp" name="minutes" inputmode="decimal" value="30" /></label>
          <label class="bant">Hız km/s<input class="inp" name="speed" inputmode="decimal" value="5,5" /></label>
          <label class="bant">Eğim %<input class="inp" name="incline" inputmode="decimal" value="5" /></label>
          <label class="bis" hidden>Zorluk<select class="inp" name="level">${Object.entries(BIKE_LEVEL).map(([k, l]) => `<option value="${k}" ${k === "orta" ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <p class="sheet-total" id="qcTotal"></p>
        <button class="btn primary" type="submit">Kaydet</button>
      </form>`,
    onMount: async (root) => {
      const f = root.querySelector("#qcForm");
      const kg = (await weightAt(date)) || 70;
      let machine = "bant";
      const item = () => ({ kind: "cardio", machine, minutes: num(f.minutes.value), speed: num(f.speed.value), incline: num(f.incline.value), level: f.level.value, done: true });
      const upd = () => (root.querySelector("#qcTotal").textContent = `+${fmtNum(cardioKcal(item(), kg))} kcal${machine === "bant" && num(f.speed.value) > WALK_MAX_KMH ? " (koşu)" : ""}`);
      f.addEventListener("input", upd);
      f.addEventListener("click", (ev) => {
        const m = ev.target.dataset.m;
        if (!m) return;
        machine = m;
        f.querySelectorAll("[data-m]").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
        f.querySelectorAll(".bant").forEach((l) => (l.hidden = m !== "bant"));
        f.querySelector(".bis").hidden = m !== "bisiklet";
        upd();
      });
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const it = item();
        if (!(it.minutes > 0)) return toast("Dakikayı gir");
        const when = f.elements.date.value || date;
        if (when > todayISO()) return toast("İleri bir gün seçilemez");
        const kcal = cardioKcal(it, (await weightAt(when)) || kg);
        await db.saveWorkout({ date: when, name: MACHINES[machine], items: [it], minutes: Math.round(it.minutes), kcal, finishedAt: Date.now() });
        closeModal();
        toast(`Kardiyo kaydedildi: ${fmtNum(kcal)} kcal (7 güne yayılır)`);
        render();
      });
      upd();
    },
  });
}

// ---------- olaylar ----------

export function bindSport() {
  const box = $("#sportBody");
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const ds = t.dataset;
    if (ds.weekOffset != null) {
      state.sportWeek = Number(ds.weekOffset);
      return render();
    }
    if (ds.newDay) return openEditor(null);
    if (ds.program) return openProgram();
    if (ds.editDay) return openEditor((await db.allProgram()).find((d) => d.id === ds.editDay));
    if (ds.doneDay) return openCheck({ day: (await db.allProgram()).find((d) => d.id === ds.doneDay), date: ds.date || todayISO() });
    if (ds.woDetail) return openDoneDetail(ds.woDetail);
    if (ds.exinfo) return openExerciseInfo(ds.exinfo);
    if (ds.quick) return openQuickCardio();
    if (ds.dayInfo) return openDayInfo(ds.dayInfo, ds.date || todayISO());
    if (ds.addFor) return openAddFor(ds.addFor);
  });
}
