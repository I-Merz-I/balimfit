// Ortak yardımcılar, uygulama durumu, veri yükleyiciler, alt pencere (modal) ve hedef hesabı bağlantısı.
import * as db from "./db.js";
import { titleCase } from "./foods.js";
import { computeTargets, profileComplete, weightTrend } from "./goal.js";

// ---------- sabitler ----------

export const MEALS = [
  { id: "kahvalti", label: "Kahvaltı", dat: "kahvaltıya" },
  { id: "ogle", label: "Öğle", dat: "öğle yemeğine" },
  { id: "aksam", label: "Akşam", dat: "akşam yemeğine" },
  { id: "ara", label: "Ara öğün", dat: "ara öğüne" },
];
export const mealDat = (id) => MEALS.find((m) => m.id === id)?.dat ?? id;
export const mealLabel = (id) => MEALS.find((m) => m.id === id)?.label ?? id;
export const MAX_FUTURE_DAYS = 6;

// ---------- DOM / biçim ----------

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
export const isoToDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fmtLong = (iso) => isoToDate(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
export const fmtShort = (iso) => isoToDate(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
const DAY2 = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
export const fmtDayLetter = (iso) => DAY2[isoToDate(iso).getDay()];

export function fmtQty(q) {
  const whole = Math.floor(q);
  const frac = Math.round((q - whole) * 100) / 100;
  const f = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[frac];
  if (f) return (whole ? whole : "") + f;
  return String(Math.round(q * 100) / 100).replace(".", ",");
}
export const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString("tr-TR");
export const fmtKg = (n, d = 1) => (Number(n) || 0).toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtMacros = (m, qty = 1) =>
  m ? `P ${fmtNum(m.p * qty)} · K ${fmtNum(m.c * qty)} · Y ${fmtNum(m.f * qty)} g` : "";
export const parseNum = (v) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export function defaultMeal() {
  const h = new Date().getHours();
  if (h < 11) return "kahvalti";
  if (h < 16) return "ogle";
  if (h < 21) return "aksam";
  return "ara";
}

/** "ETSİZ BAMYA YEMEĞİ" / "tavuk külbastı" → düzgün büyük-küçük harf */
export function pretty(name) {
  const s = String(name).replace(/\s+-\s*$/, "").trim();
  const up = s.toLocaleUpperCase("tr-TR");
  const low = s.toLocaleLowerCase("tr-TR");
  return s === up || s === low ? titleCase(s) : s;
}

export const lower = (s) => String(s ?? "").toLocaleLowerCase("tr-TR");

let toastTimer;
/** Kısa bildirim. action: { label, fn } verilirse yanında düğme çıkar (ör. "Geri al"). */
export function toast(msg, ms = 2400, action = null) {
  const t = $("#toast");
  t.replaceChildren(document.createTextNode(msg));
  t.classList.toggle("has-action", !!action);
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = action.label;
    b.onclick = () => {
      t.hidden = true;
      action.fn();
    };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), action ? Math.max(ms, 5000) : ms);
}

// ---------- durum ----------

export const state = {
  date: todayISO(),
  view: "today",
  menu: null,
  menuError: null,
  menuLoadedAt: 0,
  foodsLite: null,
  algotur: null,
  exercises: null,
  addMeal: defaultMeal(),
  sel: {}, // menü seçimleri: { "tarih:kart": { checked: {idx: qty}, swaps: {idx: food}, extras: [food], tab } }
  flow: null, // açık Ekle penceresi: { step: "meal"|"place"|"menu"|"other", meal, cardId }
  menuTab: "normal", // Menü sekmesinde SAÜ normal/diyet
  menuSeg: null, // Menü sekmesinde seçili menü (kyk-k | uni | kyk-a); ilk açılışta saate göre
  sportWeek: 0, // Spor sekmesinde gösterilen hafta (0 = bu hafta, -1 = geçen hafta)
  sheet: null,
  modal: null,
  profile: null,
  legacyGoal: 2000,
};

// ---------- görünüm kaydı ----------

const views = {};
export const registerView = (name, fn) => (views[name] = fn);
let headerFn = () => {};
export const registerHeader = (fn) => (headerFn = fn);
let flowFn = () => {};
export const registerFlow = (fn) => (flowFn = fn);

/** Ekle penceresi açıksa yalnızca onu, değilse geçerli sekmeyi yeniden çizer */
export async function render() {
  headerFn();
  if (state.flow) return flowFn();
  await views[state.view]?.();
}

export function setView(view) {
  if (state.flow) {
    // sekme değişirse Ekle penceresi kapanır
    state.flow = null;
    $("#addFlow").hidden = true;
    document.body.classList.remove("flow-open");
  }
  state.view = view;
  document.body.dataset.view = view;
  $$(".view").forEach((v) => (v.hidden = v.dataset.view !== view));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === view));
  $("#scroller").scrollTop = 0;
  $$("form[data-dirty]").forEach((f) => delete f.dataset.dirty); // yarım kalan ayar formları kayıtlı hâline döner
  render();
}

// ---------- veri yükleyiciler ----------

async function getJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function loadMenu(force = false) {
  if (!force && state.menu && Date.now() - state.menuLoadedAt < 60 * 60 * 1000) return;
  try {
    state.menu = await getJson(`data/menu.json?t=${Date.now()}`);
    state.menuError = null;
    state.menuLoadedAt = Date.now();
  } catch (err) {
    state.menuError = err.message || String(err);
  }
}

export async function loadFoodsLite() {
  if (state.foodsLite) return state.foodsLite;
  try {
    const d = await getJson("data/foods-lite.json");
    state.foodsLite = d.foods.map((f) => ({ ...f, l: lower(f.n) }));
  } catch {
    state.foodsLite = [];
  }
  return state.foodsLite;
}

export async function loadAlgotur() {
  if (state.algotur) return state.algotur;
  try {
    state.algotur = (await getJson("data/kyk-algotur.json")).menus ?? {};
  } catch {
    state.algotur = {};
  }
  return state.algotur;
}

export async function loadExercises() {
  if (state.exercises) return state.exercises;
  const d = await getJson("data/exercises.json");
  state.exercises = {
    imgBase: d.imgBase,
    list: d.exercises.map((x) => ({ ...x, l: lower(`${x.tr ?? ""} ${x.n} ${x.a ?? ""} ${x.m.join(" ")} ${x.e}`) })),
  };
  state.exercises.byId = new Map(state.exercises.list.map((x) => [x.i, x]));
  return state.exercises;
}

// ---------- profil + hedefler ----------

export async function loadProfile() {
  state.profile = await db.getSetting("profile", null);
  state.legacyGoal = await db.getSetting("goal", 2000);
}

export const hasProfile = () => profileComplete(state.profile);

/** Belirli bir gündeki kilo: o güne kadarki trend (yoksa son tartı / profil kilosu) */
export async function weightAt(date) {
  const weights = await db.allWeights();
  const periods = await db.allPeriods();
  const upto = weights.filter((w) => w.date <= date);
  if (upto.length) {
    const tr = weightTrend(upto, periods, date);
    return tr[tr.length - 1]?.trend ?? upto[upto.length - 1].kg;
  }
  if (weights.length) return weights[0].kg;
  return Number(state.profile?.weight) || null;
}

/** Sporun hedefe etkisi: o gün dahil son 7 günün spor kalorisi ÷ 7 (yemek hedefi günden güne zıplamaz) */
export const EXERCISE_DAYS = 7;
export async function exerciseFor(date) {
  const list = await db.workoutsBetween(addDays(date, -(EXERCISE_DAYS - 1)), date);
  const week = list.reduce((t, w) => t + (w.kcal || 0), 0);
  return { avg: Math.round(week / EXERCISE_DAYS), week, days: new Set(list.map((w) => w.date)).size };
}

/** Günün hedefleri (profil yoksa eski sabit hedef). exerciseKcal: 7 günlük spor ortalaması */
export async function targetsFor(date) {
  const ex = await exerciseFor(date);
  const exercise = ex.avg;
  const legacy = { goal: state.legacyGoal + exercise, legacy: true, exerciseKcal: exercise, exerciseWeek: ex.week, protein: null, proteinMin: null };
  if (!hasProfile()) return legacy;
  const kg = await weightAt(date);
  if (!kg) return legacy;
  return { ...computeTargets(state.profile, kg, exercise), kg, exerciseWeek: ex.week, legacy: false };
}

// ---------- alt pencere (modal) ----------

/**
 * openModal({ title, html, onMount(root), onClose, full }) — #modal içinde dinamik içerik.
 * Aynı anda tek modal; yenisi açılınca eskisi kapanır (onClose çağrılır).
 */
export function openModal({ title, html, onMount, onClose, full = false }) {
  if (state.modal) closeModal();
  state.modal = { onClose };
  $("#toast").hidden = true;
  const m = $("#modal");
  m.classList.toggle("full", !!full);
  $("#modalTitle").textContent = title ?? "";
  // Her açılışta yeni bir kap: önceki açılışların olay dinleyicileri birikmesin
  const root = document.createElement("div");
  root.innerHTML = html;
  $("#modalBody").replaceChildren(root);
  m.hidden = false;
  $("#sheetBackdrop").hidden = false;
  onMount?.(root);
}

export function closeModal() {
  if (!state.modal) return;
  const { onClose } = state.modal;
  state.modal = null;
  $("#modal").hidden = true;
  $("#modalBody").innerHTML = "";
  if (!state.sheet) $("#sheetBackdrop").hidden = true;
  onClose?.();
}

export function confirmBox(msg) {
  return Promise.resolve(window.confirm(msg));
}
