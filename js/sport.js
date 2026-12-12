// Spor: kullanıcının kendi programı (gün → hareketler + kardiyo), hareket seçici (free-exercise-db görselleri).
// Antrenman modu yok: programdaki güne "Yaptım" tiki atılır, istersen ayrıntıdan yapılmayan hareket çıkarılır /
// kardiyo dakikası değiştirilir. Yakılan net kalori son 7 güne yayılarak hedefe eklenir (core.js exerciseFor).
import * as db from "./db.js";
import {
  $, esc, state, todayISO, fmtShort, fmtLong, fmtNum, fmtKg, parseNum, toast, render, openModal, closeModal, loadExercises,
  weightAt, exerciseFor, EXERCISE_DAYS,
} from "./core.js";
import { treadmillKcal, metKcal, MET, strengthMinutes, WALK_MAX_KMH } from "./goal.js";

const MACHINES = { bant: "Koşu bandı", bisiklet: "Bisiklet" };
const BIKE_LEVEL = { hafif: "Hafif", orta: "Orta", zor: "Zor" };
const DEFAULT_REST = 90;

let editing = null; // düzenlenen gün
let prefetched = false;

const imgUrl = (ex, i) => (ex?.img?.[i] ? state.exercises.imgBase + ex.img[i] : null);
const exName = (ex) => ex?.tr || ex?.n || "";
const num = (v, d = 0) => {
  const n = parseNum(v);
  return Number.isFinite(n) && n >= 0 ? n : d;
};
/** Tiklerin yazılacağı gün: üstteki tarih (ileri tarihse bugün) */
const logDate = () => (state.date > todayISO() ? todayISO() : state.date);

// ---------- kalori ----------

function cardioKcal(it, kg) {
  if (it.machine === "bisiklet") return metKcal(MET.bisiklet[it.level || "orta"], it.minutes, kg);
  return treadmillKcal({ speedKmh: it.speed, inclinePct: it.incline, minutes: it.minutes, kg });
}

/** items: program kalemleri ya da yapılanlar (skip: true olanlar sayılmaz). Döner { kcal, minutes, sets } */
function estimate(items, kg) {
  let kcal = 0, minutes = 0, sets = 0, restSum = 0;
  for (const it of items) {
    if (it.skip) continue;
    if (it.kind === "cardio") {
      kcal += cardioKcal(it, kg);
      minutes += Number(it.minutes) || 0;
    } else {
      const n = Number(it.sets) || 0;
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
  try {
    await loadExercises();
  } catch {
    state.exercises ??= { imgBase: "", list: [], byId: new Map() };
  }
  // eski antrenman modundan kalan yarım kayıt
  if (await db.getSetting("activeWorkout", null)) db.setSetting("activeWorkout", null);

  const date = logDate();
  const [program, workouts, dayWos, kg, ex] = await Promise.all([
    db.allProgram(), db.allWorkouts(), db.workoutsFor(date), weightAt(date), exerciseFor(date),
  ]);
  const w = kg || 70;
  if (!prefetched && program.length) {
    prefetched = true;
    prefetchImages(program.flatMap((d) => d.items));
  }

  const days = program.map((d) => {
    const done = dayWos.find((x) => x.dayId === d.id);
    const items = done?.items ?? d.items;
    const est = estimate(d.items, w);
    const rows = items.map((it, i) => {
      const exo = it.kind === "cardio" ? null : state.exercises.byId.get(it.ex);
      const u = imgUrl(exo, 0);
      return `<button type="button" class="${it.skip ? "skipped" : ""}" ${exo ? `data-exinfo="${d.id}:${i}"` : ""}>
        ${u ? `<img class="ex-thumb" src="${esc(u)}" alt="" loading="lazy" />` : `<span>${it.kind === "cardio" ? "🏃" : "🏋"}</span>`}
        <span>${esc(itemSummary(it))}</span>${exo ? `<span class="info">nasıl?</span>` : ""}</button>`;
    }).join("");
    return `<div class="card prog-day ${done ? "done" : ""}">
      <div class="prog-head"><h3>${esc(d.name)}</h3><span class="small muted">~${fmtNum(est.minutes)} dk · ~${fmtNum(est.kcal)} kcal</span></div>
      ${done ? `<div class="done-line">✓ ${esc(fmtShort(date))} yapıldı · ${fmtNum(done.kcal)} kcal <button class="linkbtn" data-wo-detail="${done.id}">ayrıntı</button></div>` : ""}
      <div class="prog-items">${rows || "<div>Hareket yok</div>"}</div>
      <div class="prog-foot"><button class="btn" data-edit-day="${d.id}">Düzenle</button>
        <button class="btn done-btn ${done ? "on" : ""}" data-done-day="${d.id}" ${d.items.length ? "" : "disabled"}>${done ? "✓ Yaptım" : "Yaptım"}</button></div>
    </div>`;
  }).join("");

  const hist = [...workouts].reverse().slice(0, 12).map((x) => `<div class="hist-row"><span>${esc(fmtShort(x.date))} · ${esc(x.name)}</span>
    <span>${fmtNum(x.minutes)} dk · <b>${fmtNum(x.kcal)}</b> kcal <button class="linkbtn" data-del-wo="${x.id}" style="color:var(--bad);margin-left:6px">sil</button></span></div>`).join("");

  box.innerHTML = `
    <div class="card week-card">
      <div class="wnum">${fmtNum(ex.days)}<span class="small muted" style="font-weight:500"> gün</span></div>
      <div class="small">Son ${EXERCISE_DAYS} günde spor · <b>${fmtNum(ex.week)} kcal</b><br>
        <span class="muted">Hedefine her gün <b>+${fmtNum(ex.avg)} kcal</b> eklenir (toplamın 1/${EXERCISE_DAYS}'si).</span></div>
    </div>
    ${program.length ? `<p class="small muted" style="margin:0 2px 10px">Tikler <b>${esc(fmtLong(date))}</b> için. Başka bir günü işaretlemek için üstten tarihi değiştir.</p>`
      : `<div class="note info-note"><span class="ico">🏋</span><div class="note-body">Programını kendin oluştur: her antrenman günü için hareketleri (set × tekrar × kg) ve kardiyoyu (dakika, hız, eğim) gir.
      Yaptığın gün "Yaptım"a dokun; yaktığın kalori son 7 güne yayılarak hedefine eklenir.</div></div>`}
    ${days}
    <button class="btn primary" data-new-day="1" style="width:100%;margin-bottom:10px">＋ Antrenman günü ekle</button>
    <button class="btn" data-quick="1" style="width:100%">🏃 Programsız kardiyo kaydet</button>
    ${hist ? `<h3 class="section-title">Geçmiş</h3><div class="card" style="padding:6px 14px">${hist}</div>` : ""}
    <p class="small muted" style="margin-top:12px">Kalori net hesaplanır (dinlenirken zaten harcadığın çıkarılır): koşu bandı ACSM denklemi, bisiklet ve ağırlık Compendium MET değerleri.
      Günlük adımın hedefte zaten var; koşu bandında telefon cebinde değilse çift sayılmaz.
      Hareket görselleri: free-exercise-db (serbest lisans).</p>`;
}

// ---------- tik: "Yaptım" ----------

async function toggleDone(dayId) {
  const date = logDate();
  const existing = (await db.workoutsFor(date)).find((x) => x.dayId === dayId);
  if (existing) {
    await db.deleteWorkout(existing.id);
    render();
    return toast("Tik kaldırıldı", 5000, { label: "Geri al", fn: async () => {
      await db.saveWorkout(existing);
      render();
    } });
  }
  const day = (await db.allProgram()).find((d) => d.id === dayId);
  if (!day?.items.length) return;
  const kg = (await weightAt(date)) || 70;
  const items = day.items.map((it) => ({ ...it }));
  const e = estimate(items, kg);
  await db.saveWorkout({ date, dayId, name: day.name, items, minutes: e.minutes, kcal: e.kcal, finishedAt: Date.now() });
  render();
  toast(`${day.name}: ${fmtNum(e.kcal)} kcal · hedefe günde +${fmtNum(Math.round(e.kcal / EXERCISE_DAYS))}`);
}

/** Yapılanı düzelt: yapılmayan hareketi çıkar, kardiyo dakikasını değiştir */
async function openDoneDetail(woId) {
  const wo = (await db.allWorkouts()).find((x) => x.id === woId);
  if (!wo) return;
  const items = structuredClone(wo.items ?? []);
  const kg = (await weightAt(wo.date)) || 70;
  openModal({
    title: `${wo.name} · ${fmtShort(wo.date)}`,
    html: `
      <form class="form" id="doneForm">
        <p class="small muted" style="margin:0">Yapmadığın hareketin tikini kaldır; kardiyoda süre farklıysa düzelt.</p>
        <div>${items.map((it, i) => `<div class="chk-row">
          <input type="checkbox" data-ci="${i}" ${it.skip ? "" : "checked"} />
          <span class="grow">${it.kind === "cardio" ? "🏃" : "🏋"} ${esc(it.kind === "cardio" ? MACHINES[it.machine] ?? it.machine : it.name)}
            <span class="small muted">${esc(it.kind === "cardio" ? "" : `${it.sets}×${it.reps}${it.kg ? ` · ${fmtKg(it.kg, it.kg % 1 ? 1 : 0)} kg` : ""}`)}</span></span>
          ${it.kind === "cardio" ? `<input class="inp" data-cm="${i}" inputmode="decimal" value="${fmtNum(it.minutes)}" aria-label="Dakika" /> dk` : ""}
        </div>`).join("")}</div>
        <p class="sheet-total" id="doneTotal"></p>
        <button class="btn primary" type="submit">Kaydet</button>
        <button class="btn danger" type="button" data-undo="1">Tiki kaldır</button>
      </form>`,
    onMount: (root) => {
      const f = root.querySelector("#doneForm");
      const read = () => {
        f.querySelectorAll("[data-ci]").forEach((c) => (items[Number(c.dataset.ci)].skip = !c.checked));
        f.querySelectorAll("[data-cm]").forEach((c) => (items[Number(c.dataset.cm)].minutes = num(c.value)));
        return estimate(items, kg);
      };
      const upd = () => (root.querySelector("#doneTotal").textContent = `${fmtNum(read().kcal)} kcal`);
      f.addEventListener("input", upd);
      f.addEventListener("change", upd);
      f.addEventListener("click", async (ev) => {
        if (!ev.target.dataset.undo) return;
        await db.deleteWorkout(wo.id);
        closeModal();
        toast("Tik kaldırıldı");
        render();
      });
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const e = read();
        if (items.every((it) => it.skip)) return toast("Hiçbiri yapılmadıysa \"Tiki kaldır\"a bas");
        await db.saveWorkout({ ...wo, items, kcal: e.kcal, minutes: e.minutes });
        closeModal();
        toast(`Güncellendi: ${fmtNum(e.kcal)} kcal`);
        render();
      });
      upd();
    },
  });
}

/** Hareketin nasıl yapıldığı: 2 kare animasyon + kaslar + ekipman + programdaki hedef */
async function openExerciseInfo(key) {
  const [dayId, i] = key.split(":");
  const date = logDate();
  const done = (await db.workoutsFor(date)).find((x) => x.dayId === dayId);
  const day = (await db.allProgram()).find((d) => d.id === dayId);
  const it = (done?.items ?? day?.items)?.[Number(i)];
  const ex = it && state.exercises.byId.get(it.ex);
  if (!ex) return;
  openModal({
    title: exName(ex),
    html: `${animHtml(ex)}
      <div class="kv" style="margin-top:10px">
        ${ex.m?.length ? `<span>Çalışan bölge</span><span>${esc(ex.m.join(", "))}</span>` : ""}
        ${ex.e ? `<span>Ekipman</span><span>${esc(ex.e)}</span>` : ""}
        <span>Programın</span><span>${esc(`${it.sets}×${it.reps}${it.kg ? ` · ${fmtKg(it.kg, it.kg % 1 ? 1 : 0)} kg` : ""}`)} · dinlenme ${fmtNum(it.restSec || DEFAULT_REST)} sn</span>
      </div>
      ${ex.a ? `<p class="small muted">${esc(ex.a)}</p>` : ""}
      ${ex.tr && ex.n !== ex.tr ? `<p class="small muted" style="margin:0">İngilizce adı: ${esc(ex.n)} (salonda ya da videoda aramak için)</p>` : ""}`,
  });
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
        <button class="btn primary" type="submit">Kaydet (${esc(fmtShort(logDate()))})</button>
      </form>`,
    onMount: async (root) => {
      const f = root.querySelector("#qcForm");
      const date = logDate();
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
        const kcal = cardioKcal(it, kg);
        await db.saveWorkout({ date, name: MACHINES[machine], items: [it], minutes: Math.round(it.minutes), kcal, finishedAt: Date.now() });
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
    if (ds.newDay) return openEditor(null);
    if (ds.editDay) return openEditor((await db.allProgram()).find((d) => d.id === ds.editDay));
    if (ds.doneDay) return toggleDone(ds.doneDay);
    if (ds.woDetail) return openDoneDetail(ds.woDetail);
    if (ds.exinfo) return openExerciseInfo(ds.exinfo);
    if (ds.quick) return openQuickCardio();
    if (ds.delWo) {
      if (!confirm("Bu antrenman kaydı silinsin mi? (kalorisi hedeften düşer)")) return;
      await db.deleteWorkout(ds.delWo);
      return render();
    }
  });
}
