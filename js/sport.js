// Spor: kullanıcının kendi programı (gün → hareketler + kardiyo), hareket seçici (free-exercise-db görselleri),
// antrenman modu (set tikleri, dinlenme sayacı, ekran açık), yakılan net kalori o günün hedefine eklenir.
import * as db from "./db.js";
import { $, esc, state, todayISO, fmtShort, fmtNum, fmtKg, parseNum, toast, render, openModal, closeModal, loadExercises, weightAt } from "./core.js";
import { treadmillKcal, metKcal, MET, strengthMinutes, WALK_MAX_KMH } from "./goal.js";

const MACHINES = { bant: "Koşu bandı", bisiklet: "Bisiklet" };
const BIKE_LEVEL = { hafif: "Hafif", orta: "Orta", zor: "Zor" };
const DEFAULT_REST = 90;

let editing = null; // düzenlenen gün
let restTimer = null;
let clockTimer = null;
let wakeLock = null;

const imgUrl = (ex, i) => (ex?.img?.[i] ? state.exercises.imgBase + ex.img[i] : null);
const exName = (ex) => ex?.tr || ex?.n || "";
const num = (v, d = 0) => {
  const n = parseNum(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

// ---------- kalori ----------

function cardioKcal(it, kg) {
  if (it.machine === "bisiklet") return metKcal(MET.bisiklet[it.level || "orta"], it.minutes, kg);
  return treadmillKcal({ speedKmh: it.speed, inclinePct: it.incline, minutes: it.minutes, kg });
}

/** items: program kalemleri ya da antrenmanda yapılanlar. Döner { kcal, minutes, sets } */
function estimate(items, kg, { doneOnly = false } = {}) {
  let kcal = 0, minutes = 0, sets = 0, restSum = 0;
  for (const it of items) {
    if (it.kind === "cardio") {
      if (doneOnly && !it.done) continue;
      kcal += cardioKcal(it, kg);
      minutes += Number(it.minutes) || 0;
    } else {
      const n = doneOnly ? (it.log ?? []).filter((s) => s.done).length : Number(it.sets) || 0;
      sets += n;
      restSum += n * (Number(it.restSec) || DEFAULT_REST);
    }
  }
  if (sets) {
    const sm = strengthMinutes(sets, restSum / sets);
    minutes += sm;
    kcal += metKcal(MET.agirlik.normal, sm, kg);
  }
  return { kcal: Math.round(kcal), minutes: Math.round(minutes), sets };
}

function itemSummary(it) {
  if (it.kind === "cardio") {
    const m = MACHINES[it.machine] ?? it.machine;
    return it.machine === "bisiklet"
      ? `${m} · ${fmtNum(it.minutes)} dk · ${BIKE_LEVEL[it.level || "orta"]}`
      : `${m} · ${fmtNum(it.minutes)} dk · ${fmtKg(it.speed)} km/s · %${fmtNum(it.incline)} eğim`;
  }
  return `${it.name} · ${it.sets}×${it.reps}${it.kg ? ` · ${fmtKg(it.kg, it.kg % 1 ? 1 : 0)} kg` : ""}`;
}

// ---------- ana görünüm ----------

export async function renderSport() {
  const box = $("#sportBody");
  if (!state.workout) {
    const saved = await db.getSetting("activeWorkout", null);
    if (saved) state.workout = saved;
  }
  try {
    await loadExercises();
  } catch {
    state.exercises ??= { imgBase: "", list: [], byId: new Map() };
  }
  if (state.workout) return renderWorkout(box);

  const [program, workouts, kg] = await Promise.all([db.allProgram(), db.allWorkouts(), weightAt(todayISO())]);
  const w = kg || 70;
  const days = program.map((d) => {
    const est = estimate(d.items, w);
    const thumbs = d.items
      .filter((it) => it.kind !== "cardio" && it.ex)
      .slice(0, 5)
      .map((it) => {
        const u = imgUrl(state.exercises.byId.get(it.ex), 0);
        return u ? `<img class="ex-thumb" src="${esc(u)}" alt="" loading="lazy" />` : "";
      }).join("");
    return `<div class="card prog-day">
      <div class="prog-head"><h3>${esc(d.name)}</h3><span class="small muted">~${fmtNum(est.minutes)} dk · ~${fmtNum(est.kcal)} kcal</span></div>
      ${thumbs ? `<div style="display:flex;gap:6px;padding:0 16px 6px">${thumbs}</div>` : ""}
      <div class="prog-items">${d.items.map((it) => `<div>${it.kind === "cardio" ? "🏃" : "🏋"} ${esc(itemSummary(it))}</div>`).join("") || "<div>Hareket yok</div>"}</div>
      <div class="prog-foot"><button class="btn" data-edit-day="${d.id}">Düzenle</button><button class="btn primary" data-start-day="${d.id}" ${d.items.length ? "" : "disabled"}>Başla</button></div>
    </div>`;
  }).join("");

  const hist = [...workouts].reverse().slice(0, 12).map((x) => `<div class="hist-row"><span>${esc(fmtShort(x.date))} · ${esc(x.name)}</span>
    <span>${fmtNum(x.minutes)} dk · <b>+${fmtNum(x.kcal)}</b> kcal <button class="linkbtn" data-del-wo="${x.id}" style="color:var(--bad);margin-left:6px">sil</button></span></div>`).join("");

  box.innerHTML = `
    ${program.length ? "" : `<div class="note info-note"><span class="ico">🏋</span><div class="note-body">Programını kendin oluştur: her antrenman günü için hareketleri (set × tekrar × kg) ve kardiyoyu (dakika, hız, eğim) gir.
      Antrenmanda setleri tikle; bitince yaktığın kalori o günün hedefine eklenir.</div></div>`}
    ${days}
    <button class="btn primary" data-new-day="1" style="width:100%;margin-bottom:10px">＋ Antrenman günü ekle</button>
    <button class="btn" data-quick="1" style="width:100%">🏃 Programsız kardiyo kaydet</button>
    ${hist ? `<h3 class="section-title">Geçmiş</h3><div class="card" style="padding:6px 14px">${hist}</div>` : ""}
    <p class="small muted" style="margin-top:12px">Kalori net hesaplanır (dinlenirken zaten harcadığın çıkarılır): koşu bandı ACSM denklemi, bisiklet ve ağırlık Compendium MET değerleri.
      Günlük adımın hedefte zaten var; koşu bandında telefon cebinde değilse çift sayılmaz.
      Hareket görselleri: free-exercise-db (serbest lisans).</p>`;
}

// ---------- gün düzenleyici ----------

function openEditor(day) {
  editing = day ? structuredClone(day) : { name: "", items: [] };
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
              ? `<label style="grid-column:span 3">Zorluk<select class="inp" data-f="level">${Object.entries(BIKE_LEVEL).map(([k, l]) => `<option value="${k}" ${it.level === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>`
              : `<label>Hız km/s<input class="inp" data-f="speed" inputmode="decimal" value="${it.speed != null ? String(it.speed).replace(".", ",") : ""}" /></label>
                 <label>Eğim %<input class="inp" data-f="incline" inputmode="decimal" value="${it.incline ?? ""}" /></label><span></span>`}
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
          <label>Dinlen. sn<input class="inp" data-f="restSec" inputmode="numeric" value="${it.restSec ?? DEFAULT_REST}" /></label>
        </div>
        <div class="ex-prev" data-prev-box="${i}"></div>
      </div>
      <button type="button" class="del" data-rm="${i}" aria-label="Kaldır">✕</button>
    </div>`;
  }).join("");

  openModal({
    title: d.id ? "Günü düzenle" : "Yeni antrenman günü",
    full: true,
    html: `
      <form class="form" id="dayForm">
        <label>Gün adı<input class="inp" name="name" value="${esc(d.name)}" placeholder="ör. Pazartesi: bacak + koşu bandı" required /></label>
        <div id="dayItems">${rows || `<p class="small muted">Henüz hareket yok.</p>`}</div>
        <div class="row"><button type="button" class="btn" data-add-ex="1" style="flex:1">＋ Hareket</button><button type="button" class="btn" data-add-cardio="1" style="flex:1">＋ Kardiyo</button></div>
        <button class="btn primary" type="submit">Kaydet</button>
        ${d.id ? `<button type="button" class="btn danger" data-del-day="1">Bu günü sil</button>` : ""}
      </form>`,
    onMount: (root) => {
      const form = root.querySelector("#dayForm");
      const sync = () => {
        editing.name = form.name.value;
        root.querySelectorAll(".edit-item").forEach((row) => {
          const it = editing.items[Number(row.dataset.i)];
          row.querySelectorAll("[data-f]").forEach((inp) => {
            const f = inp.dataset.f;
            it[f] = f === "level" ? inp.value : num(inp.value, f === "restSec" ? DEFAULT_REST : 0);
          });
        });
      };
      form.addEventListener("click", async (ev) => {
        const t = ev.target;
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
          await db.deleteProgramDay(editing.id);
          editing = null;
          closeModal();
          render();
        }
      });
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        sync();
        if (!editing.name.trim()) return toast("Güne bir ad ver");
        const bad = editing.items.find((it) => (it.kind === "cardio" ? !(it.minutes > 0) || (it.machine === "bant" && !(it.speed > 0)) : !(it.sets > 0 && it.reps > 0)));
        if (bad) return toast(bad.kind === "cardio" ? "Kardiyoda dakika ve hızı gir" : `${bad.name}: set ve tekrar gir`);
        if (!editing.id) editing.order = (await db.allProgram()).length;
        await db.saveProgramDay(editing);
        prefetchImages(editing.items);
        editing = null;
        closeModal();
        toast("Program kaydedildi");
        render();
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
          editing.items.push({ kind: "strength", ex: null, name: input.value.trim(), sets: 3, reps: 12, kg: 0, restSec: DEFAULT_REST });
        } else {
          const x = results[Number(b.dataset.i)];
          editing.items.push({ kind: "strength", ex: x.i, name: exName(x), sets: 3, reps: 12, kg: 0, restSec: DEFAULT_REST });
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

function openQuickCardio() {
  openModal({
    title: "Kardiyo kaydet",
    html: `
      <form class="form" id="qcForm">
        <div class="seg" style="margin:0">${Object.entries(MACHINES).map(([k, l], i) => `<button type="button" data-m="${k}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div>
        <div class="row"><label>Dakika<input class="inp" name="minutes" inputmode="decimal" value="30" /></label>
          <label class="bant">Hız km/s<input class="inp" name="speed" inputmode="decimal" value="5,5" /></label>
          <label class="bant">Eğim %<input class="inp" name="incline" inputmode="decimal" value="5" /></label>
          <label class="bis" hidden>Zorluk<select class="inp" name="level">${Object.entries(BIKE_LEVEL).map(([k, l]) => `<option value="${k}" ${k === "orta" ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <p class="sheet-total" id="qcTotal"></p>
        <button class="btn primary" type="submit">Kaydet (${esc(fmtShort(todayISO()))})</button>
      </form>`,
    onMount: async (root) => {
      const f = root.querySelector("#qcForm");
      const kg = (await weightAt(todayISO())) || 70;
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
        const kcal = cardioKcal(it, kg);
        await db.saveWorkout({ date: todayISO(), name: MACHINES[machine], items: [it], minutes: Math.round(it.minutes), kcal, finishedAt: Date.now() });
        closeModal();
        toast(`+${fmtNum(kcal)} kcal bugünün hedefine eklendi`);
        render();
      });
      upd();
    },
  });
}

// ---------- antrenman modu ----------

async function lastLogFor(it) {
  const all = (await db.allWorkouts()).reverse();
  for (const w of all) {
    const prev = w.items?.find((x) => x.kind !== "cardio" && ((it.ex && x.ex === it.ex) || x.name === it.name) && x.log?.some((s) => s.done));
    if (prev) return { date: w.date, sets: prev.log.filter((s) => s.done) };
  }
  return null;
}

async function startWorkout(dayId) {
  const day = (await db.allProgram()).find((d) => d.id === dayId);
  if (!day) return;
  const items = [];
  for (const it of day.items) {
    if (it.kind === "cardio") items.push({ ...it, done: false });
    else {
      const last = await lastLogFor(it);
      items.push({
        ...it,
        last: last ? `${fmtShort(last.date)}: ${last.sets.map((s) => `${s.reps}×${fmtKg(s.kg, s.kg % 1 ? 1 : 0)}`).join(", ")}` : null,
        log: Array.from({ length: it.sets }, () => ({ reps: it.reps, kg: it.kg, done: false })),
      });
    }
  }
  state.workout = { dayId, name: day.name, date: todayISO(), startedAt: Date.now(), items };
  await saveActive();
  prefetchImages(day.items);
  render();
}

const saveActive = () => db.setSetting("activeWorkout", state.workout);

async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator && !wakeLock && document.visibilityState === "visible") {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => (wakeLock = null));
    }
  } catch { /* desteklenmiyor */ }
}
function releaseWakeLock() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function renderWorkout(box) {
  const wo = state.workout;
  const kg = (await weightAt(wo.date)) || 70;
  const cards = wo.items.map((it, i) => {
    if (it.kind === "cardio") {
      return `<div class="card wo-card" data-i="${i}">
        <h4>🏃 ${esc(MACHINES[it.machine])}</h4>
        <div class="wo-target">Hedef: ${esc(itemSummary(it))}</div>
        <div class="set-row" style="grid-template-columns:1fr 1fr 1fr 44px">
          <input class="inp" data-cf="minutes" inputmode="decimal" value="${it.minutes}" aria-label="Dakika" />
          ${it.machine === "bisiklet"
            ? `<select class="inp" data-cf="level" style="grid-column:span 2">${Object.entries(BIKE_LEVEL).map(([k, l]) => `<option value="${k}" ${it.level === k ? "selected" : ""}>${l}</option>`).join("")}</select>`
            : `<input class="inp" data-cf="speed" inputmode="decimal" value="${String(it.speed).replace(".", ",")}" aria-label="Hız" />
               <input class="inp" data-cf="incline" inputmode="decimal" value="${it.incline}" aria-label="Eğim" />`}
          <button class="ok" data-cdone="${i}" aria-label="Tamam">✓</button>
        </div>
        <div class="small muted" style="margin-top:4px">dk · ${it.machine === "bisiklet" ? "zorluk" : "km/s · eğim %"} — <span data-ckcal="${i}">${fmtNum(cardioKcal(it, kg))}</span> kcal</div>
      </div>`;
    }
    const ex = state.exercises.byId.get(it.ex);
    return `<div class="card wo-card" data-i="${i}">
      ${ex ? animHtml(ex) : ""}
      <h4>${esc(it.name)}</h4>
      <div class="wo-target">Hedef: ${it.sets}×${it.reps}${it.kg ? ` · ${fmtKg(it.kg, it.kg % 1 ? 1 : 0)} kg` : ""} · dinlenme ${it.restSec || DEFAULT_REST} sn${it.last ? `<br>Geçen sefer ${esc(it.last)}` : ""}</div>
      <div class="set-row small muted" style="margin-top:6px"><span></span><span class="center">tekrar</span><span class="center">kg</span><span></span></div>
      ${it.log.map((s, j) => `<div class="set-row ${s.done ? "done" : ""}" data-set="${i}:${j}">
        <span class="sn">${j + 1}</span>
        <input class="inp" data-sf="reps" inputmode="numeric" value="${s.reps}" />
        <input class="inp" data-sf="kg" inputmode="decimal" value="${String(s.kg ?? 0).replace(".", ",")}" />
        <button class="ok" data-sdone="${i}:${j}" aria-label="Set ${j + 1} tamam">✓</button>
      </div>`).join("")}
      <button class="linkbtn" data-addset="${i}" style="margin-top:8px">＋ set</button>
    </div>`;
  }).join("");

  box.innerHTML = `
    <div class="wo-top"><div><div class="small muted">${esc(wo.name)}</div><div class="clock" id="woClock">0:00</div></div>
      <div style="display:flex;gap:8px"><button class="btn danger" data-wo-cancel="1">Vazgeç</button><button class="btn primary" data-wo-finish="1">Bitir</button></div></div>
    <div class="rest-bar" id="restBar" hidden><span id="restText">Dinlenme</span><span><button data-rest="30">+30 sn</button> <button data-rest="skip">Geç</button></span></div>
    ${cards}
    <p class="small muted center" id="woEst"></p>`;
  wo.items.forEach((it, i) => {
    if (it.kind === "cardio" && it.done) box.querySelector(`[data-cdone="${i}"]`)?.closest(".set-row").classList.add("done");
  });
  updateEst(kg);
  clearInterval(clockTimer);
  const tick = () => {
    const el = $("#woClock");
    if (!el || !state.workout) return clearInterval(clockTimer);
    el.textContent = mmss((Date.now() - state.workout.startedAt) / 1000);
  };
  tick();
  clockTimer = setInterval(tick, 1000);
  requestWakeLock();
}

function updateEst(kg) {
  const el = $("#woEst");
  if (!el || !state.workout) return;
  const e = estimate(state.workout.items, kg, { doneOnly: true });
  el.textContent = `Şu ana kadar: ${e.sets} set${e.kcal ? ` · ~${fmtNum(e.kcal)} kcal` : ""}`;
}

function startRest(sec) {
  clearInterval(restTimer);
  const bar = $("#restBar");
  if (!bar) return;
  let end = Date.now() + sec * 1000;
  bar.hidden = false;
  const tick = () => {
    const left = Math.round((end - Date.now()) / 1000);
    const t = $("#restText");
    if (!t) return clearInterval(restTimer);
    if (left <= 0) {
      t.textContent = "Dinlenme bitti — sıradaki set!";
      navigator.vibrate?.([200, 100, 200]);
      clearInterval(restTimer);
      setTimeout(() => ($("#restBar") && ($("#restBar").hidden = true)), 4000);
      return;
    }
    t.textContent = `Dinlenme ${mmss(left)}`;
  };
  startRest.add = (s) => (end += s * 1000);
  tick();
  restTimer = setInterval(tick, 500);
}

async function finishWorkout() {
  const wo = state.workout;
  const kg = (await weightAt(wo.date)) || 70;
  const e = estimate(wo.items, kg, { doneOnly: true });
  if (!e.sets && !wo.items.some((it) => it.kind === "cardio" && it.done)) {
    if (!confirm("Hiç set ya da kardiyo tiklenmedi. Yine de bitirilsin mi? (kaydedilmez)")) return;
    return endWorkout();
  }
  const elapsed = Math.round((Date.now() - wo.startedAt) / 60000);
  await db.saveWorkout({
    date: wo.date, dayId: wo.dayId, name: wo.name, startedAt: wo.startedAt, finishedAt: Date.now(),
    minutes: e.minutes || elapsed, kcal: e.kcal,
    items: wo.items.map(({ last, ...it }) => it),
  });
  toast(`Antrenman kaydedildi: +${fmtNum(e.kcal)} kcal hedefe eklendi`, 3500);
  await endWorkout();
}

async function endWorkout() {
  state.workout = null;
  clearInterval(clockTimer);
  clearInterval(restTimer);
  releaseWakeLock();
  await db.setSetting("activeWorkout", null);
  render();
}

// ---------- olaylar ----------

export function bindSport() {
  const box = $("#sportBody");
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const ds = t.dataset;
    if (ds.newDay) return openEditor(null);
    if (ds.editDay) return openEditor((await db.allProgram()).find((d) => d.id === ds.editDay));
    if (ds.startDay) return startWorkout(ds.startDay);
    if (ds.quick) return openQuickCardio();
    if (ds.delWo) {
      if (!confirm("Bu antrenman kaydı silinsin mi? (kalorisi hedeften düşer)")) return;
      await db.deleteWorkout(ds.delWo);
      return render();
    }
    const wo = state.workout;
    if (!wo) return;
    if (ds.woFinish) return finishWorkout();
    if (ds.woCancel) {
      if (confirm("Antrenman kaydedilmeden kapatılsın mı?")) endWorkout();
      return;
    }
    if (ds.rest) {
      if (ds.rest === "skip") {
        clearInterval(restTimer);
        $("#restBar").hidden = true;
      } else startRest.add?.(30);
      return;
    }
    if (ds.sdone) {
      const [i, j] = ds.sdone.split(":").map(Number);
      const s = wo.items[i].log[j];
      s.done = !s.done;
      t.closest(".set-row").classList.toggle("done", s.done);
      if (s.done) startRest(wo.items[i].restSec || DEFAULT_REST);
      await saveActive();
      return updateEst((await weightAt(wo.date)) || 70);
    }
    if (ds.cdone) {
      const it = wo.items[Number(ds.cdone)];
      it.done = !it.done;
      t.closest(".set-row").classList.toggle("done", it.done);
      await saveActive();
      return updateEst((await weightAt(wo.date)) || 70);
    }
    if (ds.addset) {
      const it = wo.items[Number(ds.addset)];
      const prev = it.log[it.log.length - 1] ?? { reps: it.reps, kg: it.kg };
      it.log.push({ reps: prev.reps, kg: prev.kg, done: false });
      await saveActive();
      return render();
    }
  });
  box.addEventListener("input", async (ev) => {
    const wo = state.workout;
    const inp = ev.target;
    if (!wo) return;
    if (inp.dataset.sf) {
      const [i, j] = inp.closest("[data-set]").dataset.set.split(":").map(Number);
      wo.items[i].log[j][inp.dataset.sf] = num(inp.value);
    } else if (inp.dataset.cf) {
      const i = Number(inp.closest("[data-i]").dataset.i);
      const it = wo.items[i];
      it[inp.dataset.cf] = inp.dataset.cf === "level" ? inp.value : num(inp.value);
      const kg = (await weightAt(wo.date)) || 70;
      const k = box.querySelector(`[data-ckcal="${i}"]`);
      if (k) k.textContent = fmtNum(cardioKcal(it, kg));
    } else return;
    saveActive();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.workout && state.view === "sport") requestWakeLock();
  });
}
