// Ona özel: saate göre selam + değişen hitap, günün notu, kutlamalar, özel günler,
// başlığa uzun basınca sürpriz ve gizli ayar bölümü (Ayarlar'da sürüm yazısına 5 kez dokun).
// Notlar, tarihler ve hitaplar yalnızca telefonda ("ozel" ayarı) saklanır; kodda kişisel içerik yok.

import * as db from "./db.js";
import { $, esc, state, todayISO, addDays, toast, openModal, closeModal, targetsFor } from "./core.js";
import { loadCycle } from "./regl.js";
import { cycleState } from "./cycle.js";
import {
  normalizeOzel, NOTE_KINDS, REPEATS, daysOn, isFreeDay, dayTitle, greetWord, noteFor, goalMet, hardDay, kgLost, dayMatch,
} from "./ozel-gun.js";

const KEY = "ozel";
const SEEN = "ozelGoruldu"; // { hedef: tarih, kilo: n, gun: { tarih: [id] }, notGizle: tarih }

// Her seferinde veritabanından okunur: yedek yüklenince ya da veriler silinince eski notlar kalmasın
export const loadOzel = async () => normalizeOzel(await db.getSetting(KEY, null));
const saveOzel = (o) => db.setSetting(KEY, normalizeOzel(o));
const getSeen = async () => ({ gun: {}, ...(await db.getSetting(SEEN, {})) });
const setSeen = (s) => db.setSetting(SEEN, s);

// Hitap her açılışta bir kez seçilir (ekran yenilendikçe değişip durmasın)
let hitapPick = null;
const hitapOf = (o) => {
  if (!o.hitap.length) return "";
  if (!hitapPick || !o.hitap.includes(hitapPick)) hitapPick = o.hitap[Math.floor(Math.random() * o.hitap.length)];
  return hitapPick;
};

/** "bugün sayılmaz" günü mü? (Yemek özetinde) */
export async function ozelFreeDay(iso) {
  const o = await loadOzel();
  return isFreeDay(o.days, iso);
}

/** Yemek ekranının üstü: selam + günün notu (yalnızca bugün) */
export async function ozelTopHtml(stats) {
  const today = todayISO();
  if (state.date !== today) return "";
  const o = await loadOzel();
  const seen = await getSeen();
  const g = greetWord(new Date().getHours());
  const h = hitapOf(o);
  const special = daysOn(o.days, today)[0];
  let greet = `${g.word}${h ? ` ${esc(h)}` : ""} ${g.emoji}`;
  if (special) {
    const t = dayTitle(special.day, special.m);
    greet = `${esc(h && t.title.endsWith("!") ? `${t.title.slice(0, -1)} ${h}!` : t.title)} ${t.emoji}`;
  }
  // not: zor günün ertesi > regl > günlük
  let note = null, label = "Bugünün notu";
  const y = addDays(today, -1);
  if (o.notes.zor.length && hardDay(stats[y], (await targetsFor(y)).goal)) {
    note = noteFor(o.notes.zor, today);
    label = "Sana bir not";
  }
  if (!note && o.notes.regl.length) {
    const { periods, settings } = await loadCycle();
    if (periods.length && cycleState(periods, settings, today).phase === "regl") note = noteFor(o.notes.regl, today);
  }
  note ??= noteFor(o.notes.gunluk, today);
  const noteHtml = note && seen.notGizle !== today
    ? `<div class="card oz-note"><div><small>💛 ${label}</small><p>${esc(note)}</p></div>
        <button type="button" class="oz-x" data-oz-hide aria-label="Notu kapat">✕</button></div>`
    : "";
  return `<p class="oz-greet">${greet}</p>${noteHtml}`;
}

// ---------- kutlama penceresi ----------

const HEARTS = ["💛", "🧡", "💖", "🍯", "🌸", "✨", "🐝"];

function burst(host, n = 22) {
  const wrap = document.createElement("div");
  wrap.className = "oz-hearts";
  wrap.setAttribute("aria-hidden", "true");
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.textContent = HEARTS[i % HEARTS.length];
    s.style.left = `${4 + Math.random() * 92}%`;
    s.style.animationDelay = `${Math.random() * 0.9}s`;
    s.style.fontSize = `${18 + Math.random() * 18}px`;
    s.style.setProperty("--dx", `${(Math.random() - 0.5) * 80}px`);
    wrap.append(s);
  }
  host.append(wrap);
  setTimeout(() => wrap.remove(), 4200);
}

/** Tam ekran kutlama; kapanınca çözülür */
export function celebrate({ emoji, title, sub = "", msg = "", ok = "💛 Teşekkürler" }) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "oz-pop";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", title);
    el.innerHTML = `<div class="oz-card">
        <div class="oz-emoji" aria-hidden="true">${esc(emoji)}</div>
        <h2>${esc(title)}</h2>
        ${sub ? `<p class="oz-sub">${esc(sub)}</p>` : ""}
        ${msg ? `<p class="oz-msg">${esc(msg)}</p>` : ""}
        <button type="button" class="btn oz-ok">${esc(ok)}</button>
      </div>`;
    document.body.append(el);
    burst(el, 26);
    const close = () => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 200);
      resolve();
    };
    el.querySelector(".oz-ok").addEventListener("click", close);
  });
}

let checking = false;
/** Yemek ekranı açılınca sırayla: özel gün > kilo > hedef (bu akşam ya da dün) */
export async function ozelCheck(stats) {
  if (checking || state.view !== "today" || state.flow || document.querySelector(".oz-pop")) return;
  checking = true;
  try {
    const today = todayISO();
    const o = await loadOzel();
    const seen = await getSeen();
    const queue = [];

    const shown = seen.gun[today] ?? [];
    for (const { day, m } of daysOn(o.days, today)) {
      if (shown.includes(day.id)) continue;
      queue.push({ ...dayTitle(day, m), msg: day.msg || "", mark: (s) => (s.gun = { [today]: [...(s.gun[today] ?? []), day.id] }) });
    }

    const profile = state.profile ?? {};
    const lost = kgLost(await db.allWeights(), profile.startWeight);
    if (seen.kilo == null) {
      seen.kilo = lost; // ilk açılışta sessizce başlangıç al; kilo oynayınca geri alınmaz (aynı kg iki kez kutlanmaz)
      await setSeen(seen);
    } else if (lost > seen.kilo) {
      queue.push({ emoji: "🎉", title: `${lost} kg gitti!`, sub: "Seninle gurur duyuyorum", msg: noteFor(o.notes.kilo, today, lost) || "", mark: (s) => (s.kilo = lost) });
    }

    const y = addDays(today, -1);
    const lateNow = new Date().getHours() >= 20;
    let hedefDay = null;
    if (lateNow && seen.hedef !== today && goalMet(stats[today], (await targetsFor(today)).goal)) hedefDay = today;
    else if (seen.hedef !== y && seen.hedef !== today && goalMet(stats[y], (await targetsFor(y)).goal)) hedefDay = y;
    if (hedefDay) {
      queue.push({
        emoji: "🍯", title: hedefDay === today ? "Bugün harikaydın!" : "Dün hedefini tuttun!",
        sub: "Günlük hedef tamam", msg: noteFor(o.notes.hedef, hedefDay) || "", mark: (s) => (s.hedef = hedefDay),
      });
    }

    for (const c of queue) {
      if (state.view !== "today") break;
      const s = await getSeen();
      c.mark(s);
      await setSeen(s);
      await celebrate(c);
    }
  } finally {
    checking = false;
  }
}

// ---------- başlığa uzun basınca ----------

export async function loveBurst() {
  const o = await loadOzel();
  const el = document.createElement("div");
  el.className = "oz-love";
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="oz-love-b">${esc(o.love)}</div>`;
  document.body.append(el);
  burst(el, 30);
  navigator.vibrate?.(30);
  const close = () => el.remove();
  el.addEventListener("click", close);
  setTimeout(close, 3600);
}

// ---------- gizli bölüm ----------

const dayRow = (d) => `
  <div class="oz-day" data-id="${esc(d.id)}" data-kind="${esc(d.kind || "diger")}">
    <label>Adı<input name="name" maxlength="40" value="${esc(d.name || "")}" placeholder="ör. İlk buluşmamız" /></label>
    <div class="row">
      <label>Tarih<input name="date" type="date" value="${esc(d.date || "")}" /></label>
      <label>Tekrar<select name="repeat">${REPEATS.map((r) => `<option value="${r.id}" ${r.id === (d.repeat || "yil") ? "selected" : ""}>${r.label}</option>`).join("")}</select></label>
    </div>
    <label class="chk-row sw-row"><input class="sw" type="checkbox" name="free" ${d.free ? "checked" : ""} /> O gün kalori "bugün sayılmaz 🎂" olsun</label>
    <label>Mesajın<textarea name="msg" rows="2" maxlength="400" placeholder="O gün açılışta çıkacak mesaj">${esc(d.msg || "")}</textarea></label>
    <div class="row">
      <button type="button" class="btn" data-oz-prev>Önizle</button>
      <button type="button" class="btn danger" data-oz-del>Sil</button>
    </div>
  </div>`;

function readDays(root) {
  return [...root.querySelectorAll(".oz-day")].map((el) => ({
    id: el.dataset.id,
    kind: el.dataset.kind,
    name: el.querySelector('[name="name"]').value.trim(),
    date: el.querySelector('[name="date"]').value,
    repeat: el.querySelector('[name="repeat"]').value,
    free: el.querySelector('[name="free"]').checked,
    msg: el.querySelector('[name="msg"]').value.trim(),
  }));
}

const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);

export async function openSecret() {
  const o = await loadOzel();
  openModal({
    title: "Gizli bölüm 🔒",
    full: true,
    html: `
      <form class="form oz-secret" id="ozForm" autocomplete="off">
        <p class="small muted" style="margin:0">Buradakiler yalnızca bu telefonda saklanır, internete gitmez (yedeğe girer). Her satıra bir tane yaz.</p>
        <div class="sec-h"><b>Hitaplar</b><span>selamda sırayla değil, rastgele</span></div>
        <div class="card form"><textarea name="hitap" rows="5" placeholder="balım&#10;hayatım">${esc(o.hitap.join("\n"))}</textarea>
          <p class="small muted" style="margin:0">"Günaydın <b>hayatım</b> ☀️" gibi. Uygulama her açıldığında biri seçilir.</p></div>
        <div class="sec-h"><b>Başlığa uzun basınca</b><span></span></div>
        <div class="card form"><input name="love" maxlength="80" value="${esc(o.love)}" /></div>
        <div class="sec-h"><b>Notların</b><span>her satır bir not</span></div>
        ${NOTE_KINDS.map((k) => `<div class="card form"><h3 class="card-title">${k.label}</h3>
          <p class="small muted" style="margin:0">${k.help}</p>
          <textarea name="n-${k.id}" rows="4">${esc(o.notes[k.id].join("\n"))}</textarea></div>`).join("")}
        <div class="sec-h"><b>Özel günler</b><span>o gün açılışta kutlama çıkar</span></div>
        <div id="ozDays">${o.days.map(dayRow).join("")}</div>
        <button type="button" class="btn" id="ozAddDay">＋ Yeni gün ekle</button>
        <button type="submit" class="btn primary oz-save">Kaydet</button>
      </form>`,
    onMount: (root) => {
      const f = root.querySelector("#ozForm");
      root.querySelector("#ozAddDay").addEventListener("click", () => {
        root.querySelector("#ozDays").insertAdjacentHTML("beforeend", dayRow({ id: `g${Date.now().toString(36)}`, kind: "diger", repeat: "yil", free: false }));
        root.querySelector("#ozDays .oz-day:last-child input").focus();
      });
      root.addEventListener("click", (ev) => {
        const t = ev.target.closest("button");
        if (!t) return;
        const row = t.closest(".oz-day");
        if (t.dataset.ozDel !== undefined && row) {
          if (confirm(`"${row.querySelector('[name="name"]').value || "Bu gün"}" silinsin mi?`)) row.remove();
        }
        if (t.dataset.ozPrev !== undefined && row) {
          const d = readDays({ querySelectorAll: () => [row] })[0];
          const m = d.date ? (dayMatch(d, todayISO()) ?? { years: 1, months: 12, yearly: true }) : { years: 0, months: 0, yearly: true };
          celebrate({ ...dayTitle(d, m), msg: d.msg, ok: "Önizlemeyi kapat" });
        }
      });
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const days = readDays(root);
        const bad = days.find((d) => !d.name || (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)));
        if (bad) return toast("Her özel günün bir adı olmalı");
        await saveOzel({
          hitap: lines(f.hitap.value),
          love: f.love.value,
          notes: Object.fromEntries(NOTE_KINDS.map((k) => [k.id, lines(f[`n-${k.id}`].value)])),
          days,
        });
        hitapPick = null;
        const empty = days.filter((d) => !d.date).length;
        toast(empty ? `Kaydedildi · ${empty} günün tarihi boş` : "Kaydedildi 💛");
        closeModal();
      });
    },
  });
}

// ---------- olaylar ----------

export function bindOzel() {
  // günün notunu kapat
  $("#ozelTop").addEventListener("click", async (ev) => {
    if (!ev.target.closest("[data-oz-hide]")) return;
    const s = await getSeen();
    s.notGizle = todayISO();
    await setSeen(s);
    ev.target.closest(".oz-note")?.remove();
  });

  // başlığa uzun basınca sürpriz (normal dokunuş bugüne dönmeye devam eder)
  const lbl = $("#dateLabel");
  let timer = null, fired = false;
  const cancel = () => clearTimeout(timer);
  lbl.addEventListener("pointerdown", () => {
    fired = false;
    cancel();
    timer = setTimeout(() => {
      fired = true;
      loveBurst();
    }, 600);
  });
  for (const e of ["pointerup", "pointerleave", "pointercancel"]) lbl.addEventListener(e, cancel);
  // uzun basıştan sonraki "tıklama" bugüne dönmesin (sayfa düzeyinde, başlığın kendi dinleyicisinden önce)
  document.addEventListener("click", (ev) => {
    if (fired && ev.target.closest?.("#dateLabel")) {
      fired = false;
      ev.stopPropagation();
      ev.preventDefault();
    }
  }, true);
  lbl.addEventListener("contextmenu", (ev) => ev.preventDefault());

  // Ayarlar'da sürüm yazısına 5 kez dokun
  let taps = 0, last = 0;
  $("#appVer").addEventListener("click", () => {
    const now = Date.now();
    taps = now - last < 1500 ? taps + 1 : 1;
    last = now;
    if (taps >= 5) {
      taps = 0;
      openSecret();
    }
  });
}
