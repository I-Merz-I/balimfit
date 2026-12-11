import * as db from "./db.js";
import { estimateKcal, searchFoods, titleCase } from "./foods.js";

// ---------- sabitler / yardımcılar ----------

const MEALS = [
  { id: "kahvalti", label: "Kahvaltı", dat: "kahvaltıya" },
  { id: "ogle", label: "Öğle", dat: "öğle yemeğine" },
  { id: "aksam", label: "Akşam", dat: "akşam yemeğine" },
  { id: "ara", label: "Ara öğün", dat: "ara öğüne" },
];
const mealDat = (id) => MEALS.find((m) => m.id === id)?.dat ?? id;
const mealLabel = (id) => MEALS.find((m) => m.id === id)?.label ?? id;
const RING_C = 2 * Math.PI * 52;
const MAX_FUTURE_DAYS = 6;

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
const isoToDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtLong = (iso) => isoToDate(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
const fmtDayLetter = (iso) => isoToDate(iso).toLocaleDateString("tr-TR", { weekday: "short" }).slice(0, 2);

function fmtQty(q) {
  const whole = Math.floor(q);
  const frac = Math.round((q - whole) * 100) / 100;
  const f = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[frac];
  if (f) return (whole ? whole : "") + f;
  return String(Math.round(q * 100) / 100).replace(".", ",");
}
const fmtNum = (n) => Math.round(n).toLocaleString("tr-TR");

function defaultMeal() {
  const h = new Date().getHours();
  if (h < 11) return "kahvalti";
  if (h < 16) return "ogle";
  if (h < 21) return "aksam";
  return "ara";
}

/** "ETSİZ BAMYA YEMEĞİ" / "tavuk külbastı" → düzgün büyük-küçük harf */
function pretty(name) {
  const s = String(name).replace(/\s+-\s*$/, "").trim();
  const up = s.toLocaleUpperCase("tr-TR");
  const low = s.toLocaleLowerCase("tr-TR");
  return s === up || s === low ? titleCase(s) : s;
}

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2400);
}

// ---------- durum ----------

const state = {
  date: todayISO(),
  view: "today",
  goal: 2000,
  menu: null,
  menuError: null,
  menuLoadedAt: 0,
  addMeal: defaultMeal(),
  sel: {}, // menü seçimleri: { "tarih:kart": { checked: {idx: qty}, tab } }
  sheet: null,
};

// ---------- menü verisi ----------

async function loadMenu(force = false) {
  if (!force && state.menu && Date.now() - state.menuLoadedAt < 60 * 60 * 1000) return;
  try {
    const res = await fetch(`data/menu.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.menu = await res.json();
    state.menuError = null;
    state.menuLoadedAt = Date.now();
  } catch (err) {
    state.menuError = err.message || String(err);
  }
}

const kcalDb = () => state.menu?.kcalDb ?? {};

// Kalorinin kaynağı (data/foods-db.json durumları, scripts/build-food-db.mjs)
const SOURCE_LABEL = {
  dogrulandi: { text: "site ✓", title: "Sitenin değeri, hesapla uyumlu" },
  supheli: { text: "hesap", title: "Sitenin değeri standart porsiyonla uyuşmadı; hesaplanan kullanıldı" },
  duzeltildi: { text: "düzeltildi", title: "Sitedeki değer hatalıydı; hesaplanan kullanıldı" },
  hesaplandi: { text: "hesap", title: "Sitede değer yok; standart porsiyona göre hesaplandı" },
  yeni: { text: "hesap", title: "Yeni yemek; standart porsiyona göre hesaplandı" },
  elle: { text: "elle", title: "Elle düzeltilmiş değer" },
};

/** Menüdeki bir yemeğin kalorisi + makroları ve kaynağı */
function itemKcal(item) {
  if (item.kcal != null) {
    const label = SOURCE_LABEL[item.st] ?? (item.est ? null : { text: "site", title: "Sitenin değeri" });
    const macros = item.p != null ? { p: item.p, c: item.c, f: item.f } : null;
    return { kcal: item.kcal, approx: !item.st && !!item.est, label, macros };
  }
  const e = estimateKcal(item.name, kcalDb());
  return { kcal: e.kcal ?? 0, approx: true, unknown: e.kcal == null, label: null, macros: null };
}

const fmtMacros = (m, qty = 1) =>
  m ? `P ${fmtNum(m.p * qty)} · K ${fmtNum(m.c * qty)} · Y ${fmtNum(m.f * qty)} g` : "";

// ---------- görünümler ----------

function setView(view) {
  state.view = view;
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.dataset.view !== view));
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === view));
  window.scrollTo({ top: 0 });
  render();
}

async function render() {
  renderHeader();
  if (state.view === "today") await renderToday();
  else if (state.view === "menus") await renderMenus();
  else if (state.view === "add") await renderAdd();
  else if (state.view === "settings") await renderSettings();
}

function renderHeader() {
  const today = todayISO();
  const diff = Math.round((isoToDate(state.date) - isoToDate(today)) / 86400000);
  const rel = { 0: "Bugün", [-1]: "Dün", 1: "Yarın" }[diff];
  $("#dateMain").textContent = rel ?? isoToDate(state.date).toLocaleDateString("tr-TR", { weekday: "long" });
  $("#dateSub").textContent = fmtLong(state.date);
  $("#nextDay").disabled = state.date >= addDays(today, MAX_FUTURE_DAYS);
}

// ----- Bugün -----

async function renderToday() {
  const entries = await db.entriesFor(state.date);
  const total = entries.reduce((t, e) => t + e.kcal, 0);
  const goal = state.goal;
  const left = goal - total;

  $("#eatenKcal").textContent = fmtNum(total);
  $("#goalKcal").textContent = fmtNum(goal);
  $("#leftLabel").textContent = left >= 0 ? "Kalan" : "Hedefi aştın";
  const leftEl = $("#leftKcal");
  leftEl.textContent = fmtNum(Math.abs(left));
  leftEl.classList.toggle("over", left < 0);
  leftEl.classList.toggle("accent", left >= 0);

  const ring = $("#ringFg");
  ring.style.strokeDasharray = RING_C;
  ring.style.strokeDashoffset = RING_C * (1 - Math.min(total / goal, 1));
  ring.classList.toggle("over", left < 0);

  await renderWeek();

  $("#mealList").innerHTML = MEALS.map((m) => {
    const list = entries.filter((e) => e.meal === m.id);
    const sum = list.reduce((t, e) => t + e.kcal, 0);
    return `
      <div class="card meal" style="padding:0">
        <div class="meal-head"><h3>${m.label}</h3><span class="kcal">${sum ? fmtNum(sum) + " kcal" : ""}</span></div>
        ${list
          .map(
            (e) => `
          <button class="entry" data-edit="${esc(e.id)}">
            ${e.source === "kyk" || e.source === "uni" ? `<span class="src ${e.source}">${e.source === "kyk" ? "KYK" : "ÜNİ"}</span>` : ""}
            <span class="name">${esc(e.name)}</span>
            ${e.qty !== 1 ? `<span class="qty">×${fmtQty(e.qty)}</span>` : ""}
            <span class="kcal">${fmtNum(e.kcal)}</span>
          </button>`,
          )
          .join("")}
        <button class="add-to-meal" data-add-meal="${m.id}">＋ ${m.label} ekle</button>
      </div>`;
  }).join("");
}

async function renderWeek() {
  const totals = await db.dailyTotals();
  const days = Array.from({ length: 7 }, (_, i) => addDays(state.date, i - 6));
  const max = Math.max(state.goal, ...days.map((d) => totals[d] || 0)) * 1.05;
  $("#week").innerHTML = days
    .map((d) => {
      const v = totals[d] || 0;
      const h = Math.max(4, Math.round((v / max) * 62));
      const cls = v > state.goal ? "over" : v > 0 ? "filled" : "";
      return `<button data-day="${d}" class="${d === state.date ? "sel" : ""}" aria-label="${esc(fmtLong(d))}: ${fmtNum(v)} kcal">
        <span class="bar ${cls}" style="height:${h}px"></span><span class="d">${esc(fmtDayLetter(d))}</span></button>`;
    })
    .join("");
}

// ----- Menüler -----

function menuCards(day) {
  const cards = [];
  if (day?.kyk?.kahvalti) cards.push({ id: "kyk-k", tag: "kyk", title: "KYK Kahvaltı", meal: "kahvalti", data: day.kyk.kahvalti });
  if (day?.uni) cards.push({ id: "uni", tag: "uni", title: "SAÜ Yemekhane", meal: "ogle", uni: day.uni });
  if (day?.kyk?.aksam) cards.push({ id: "kyk-a", tag: "kyk", title: "KYK Akşam", meal: "aksam", data: day.kyk.aksam });
  return cards;
}

function selFor(cardKey) {
  return (state.sel[cardKey] ??= { checked: {}, tab: "normal" });
}

function cardItems(card, sel) {
  if (card.uni) return (sel.tab === "diyet" ? card.uni.diyet : card.uni.normal) ?? [];
  return card.data.items ?? [];
}

async function renderMenus() {
  const status = $("#menuStatus");
  const box = $("#menuCards");
  if (!state.menu) {
    status.innerHTML = state.menuError
      ? `<span class="warn">Menüler alınamadı (${esc(state.menuError)}). İnternet bağlantını kontrol et.</span>`
      : "Menüler yükleniyor…";
    box.innerHTML = "";
    return;
  }

  const updated = new Date(state.menu.updated);
  const errs = Object.entries(state.menu.sources ?? {})
    .filter(([, s]) => s && s.ok === false)
    .map(([k]) => (k === "kyk" ? "KYK" : "Üniversite"));
  status.innerHTML =
    `Güncellendi: ${esc(updated.toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}` +
    (errs.length ? ` · <span class="warn">${errs.join(", ")} son denemede alınamadı</span>` : "");

  const day = state.menu.days?.[state.date];
  const cards = menuCards(day);
  if (!cards.length) {
    box.innerHTML = `<div class="card empty">Bu gün için menü bulunamadı. Hafta sonu ya da tatil olabilir, veya menü henüz yayınlanmadı.</div>`;
    return;
  }

  const entries = await db.entriesFor(state.date);
  const logged = new Set(entries.map((e) => `${e.meal}|${e.name.toLocaleLowerCase("tr-TR")}`));

  box.innerHTML = cards
    .map((card) => {
      const key = `${state.date}:${card.id}`;
      const sel = selFor(key);
      const items = cardItems(card, sel);
      let lastGroup = null;
      const rows = items
        .map((it, idx) => {
          const { kcal, approx, label, macros } = itemKcal(it);
          const name = pretty(it.name);
          const qty = sel.checked[idx];
          const checked = qty != null;
          const already = logged.has(`${card.meal}|${name.toLocaleLowerCase("tr-TR")}`);
          const orRow = it.group && it.group === lastGroup ? `<div class="alt-or">veya</div>` : "";
          lastGroup = it.group ?? null;
          return `${orRow}
          <div class="item ${checked ? "checked" : ""} ${it.extra ? "extra" : ""}">
            <input type="checkbox" id="c-${card.id}-${idx}" data-card="${card.id}" data-idx="${idx}" ${checked ? "checked" : ""} />
            <label for="c-${card.id}-${idx}">
              <span class="iname">${esc(name)}</span>
              <span class="ikcal">${approx ? "≈ " : ""}${fmtNum(kcal)} kcal${label ? ` <span class="src src-${esc(it.st ?? "site")}" title="${esc(label.title)}">${esc(label.text)}</span>` : ""}${already ? " · ✓ eklendi" : ""}</span>
              ${macros && kcal > 0 ? `<span class="imacro">${fmtMacros(macros)}${it.g ? ` · ${fmtNum(it.g)} g porsiyon` : ""}</span>` : ""}
            </label>
            <div class="mini-step">
              <button type="button" data-card="${card.id}" data-idx="${idx}" data-d="-0.5" aria-label="Azalt">−</button>
              <span>${fmtQty(qty ?? 1)}</span>
              <button type="button" data-card="${card.id}" data-idx="${idx}" data-d="0.5" aria-label="Artır">+</button>
            </div>
          </div>`;
        })
        .join("");

      const sum = Object.entries(sel.checked).reduce((t, [i, q]) => t + (items[i] ? itemKcal(items[i]).kcal * q : 0), 0);
      const count = Object.keys(sel.checked).length;
      const range = card.data?.range ? `<span class="range">Site: ${esc(card.data.range)} kcal</span>` : "";
      const seg = card.uni
        ? `<div class="seg" role="tablist">
            <button data-tabsel="normal" data-card="${card.id}" class="${sel.tab === "normal" ? "on" : ""}">Normal</button>
            <button data-tabsel="diyet" data-card="${card.id}" class="${sel.tab === "diyet" ? "on" : ""}" ${card.uni.diyet?.length ? "" : "disabled"}>Diyet</button>
          </div>`
        : "";
      return `
        <div class="card menu-card">
          <div class="menu-head">
            <h3>${esc(card.title)}</h3>
            <span class="tag ${card.tag}">${card.tag === "kyk" ? "KYK" : "ÜNİ"}</span>
          </div>
          ${seg}
          ${items.length ? rows : `<div class="empty">Bu menüde yemek yok.</div>`}
          <div class="menu-foot">
            <span>${range || ""} <span class="sum">${count ? fmtNum(sum) + " kcal" : ""}</span></span>
            <button class="btn primary" data-addcard="${card.id}" ${count ? "" : "disabled"}>
              ${count ? `${count} yemeği ${esc(mealDat(card.meal))} ekle` : "Yediklerini seç"}
            </button>
          </div>
        </div>`;
    })
    .join("");
}

function toggleMenuItem(cardId, idx, on) {
  const day = state.menu?.days?.[state.date];
  const card = menuCards(day).find((c) => c.id === cardId);
  if (!card) return;
  const sel = selFor(`${state.date}:${cardId}`);
  const items = cardItems(card, sel);
  if (on) {
    // Alternatiflerden ("Mercimek / Tavuk Çorba") yalnızca biri seçilebilir
    const g = items[idx]?.group;
    if (g) items.forEach((it, i) => it.group === g && i !== idx && delete sel.checked[i]);
    sel.checked[idx] = sel.checked[idx] ?? 1;
  } else {
    delete sel.checked[idx];
  }
}

async function addCard(cardId) {
  const day = state.menu?.days?.[state.date];
  const card = menuCards(day).find((c) => c.id === cardId);
  if (!card) return;
  const key = `${state.date}:${cardId}`;
  const sel = selFor(key);
  const items = cardItems(card, sel);
  const list = Object.entries(sel.checked)
    .filter(([i]) => items[i])
    .map(([i, qty]) => ({
      date: state.date,
      meal: card.meal,
      name: pretty(items[i].name),
      kcalPer: itemKcal(items[i]).kcal,
      // makrolar (porsiyon başına, g); günlük toplamlar ileride bunlardan hesaplanacak
      ...(items[i].p != null ? { proteinPer: items[i].p, carbPer: items[i].c, fatPer: items[i].f } : {}),
      qty,
      source: card.tag,
    }));
  if (!list.length) return;
  await db.addEntries(list);
  const total = list.reduce((t, e) => t + e.kcalPer * e.qty, 0);
  sel.checked = {};
  toast(`${mealLabel(card.meal)}: +${fmtNum(total)} kcal eklendi`);
  render();
}

// ----- Ekle -----

function renderMealChips(container, selected, attr) {
  container.innerHTML = MEALS.map(
    (m) => `<button type="button" class="chip ${m.id === selected ? "on" : ""}" role="radio" aria-checked="${m.id === selected}" ${attr}="${m.id}">${m.label}</button>`,
  ).join("");
}

async function renderAdd() {
  renderMealChips($("#mealChips"), state.addMeal, "data-meal");
  renderSearch();
  const freq = await db.frequentFoods();
  $("#freqTitle").hidden = !freq.length;
  $("#freqList").innerHTML = freq.map((f) => foodRow(f.name, f.kcal, "")).join("");
}

function foodRow(name, kcal, portion) {
  return `<li><button data-pick="${esc(name)}" data-kcal="${kcal ?? ""}">
    <span class="name">${esc(name)}${portion ? `<span class="portion">${esc(portion)}</span>` : ""}</span>
    <span class="kcal">${kcal != null ? fmtNum(kcal) : "?"}</span><span class="plus">＋</span>
  </button></li>`;
}

function renderSearch() {
  const q = $("#searchInput").value.trim();
  const results = q ? searchFoods(q, kcalDb()) : [];
  $("#searchResults").innerHTML =
    results.map((r) => foodRow(r.name, r.kcal, r.portion)).join("") ||
    (q ? `<li><button data-pick="${esc(q)}" data-kcal=""><span class="name">"${esc(q)}" bulunamadı — elle ekle</span><span class="plus">＋</span></button></li>` : "");
}

// ----- Ayarlar -----

async function renderSettings() {
  $("#goalForm").goal.value = state.goal;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  $("#installHint").hidden = !(ios && !standalone);

  const m = state.menu;
  if (!m) {
    $("#dataStatus").textContent = state.menuError ? `Menü verisi alınamadı: ${state.menuError}` : "Yükleniyor…";
    return;
  }
  const fmt = (iso) => (iso ? new Date(iso).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" }) : "—");
  const src = (k, label) => {
    const s = m.sources?.[k];
    if (!s) return `${label}: veri yok`;
    return s.ok ? `${label}: ✓ ${fmt(s.updated)}` : `${label}: ✗ son deneme başarısız (${fmt(s.failed)})`;
  };
  $("#dataStatus").innerHTML = [src("uni", "Üniversite"), src("kyk", "KYK")].map(esc).join("<br>");
}

// ---------- alt sayfa ----------

function openSheet(opts) {
  state.sheet = opts;
  $("#toast").hidden = true;
  const f = $("#sheetForm");
  $("#sheetTitle").textContent = opts.mode === "edit" ? "Düzenle" : "Ekle";
  f.name.value = opts.name ?? "";
  f.kcalPer.value = opts.kcalPer ?? "";
  f.qty.value = opts.qty ?? 1;
  renderMealChips($("#sheetMeals"), opts.meal, "data-sheetmeal");
  $("#sheetDelete").hidden = opts.mode !== "edit";
  $("#sheetSubmit").textContent = opts.mode === "edit" ? "Kaydet" : "Ekle";
  updateSheetTotal();
  $("#sheet").hidden = false;
  $("#sheetBackdrop").hidden = false;
  if (!opts.kcalPer && opts.kcalPer !== 0) setTimeout(() => f.kcalPer.focus(), 250);
}

function closeSheet() {
  state.sheet = null;
  $("#sheet").hidden = true;
  $("#sheetBackdrop").hidden = true;
}

function updateSheetTotal() {
  const f = $("#sheetForm");
  const t = (Number(f.kcalPer.value) || 0) * (Number(f.qty.value) || 0);
  $("#sheetTotal").textContent = `Toplam: ${fmtNum(t)} kcal`;
}

// ---------- olaylar ----------

function changeDate(iso) {
  const max = addDays(todayISO(), MAX_FUTURE_DAYS);
  state.date = iso > max ? max : iso;
  render();
}

function bindEvents() {
  $("#prevDay").onclick = () => changeDate(addDays(state.date, -1));
  $("#nextDay").onclick = () => changeDate(addDays(state.date, 1));
  $("#dateLabel").onclick = () => changeDate(todayISO());

  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => setView(t.dataset.tab)));

  // Bugün
  $("#view-today").addEventListener("click", async (ev) => {
    const day = ev.target.closest("[data-day]");
    if (day) return changeDate(day.dataset.day);
    const add = ev.target.closest("[data-add-meal]");
    if (add) {
      state.addMeal = add.dataset.addMeal;
      return setView("add");
    }
    const edit = ev.target.closest("[data-edit]");
    if (edit) {
      const e = (await db.entriesFor(state.date)).find((x) => x.id === edit.dataset.edit);
      if (e) openSheet({ mode: "edit", id: e.id, name: e.name, kcalPer: e.kcalPer, qty: e.qty, meal: e.meal });
    }
  });

  // Menüler
  $("#menuCards").addEventListener("change", (ev) => {
    const cb = ev.target.closest('input[type="checkbox"][data-card]');
    if (!cb) return;
    toggleMenuItem(cb.dataset.card, Number(cb.dataset.idx), cb.checked);
    renderMenus();
  });
  $("#menuCards").addEventListener("click", (ev) => {
    const step = ev.target.closest("[data-d]");
    if (step) {
      const sel = selFor(`${state.date}:${step.dataset.card}`);
      const i = Number(step.dataset.idx);
      if (sel.checked[i] != null) sel.checked[i] = Math.min(10, Math.max(0.5, sel.checked[i] + Number(step.dataset.d)));
      return renderMenus();
    }
    const tab = ev.target.closest("[data-tabsel]");
    if (tab) {
      const sel = selFor(`${state.date}:${tab.dataset.card}`);
      if (sel.tab !== tab.dataset.tabsel) {
        sel.tab = tab.dataset.tabsel;
        sel.checked = {};
      }
      return renderMenus();
    }
    const addBtn = ev.target.closest("[data-addcard]");
    if (addBtn) addCard(addBtn.dataset.addcard);
  });

  // Ekle
  $("#mealChips").addEventListener("click", (ev) => {
    const c = ev.target.closest("[data-meal]");
    if (!c) return;
    state.addMeal = c.dataset.meal;
    renderMealChips($("#mealChips"), state.addMeal, "data-meal");
  });
  $("#searchInput").addEventListener("input", renderSearch);
  const pick = (ev) => {
    const b = ev.target.closest("[data-pick]");
    if (!b) return;
    const kcal = b.dataset.kcal === "" ? null : Number(b.dataset.kcal);
    openSheet({ mode: "add", name: b.dataset.pick, kcalPer: kcal, qty: 1, meal: state.addMeal });
  };
  $("#searchResults").addEventListener("click", pick);
  $("#freqList").addEventListener("click", pick);

  $("#manualForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    await db.addEntries([
      { date: state.date, meal: state.addMeal, name: f.name.value, kcalPer: Number(f.kcal.value), qty: Number(f.qty.value) || 1, source: "elle" },
    ]);
    toast(`${mealLabel(state.addMeal)}: ${f.name.value.trim()} eklendi`);
    f.reset();
    renderAdd();
  });

  // Alt sayfa
  $("#sheetBackdrop").onclick = closeSheet;
  document.addEventListener("keydown", (ev) => ev.key === "Escape" && state.sheet && closeSheet());
  $("#sheetForm").addEventListener("input", updateSheetTotal);
  $("#sheetForm").addEventListener("click", (ev) => {
    const step = ev.target.closest("[data-step]");
    if (step) {
      const q = $("#sheetForm").qty;
      q.value = Math.min(20, Math.max(0.5, (Number(q.value) || 1) + Number(step.dataset.step)));
      return updateSheetTotal();
    }
    const m = ev.target.closest("[data-sheetmeal]");
    if (m && state.sheet) {
      state.sheet.meal = m.dataset.sheetmeal;
      renderMealChips($("#sheetMeals"), state.sheet.meal, "data-sheetmeal");
    }
  });
  $("#sheetForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const s = state.sheet;
    if (!s) return;
    const data = { name: f.name.value.trim(), kcalPer: Number(f.kcalPer.value) || 0, qty: Number(f.qty.value) || 1, meal: s.meal };
    if (s.mode === "edit") {
      await db.updateEntry(s.id, data);
      toast("Kaydedildi");
    } else {
      await db.addEntries([{ ...data, date: state.date, source: "db" }]);
      toast(`${mealLabel(s.meal)}: ${data.name} eklendi`);
      $("#searchInput").value = "";
    }
    closeSheet();
    render();
  });
  $("#sheetDelete").onclick = async () => {
    if (state.sheet?.mode !== "edit") return;
    await db.deleteEntry(state.sheet.id);
    closeSheet();
    toast("Silindi");
    render();
  };

  // Ayarlar
  $("#goalForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const g = Math.round(Number(ev.target.goal.value));
    if (!(g >= 800 && g <= 6000)) return toast("Hedef 800–6000 arasında olmalı");
    state.goal = g;
    await db.setSetting("goal", g);
    toast("Hedef kaydedildi");
  });
  $("#refreshMenus").onclick = async () => {
    await loadMenu(true);
    toast(state.menuError ? "Yenilenemedi" : "Menüler yenilendi");
    render();
  };
  $("#exportBtn").onclick = exportBackup;
  $("#importFile").addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    try {
      const n = await db.importAll(JSON.parse(await file.text()));
      state.goal = await db.getSetting("goal", state.goal);
      toast(`${n} kayıt içe aktarıldı`);
      render();
    } catch (err) {
      toast(err.message || "Dosya okunamadı");
    }
  });
  $("#wipeBtn").onclick = async () => {
    if (!confirm("Tüm öğün kayıtların ve ayarların bu telefondan silinecek. Emin misin?")) return;
    await db.wipeAll();
    state.goal = 2000;
    toast("Tüm veriler silindi");
    render();
  };

  // Uygulamaya geri dönülünce: gün değiştiyse bugüne geç, menüyü tazele
  let lastToday = todayISO();
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible") return;
    const t = todayISO();
    if (t !== lastToday) {
      if (state.date === lastToday) state.date = t;
      lastToday = t;
      state.addMeal = defaultMeal();
    }
    await loadMenu();
    render();
  });
}

async function exportBackup() {
  const data = await db.exportAll();
  const name = `kalori-yedek-${todayISO()}.json`;
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Kalori yedeği" });
      return;
    } catch (err) {
      if (err.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- başlat ----------

async function init() {
  bindEvents();
  state.goal = await db.getSetting("goal", 2000);
  render();
  await loadMenu(true);
  render();

  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW kaydı başarısız", err));
  }
}

init();
