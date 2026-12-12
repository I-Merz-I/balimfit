import * as db from "./db.js";
import * as push from "./push.js";
import {
  $, $$, esc, state, MEALS, MAX_FUTURE_DAYS, mealDat, mealLabel, todayISO, addDays, isoToDate, fmtLong, fmtDayLetter,
  fmtQty, fmtNum, fmtKg, fmtMacros, parseNum, defaultMeal, pretty, lower, toast, registerView, registerHeader, registerFlow,
  render, setView, loadMenu, loadAlgotur, loadFoodsLite, loadProfile, hasProfile, targetsFor, weightAt, closeModal, fmtShort,
} from "./core.js";
import { estimateKcal } from "./foods.js";
import {
  computeTargets, DEFICIT_OPTIONS, profileComplete, activity, bmrMSJ, energyPerKg, bodyFatPct, bmi25Weight,
  adaptiveEstimate, MIN_KCAL,
} from "./goal.js";
import { openFoodPicker, renderAdd, bindAdd } from "./add.js";
import { renderWeightCard, bindWeight } from "./weight.js";
import { renderSport, bindSport } from "./sport.js";
import { renderRegl, bindRegl, cycleNoteHtml } from "./regl.js";
import { typeOf, typeGroup } from "./search.js";

const RING_C = 2 * Math.PI * 52;

// ---------- menü verisi ----------

const kcalDb = () => state.menu?.kcalDb ?? {};

// Kalorinin kaynağı (data/foods-db.json durumları, scripts/build-food-db.mjs)
const SOURCE_LABEL = {
  dogrulandi: { text: "site ✓", title: "Sitenin değeri, hesapla uyumlu" },
  supheli: { text: "hesap", title: "Sitenin değeri standart porsiyonla uyuşmadı; hesaplanan kullanıldı" },
  duzeltildi: { text: "düzeltildi", title: "Sitedeki değer hatalıydı; hesaplanan kullanıldı" },
  hesaplandi: { text: "hesap", title: "Sitede değer yok; standart porsiyona göre hesaplandı" },
  yeni: { text: "hesap", title: "Yeni yemek; standart porsiyona göre hesaplandı" },
  elle: { text: "elle", title: "Elle düzeltilmiş değer" },
  paket: { text: "hesap", title: "Al Götür paket içeriğinden hesaplandı (data/kyk-algotur.json)" },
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

// ---------- üst çubuk ----------

/** "Bugün" / "Dün" / "Yarın" ya da gün adı */
function dayName(iso) {
  const diff = Math.round((isoToDate(iso) - isoToDate(todayISO())) / 86400000);
  return { 0: "Bugün", [-1]: "Dün", 1: "Yarın" }[diff] ?? isoToDate(iso).toLocaleDateString("tr-TR", { weekday: "long" });
}

registerHeader(() => {
  $("#dateMain").textContent = dayName(state.date);
  $("#dateSub").textContent = fmtLong(state.date);
  $("#nextDay").disabled = state.date >= addDays(todayISO(), MAX_FUTURE_DAYS);
});

// ---------- Bugün ----------

function sumEntries(entries) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, unknownMacros: 0, meals: new Set() };
  for (const e of entries) {
    t.kcal += e.kcal;
    t.meals.add(e.meal);
    if (e.proteinPer == null) t.unknownMacros++;
    const q = Number(e.qty) || 1;
    t.p += (e.proteinPer ?? 0) * q;
    t.c += (e.carbPer ?? 0) * q;
    t.f += (e.fatPer ?? 0) * q;
  }
  return t;
}

registerView("today", async () => {
  const [entries, targets, workouts] = await Promise.all([db.entriesFor(state.date), targetsFor(state.date), db.workoutsFor(state.date)]);
  const tot = sumEntries(entries);
  const goal = targets.goal;
  const left = goal - tot.kcal;
  // akşam bildirimi (service worker) bugünün hedefini buradan okur
  if (state.date === todayISO() && !targets.legacy) {
    db.setSetting("todayGoal", { date: state.date, goal, base: goal - (targets.exerciseKcal || 0), protein: targets.protein || 0 });
  }

  $("#eatenKcal").textContent = fmtNum(tot.kcal);
  $("#goalKcal").textContent = fmtNum(goal);
  $("#goalSub").textContent = targets.exerciseKcal ? `+${fmtNum(targets.exerciseKcal)} spor (7 gün ort.)` : targets.legacy ? "profil yok: sabit hedef" : "";
  $("#leftLabel").textContent = left >= 0 ? "Kalan" : "Hedefi aştın";
  const leftEl = $("#leftKcal");
  leftEl.textContent = fmtNum(Math.abs(left));
  leftEl.classList.toggle("over", left < 0);
  leftEl.classList.toggle("accent", left >= 0);
  const ring = $("#ringFg");
  ring.style.strokeDasharray = RING_C;
  ring.style.strokeDashoffset = RING_C * (1 - Math.min(tot.kcal / Math.max(goal, 1), 1));
  ring.classList.toggle("over", left < 0);

  // protein + makrolar
  const card = $("#macroCard");
  if (targets.protein) {
    const pct = Math.min(1, tot.p / targets.protein);
    $("#proteinText").textContent = `${fmtNum(tot.p)} / ${fmtNum(targets.protein)} g`;
    const bar = $("#proteinBar");
    bar.style.width = `${pct * 100}%`;
    bar.classList.toggle("low", tot.p < targets.proteinMin);
    $("#proteinMinMark").style.left = `${Math.min(100, (targets.proteinMin / targets.protein) * 100)}%`;
    $("#proteinMinMark").hidden = false;
  } else {
    $("#proteinText").textContent = `${fmtNum(tot.p)} g`;
    $("#proteinBar").style.width = "0";
    $("#proteinMinMark").hidden = true;
  }
  const mk = tot.p * 4 + tot.c * 4 + tot.f * 9 || 1;
  $("#macroRow").innerHTML = `<span>Protein <b>${fmtNum(tot.p)} g</b></span><span>Karb. <b>${fmtNum(tot.c)} g</b> (${Math.round((tot.c * 400) / mk)}%)</span><span>Yağ <b>${fmtNum(tot.f)} g</b> (${Math.round((tot.f * 900) / mk)}%)</span>`;
  card.title = tot.unknownMacros ? `${tot.unknownMacros} kayıtta makro bilgisi yok` : "";

  await renderNotes(targets, tot, entries);
  await renderWeek();
  await renderWeightCard($("#weightCard"));

  $("#mealList").innerHTML = MEALS.map((m) => {
    const list = entries.filter((e) => e.meal === m.id);
    const sum = list.reduce((t, e) => t + e.kcal, 0);
    const p = list.reduce((t, e) => t + (e.proteinPer ?? 0) * (Number(e.qty) || 1), 0);
    return `
      <div class="card meal" style="padding:0">
        <div class="meal-head"><h3>${m.label}</h3><span class="kcal">${sum ? `${fmtNum(sum)} kcal · ${fmtNum(p)} g prot.` : ""}</span></div>
        ${list
          .map(
            (e) => `
          <button class="entry" data-edit="${esc(e.id)}">
            ${e.source === "kyk" || e.source === "uni" ? `<span class="src ${e.source}">${e.source === "kyk" ? "KYK" : "ÜNİ"}</span>` : ""}
            <span class="name">${esc(e.name)}${e.swapOf ? ` <span class="badge">${esc(e.swapOf)} yerine</span>` : ""}</span>
            ${e.qty !== 1 ? `<span class="qty">×${fmtQty(e.qty)}</span>` : ""}
            <span class="kcal">${fmtNum(e.kcal)}</span>
          </button>`,
          )
          .join("")}
        <button class="add-to-meal" data-add-meal="${m.id}">＋ ${m.label} ekle${list.length > 1 ? `</button><button class="add-to-meal" data-save-meal="${m.id}">☆ Bu öğünü kaydet (tek dokunuşla tekrar eklemek için)` : ""}</button>
      </div>`;
  }).join("");

  // Spor: o günün antrenmanları + son 7 günün hedefe katkısı
  $("#todaySport").innerHTML = workouts.length || targets.exerciseWeek
    ? `<div class="card meal" style="padding:0"><div class="meal-head"><h3>Spor</h3><span class="kcal">son 7 gün ${fmtNum(targets.exerciseWeek)} kcal → hedefe +${fmtNum(targets.exerciseKcal)}/gün</span></div>
        ${workouts.map((w) => `<button class="entry" data-goto-sport="1"><span class="name">🏋 ${esc(w.name)}</span><span class="qty">${fmtNum(w.minutes)} dk</span><span class="kcal">${fmtNum(w.kcal)} kcal</span></button>`).join("")}
        ${workouts.length ? "" : `<button class="add-to-meal" data-goto-sport="1">Spor sekmesine git</button>`}</div>`
    : "";
});

/** Son 7 günün özetleri (bugün hariç) için yardımcı */
async function pastDays(stats, from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = stats[d];
    if (!s || !s.kcal) continue;
    const t = await targetsFor(d);
    out.push({ date: d, kcal: s.kcal, p: s.p, goal: t.goal, meals: s.meals });
  }
  return out;
}

async function renderNotes(targets, tot, entries) {
  const notes = [];
  const today = todayISO();
  const isToday = state.date === today;

  if (!hasProfile()) {
    notes.push(`<div class="note info-note"><span class="ico">🎯</span><div class="note-body">Kalori ve protein hedefini senin için hesaplayalım (boy, kilo, adım, açık).
      <br><button class="btn primary" data-goto-settings="1">Hedefini hesapla</button></div></div>`);
  }

  // Uyarlama önerisi
  if (isToday && hasProfile()) {
    const sugg = await adaptiveSuggestion();
    if (sugg) notes.push(sugg);
  }

  // Protein uyarısı: geçmiş günler veya bugün akşam 18'den sonra
  if (targets.protein && entries.length && (state.date < today || new Date().getHours() >= 18) && tot.p < targets.proteinMin) {
    notes.push(`<div class="note warn-note"><span class="ico">🥚</span><div class="note-body"><b>Protein düşük:</b> ${fmtNum(tot.p)} g (en az ${fmtNum(targets.proteinMin)} g, hedef ${fmtNum(targets.protein)} g).
      Yoğurt, ayran, yumurta, peynir, tavuk ya da baklagil ekleyebilirsin.</div></div>`);
  }

  // Dün aşım + haftalık toplam (bütçe kaydırma yok, yalnızca bilgi)
  const stats = await db.dailyStats();
  if (isToday) {
    const y = addDays(today, -1);
    const ys = stats[y];
    const dow = (isoToDate(today).getDay() + 6) % 7; // pazartesi 0
    const monday = addDays(today, -dow);
    const week = await pastDays(stats, monday, y);
    const weekBal = week.reduce((t, d) => t + (d.kcal - d.goal), 0);
    const weekTxt = week.length ? ` · Bu hafta toplam: <b>${weekBal >= 0 ? "+" : "−"}${fmtNum(Math.abs(weekBal))} kcal</b>` : "";
    if (ys?.kcal) {
      const yt = await targetsFor(y);
      const diff = ys.kcal - yt.goal;
      if (diff > 50) {
        notes.push(`<div class="note warn-note"><span class="ico">📊</span><div class="note-body">Dün hedefi <b>${fmtNum(diff)} kcal</b> aştın${weekTxt}.</div></div>`);
      } else if (week.length) {
        notes.push(`<div class="note good-note"><span class="ico">📊</span><div class="note-body">Dün hedefin içindeydin (${diff <= 0 ? `${fmtNum(-diff)} kcal altında` : "tam sınırda"})${weekTxt}.</div></div>`);
      }
    }
  }

  // Regl sırasında / öncesinde kısa not
  if (isToday && state.profile?.sex !== "erkek") {
    const c = await cycleNoteHtml();
    if (c) notes.push(c);
  }

  // Menüden öneri (kalan kalori / protein'e göre)
  if (isToday && hasProfile()) {
    const s = await menuSuggestion(targets, tot);
    if (s) notes.push(s);
  }

  // Son 7 gün özeti
  const from = addDays(state.date, -7), to = addDays(state.date, -1);
  const last = await pastDays(stats, from, to);
  if (last.length >= 3) {
    const avg = (k) => last.reduce((t, d) => t + d[k], 0) / last.length;
    notes.push(`<div class="note"><span class="ico">🗓</span><div class="note-body">Son 7 gün (${last.length} gün kayıt): ort. <b>${fmtNum(avg("kcal"))} kcal</b> (hedef ort. ${fmtNum(avg("goal"))})${targets.protein ? ` · protein ort. <b>${fmtNum(avg("p"))} g</b> (hedef ${fmtNum(targets.protein)})` : ""}</div></div>`);
  }

  $("#todayNotes").innerHTML = notes.join("");
}

async function adaptiveSuggestion() {
  const [weights, periods, stats] = await Promise.all([db.allWeights(), db.allPeriods(), db.dailyStats()]);
  const days = Object.fromEntries(Object.entries(stats).map(([d, s]) => [d, { kcal: s.kcal, meals: s.meals, exercise: s.exercise }]));
  const r = adaptiveEstimate({ profile: state.profile, weights, periods, days, today: todayISO() });
  if (!r.ok || !r.suggest) return "";
  const dismissed = await db.getSetting("adaptDismissed", null);
  if (dismissed === r.to) return "";
  const kg = await weightAt(todayISO());
  const newGoal = computeTargets({ ...state.profile, tdeeAdjust: r.adjust }, kg).goal;
  const curGoal = computeTargets(state.profile, kg).goal;
  state.pendingAdjust = { adjust: r.adjust, to: r.to };
  return `<div class="note info-note"><span class="ico">🔁</span><div class="note-body">
    Son ${r.days} günde ortalama ${fmtNum(r.avgIntake)} kcal kaydettin, tartı trendin ${r.trendChange <= 0 ? "" : "+"}${fmtKg(r.trendChange)} kg değişti.
    Buna göre gerçek harcaman günde <b>~${fmtNum(r.baseTdee)} kcal</b> (formül ${fmtNum(r.formulaTdee)} diyordu).
    Seçtiğin açıkla yeni hedef: <b>${fmtNum(newGoal)} kcal</b> (şu an ${fmtNum(curGoal)}).
    <br><button class="btn primary" data-adapt="apply">Hedefi güncelle</button> <button class="btn" data-adapt="dismiss">Şimdi değil</button></div></div>`;
}

/** Açık menüden kalan kaloriye ve proteine göre öneri (yalnızca bugün, kaydı olmayan öğün için) */
async function menuSuggestion(targets, tot) {
  const day = state.menu?.days?.[state.date];
  if (!day) return "";
  const h = new Date().getHours();
  const cards = allCards(day).filter((c) => !tot.meals.has(c.meal) && ((c.meal === "kahvalti" && h < 11) || (c.meal === "ogle" && h < 15) || (c.meal === "aksam" && h < 21)));
  const card = cards[0];
  if (!card) return "";
  const remaining = targets.goal - tot.kcal;
  if (remaining < 150) return "";
  const items = cardItems(card, selFor(`${state.date}:${card.id}`)).map((it, idx) => ({ it, idx, ...itemKcal(it) }))
    .filter((x) => !x.it.extra && x.kcal > 0 && x.macros);
  const pNeed = Math.max(0, targets.protein - tot.p);
  // her alternatif grubundan en fazla bir yemek; önce protein/kalori oranı yüksek olanlar
  const chosen = [];
  const usedGroups = new Set();
  let k = 0, p = 0;
  for (const x of [...items].sort((a, b) => b.macros.p / b.kcal - a.macros.p / a.kcal)) {
    if (x.it.group && usedGroups.has(x.it.group)) continue;
    if (k + x.kcal > remaining) continue;
    chosen.push(x);
    if (x.it.group) usedGroups.add(x.it.group);
    k += x.kcal;
    p += x.macros.p;
  }
  if (!chosen.length) return "";
  chosen.sort((a, b) => a.idx - b.idx);
  state.suggestion = { cardId: card.id, idxs: chosen.map((x) => x.idx) };
  const skipped = items.filter((x) => !chosen.includes(x) && !(x.it.group && usedGroups.has(x.it.group)));
  return `<div class="note"><span class="ico">💡</span><div class="note-body">
    <b>${esc(mealLabel(card.meal))} önerisi</b> (kalan ${fmtNum(remaining)} kcal${pNeed ? `, ${fmtNum(pNeed)} g protein eksik` : ""}):
    ${chosen.map((x) => esc(pretty(x.it.name))).join(" + ")} — ~${fmtNum(k)} kcal, ${fmtNum(p)} g protein.
    ${skipped.length ? `<br><span class="small muted">Sığmayan: ${skipped.slice(0, 3).map((x) => esc(pretty(x.it.name))).join(", ")}</span>` : ""}
    <br><button class="btn" data-suggest="1">Seçili olarak aç</button></div></div>`;
}

async function renderWeek() {
  const stats = await db.dailyStats();
  const days = Array.from({ length: 7 }, (_, i) => addDays(state.date, i - 6));
  const goals = await Promise.all(days.map((d) => targetsFor(d).then((t) => t.goal)));
  const max = Math.max(...goals, ...days.map((d) => stats[d]?.kcal || 0)) * 1.05;
  $("#week").innerHTML = days
    .map((d, i) => {
      const v = stats[d]?.kcal || 0;
      const h = Math.max(4, Math.round((v / max) * 62));
      const cls = v > goals[i] ? "over" : v > 0 ? "filled" : "";
      return `<button data-day="${d}" class="${d === state.date ? "sel" : ""}" aria-label="${esc(fmtLong(d))}: ${fmtNum(v)} kcal">
        <span class="bar ${cls}" style="height:${h}px"></span><span class="d">${esc(fmtDayLetter(d))}</span></button>`;
    })
    .join("");
}

// ---------- Menüler ----------

/** O günün menü kartları: KYK kahvaltı, SAÜ öğle, KYK akşam (olanlar) */
function allCards(day) {
  const cards = [];
  if (day?.kyk?.kahvalti) cards.push({ id: "kyk-k", tag: "kyk", title: "KYK Kahvaltı", meal: "kahvalti", data: day.kyk.kahvalti });
  if (day?.uni) cards.push({ id: "uni", tag: "uni", title: "SAÜ Yemekhane", meal: "ogle", uni: day.uni });
  if (day?.kyk?.aksam) cards.push({ id: "kyk-a", tag: "kyk", title: "KYK Akşam", meal: "aksam", data: day.kyk.aksam });
  return cards;
}

function selFor(cardKey) {
  const s = (state.sel[cardKey] ??= { checked: {}, tab: "normal" });
  s.swaps ??= {};
  s.extras ??= [];
  return s;
}

function cardItems(card, sel) {
  if (card.uni) return (sel.tab === "diyet" ? card.uni.diyet : card.uni.normal) ?? [];
  // Al Götür seçiliyse kahvaltı kartı o paketin kalemlerini gösterir (yenenler tek tek seçilir)
  if (sel.algo) return algoItems(sel.algo);
  return card.data.items ?? [];
}

function algoItems(name) {
  return (state.algotur?.[name]?.items ?? []).map((it) => ({ ...it, st: "paket" }));
}

/** Paketin tipik toplamı: her alternatif grubundan ilk kalem + diğer kalemler */
function algoTypicalKcal(name) {
  const seen = new Set();
  let k = 0;
  for (const it of state.algotur?.[name]?.items ?? []) {
    if (it.group && seen.has(it.group)) continue;
    if (it.group) seen.add(it.group);
    k += it.kcal || 0;
  }
  return k;
}

/** Satırın geçerli hâli: değiştirildiyse yeni yemek */
function effective(card, sel, idx) {
  const it = cardItems(card, sel)[idx];
  const sw = sel.swaps[idx];
  if (!sw) return { name: pretty(it.name), ...itemKcal(it), g: it.g, desc: it.desc, orig: null };
  return {
    name: sw.name, kcal: sw.kcal ?? 0, approx: false, label: { text: "değişti", title: "Menüdeki yerine" },
    macros: sw.p != null ? { p: sw.p, c: sw.c, f: sw.f } : null, g: sw.g, orig: pretty(it.name),
  };
}

const QTY_CHIPS = [0.5, 1, 1.5, 2];

// ---------- Menü sekmesi (yalnızca görüntüleme) ----------

registerView("menus", async () => {
  const status = $("#menuStatus");
  const box = $("#menuView");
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
  await loadAlgotur();
  const cards = allCards(state.menu.days?.[state.date]);
  box.innerHTML = cards.length
    ? cards.map(menuViewHtml).join("") + `<p class="small muted center">Yediklerini eklemek için Yemek sekmesinde ＋ Ekle.</p>`
    : `<div class="card empty" style="padding:16px">Bu gün için menü bulunamadı. Hafta sonu ya da tatil olabilir, veya menü henüz yayınlanmadı.</div>`;
});

/** Menü sekmesindeki salt-okunur kart: yemekler, kalorileri, makrolar, tipik toplam */
function menuViewHtml(card) {
  const diyetVar = !!card.uni?.diyet?.length;
  const sel = { tab: diyetVar ? state.menuTab : "normal", checked: {}, swaps: {}, extras: [] };
  const items = cardItems(card, sel);
  let lastGroup = null, total = 0, hasExtra = false;
  const seen = new Set();
  const rows = items.map((it) => {
    const k = itemKcal(it);
    const orRow = it.group && it.group === lastGroup ? `<div class="mv-or">veya</div>` : "";
    lastGroup = it.group ?? null;
    if (it.extra) hasExtra = true;
    else if (!(it.group && seen.has(it.group))) {
      total += k.kcal;
      if (it.group) seen.add(it.group);
    }
    return `${orRow}<div class="mv-row ${it.extra ? "extra" : ""}">
      <span class="iname">${esc(pretty(it.name))}${k.macros && k.kcal > 0 ? `<span class="imacro">${fmtMacros(k.macros)}${it.g ? ` · ${fmtNum(it.g)} g` : ""}</span>` : ""}</span>
      <span class="ikcal">${k.approx ? "≈ " : ""}${fmtNum(k.kcal)} kcal${k.label ? ` <span class="src src-${esc(it.st ?? "site")}" title="${esc(k.label.title)}">${esc(k.label.text)}</span>` : ""}</span></div>`;
  }).join("");
  const algo = card.id === "kyk-k" && card.data.algotur?.length
    ? `<div class="mv-foot">Al Götür: ${card.data.algotur.map((n) => {
      const k = algoTypicalKcal(n);
      return `${esc(n.replace("Al Götür ", ""))}${k ? ` ~${fmtNum(k)} kcal` : ""}`;
    }).join(" · ")}</div>`
    : "";
  const seg = card.uni
    ? `<div class="seg" role="tablist">
        <button data-mtab="normal" class="${sel.tab === "normal" ? "on" : ""}">Normal</button>
        <button data-mtab="diyet" class="${sel.tab === "diyet" ? "on" : ""}" ${diyetVar ? "" : "disabled"}>Diyet</button>
      </div>`
    : "";
  const range = card.data?.range ? ` · site: ${esc(card.data.range)} kcal` : "";
  return `
    <div class="card menu-card">
      <div class="menu-head"><h3>${esc(card.title)}</h3><span class="tag ${card.tag}">${card.tag === "kyk" ? "KYK" : "ÜNİ"}</span></div>
      ${seg}
      ${items.length ? rows : `<div class="empty">Bu menüde yemek yok.</div>`}
      ${items.length ? `<div class="mv-foot">Tipik bir tabak: <b>~${fmtNum(total)} kcal</b>${hasExtra ? " (ekmek, su gibi ekstralar hariç)" : ""}${range}</div>` : ""}
      ${algo}
    </div>`;
}

// ---------- Ekle penceresi: öğün → nereden → menüden tik / başka yerden ----------

const MEAL_ICO = { kahvalti: "☕", ogle: "🍲", aksam: "🌙", ara: "🍎" };
const PLACE_OPTS = {
  kahvalti: [{ id: "kyk-k", title: "KYK kahvaltı", ico: "🏠" }],
  ogle: [{ id: "uni:normal", title: "SAÜ yemekhane", ico: "🎓" }, { id: "uni:diyet", title: "SAÜ yemekhane: diyet", ico: "🥗" }],
  // SABİS günde tek menü yayınlar; SAÜ'de akşam da aynı menü çıkar
  aksam: [{ id: "kyk-a", title: "KYK akşam", ico: "🏠" }, { id: "uni:normal", title: "SAÜ yemekhane", ico: "🎓" }, { id: "uni:diyet", title: "SAÜ yemekhane: diyet", ico: "🥗" }],
};

/** Ekle penceresini aç. meal yoksa öğün sorulur; ara öğün doğrudan "başka yerden"e gider. */
export function openFlow({ meal = null, step = null, cardId = null } = {}) {
  if (!meal) step = "meal";
  else if (meal === "ara") step = "other";
  state.flow = { step: step ?? "place", meal: meal ?? defaultMeal(), cardId };
  $("#searchInput").value = "";
  document.body.classList.add("flow-open");
  $("#addFlow").hidden = false;
  $("#addFlow").scrollTop = 0;
  render();
}

function hideFlow() {
  state.flow = null;
  $("#addFlow").hidden = true;
  document.body.classList.remove("flow-open");
}

export function closeFlow() {
  hideFlow();
  render();
}

function flowBack() {
  const f = state.flow;
  if (!f) return;
  if (f.step === "menu" || (f.step === "other" && f.meal !== "ara")) f.step = "place";
  else if (f.step === "place" || f.step === "other") f.step = "meal";
  else return closeFlow();
  $("#addFlow").scrollTop = 0;
  render();
}

/** Ekleme bitti: pencereyi kapat, Yemek ekranına dön, "Geri al" ile bildir */
export async function afterAdd(ids, msg) {
  hideFlow();
  if (state.view !== "today") setView("today");
  else await render();
  toast(msg, 5000, ids?.length ? {
    label: "Geri al",
    fn: async () => {
      for (const id of ids) await db.deleteEntry(id);
      toast("Geri alındı");
      render();
    },
  } : null);
}

registerFlow(async () => {
  const f = state.flow;
  state.addMeal = f.meal;
  $("#flowTitle").textContent = f.step === "meal" ? "Ne ekliyorsun?" : mealLabel(f.meal);
  $("#flowSub").textContent = `${dayName(state.date)} · ${fmtShort(state.date)}`;
  $("#flowBack").style.visibility = f.step === "meal" ? "hidden" : "";
  const pick = $("#flowPick"), menu = $("#menuCards"), other = $("#flowOther");
  pick.hidden = !(f.step === "meal" || f.step === "place");
  menu.hidden = f.step !== "menu";
  other.hidden = f.step !== "other";
  pick.innerHTML = f.step === "meal" ? await mealStepHtml() : f.step === "place" ? await placeStepHtml(f.meal) : "";
  if (f.step === "menu") await renderFlowMenu();
  else menu.innerHTML = "";
  if (f.step === "other") await renderAdd();
});

const fromMenu = (e) => e.source === "kyk" || e.source === "uni";

async function mealStepHtml() {
  const entries = await db.entriesFor(state.date);
  return `<p class="flow-q">Hangi öğün?</p>` + MEALS.map((m) => {
    const k = entries.filter((e) => e.meal === m.id).reduce((t, e) => t + e.kcal, 0);
    return `<button class="opt ${m.id === state.flow.meal ? "def" : ""}" data-fmeal="${m.id}">
      <span class="oico">${MEAL_ICO[m.id]}</span>
      <span class="otext"><span class="otitle">${m.label}</span>${k ? `<span class="osub">şu ana kadar ${fmtNum(k)} kcal</span>` : ""}</span>
      <span class="arrow">›</span></button>`;
  }).join("");
}

async function placeStepHtml(meal) {
  const day = state.menu?.days?.[state.date];
  const done = (await db.entriesFor(state.date)).filter((e) => e.meal === meal && fromMenu(e));
  const doneK = done.reduce((t, e) => t + e.kcal, 0);
  const last = (await db.getSetting("lastPlace", {}))[meal];
  const opts = (PLACE_OPTS[meal] ?? []).map((o) => {
    const [cardId, tab = "normal"] = o.id.split(":");
    const card = allCards(day).find((c) => c.id === cardId);
    const items = card ? cardItems(card, { tab, checked: {}, swaps: {}, extras: [] }) : [];
    const preview = items.filter((it) => !it.extra).slice(0, 4).map((it) => pretty(it.name)).join(", ");
    const tag = cardId === "uni" ? "uni" : "kyk";
    return {
      id: o.id, ico: o.ico, title: o.title, disabled: !items.length,
      sub: items.length ? preview : "Bu gün menü yok",
      done: done.some((e) => e.source === tag) ? `✓ eklendi · ${fmtNum(doneK)} kcal` : "",
    };
  });
  opts.push({ id: "other", ico: "🍴", title: "Başka yerden", sub: "Arama, barkod, yaz/foto, kayıtlı öğün, elle" });
  const li = opts.findIndex((o) => o.id === last && !o.disabled);
  if (li > 0) opts.unshift(...opts.splice(li, 1));
  const def = opts.find((o) => !o.disabled)?.id;
  return `<p class="flow-q">Nereden?</p>` + opts.map((o) => `
    <button class="opt ${o.id === def ? "def" : ""}" data-fplace="${o.id}" ${o.disabled ? "disabled" : ""}>
      <span class="oico">${o.ico}</span>
      <span class="otext"><span class="otitle">${esc(o.title)}</span><span class="osub">${esc(o.sub)}</span></span>
      ${o.done ? `<span class="odone">${esc(o.done)}</span>` : `<span class="arrow">›</span>`}
    </button>`).join("");
}

async function choosePlace(id) {
  const f = state.flow;
  if (id !== "other") {
    const [cardId, tab] = id.split(":");
    const tag = cardId === "uni" ? "uni" : "kyk";
    const done = (await db.entriesFor(state.date)).filter((e) => e.meal === f.meal && e.source === tag);
    if (done.length && !confirm(`${mealLabel(f.meal)} menüsünden zaten ${fmtNum(done.reduce((t, e) => t + e.kcal, 0))} kcal eklenmiş (${done.map((e) => e.name).slice(0, 3).join(", ")}).\n\nYine de eklensin mi? Düzeltmek için Yemek ekranında kayda dokunabilirsin.`)) return;
    if (tab) {
      const sel = selFor(`${state.date}:${cardId}`);
      if (sel.tab !== tab) {
        sel.tab = tab;
        sel.checked = {};
        sel.swaps = {};
      }
    }
    f.cardId = cardId;
    f.step = "menu";
  } else {
    f.step = "other";
  }
  await db.setSetting("lastPlace", { ...(await db.getSetting("lastPlace", {})), [f.meal]: id });
  $("#addFlow").scrollTop = 0;
  render();
}

async function renderFlowMenu() {
  const card = cardById(state.flow.cardId);
  const box = $("#menuCards");
  if (!card) {
    box.innerHTML = `<div class="card empty" style="padding:16px">Bu gün için menü yok.</div>`;
    return;
  }
  const algotur = await loadAlgotur();
  const entries = await db.entriesFor(state.date);
  const logged = new Set(entries.map((e) => `${e.meal}|${lower(e.name)}`));
  box.innerHTML = cardHtml(card, logged, algotur);
}

function cardHtml(card, logged, algotur) {
  const key = `${state.date}:${card.id}`;
  const sel = selFor(key);
  const items = cardItems(card, sel);
  let lastGroup = null;
  const rows = items
    .map((it, idx) => {
      const ef = effective(card, sel, idx);
      const qty = sel.checked[idx];
      const checked = qty != null;
      const already = logged.has(`${card.meal}|${lower(ef.name)}`);
      const orRow = it.group && it.group === lastGroup ? `<div class="alt-or">veya</div>` : "";
      lastGroup = it.group ?? null;
      const chips = QTY_CHIPS.map((q) => `<button type="button" data-q="${q}" data-card="${card.id}" data-idx="${idx}" class="${qty === q ? "on" : ""}">${fmtQty(q)}</button>`).join("")
        + (ef.g ? `<button type="button" data-grams="1" data-card="${card.id}" data-idx="${idx}" class="${qty != null && !QTY_CHIPS.includes(qty) ? "on" : ""}">${qty != null && !QTY_CHIPS.includes(qty) ? `${fmtNum(qty * ef.g)} g` : "g"}</button>` : "");
      return `${orRow}
      <div class="item ${checked ? "checked" : ""} ${it.extra ? "extra" : ""}">
        <input type="checkbox" id="c-${card.id}-${idx}" data-card="${card.id}" data-idx="${idx}" ${checked ? "checked" : ""} />
        <label for="c-${card.id}-${idx}">
          <span class="iname">${esc(ef.name)}</span>
          ${ef.orig ? `<span class="swapped">menüde: ${esc(ef.orig)}</span>` : ef.desc ? `<span class="swapped">${esc(ef.desc)}</span>` : ""}
          <span class="ikcal">${ef.approx ? "≈ " : ""}${fmtNum(ef.kcal)} kcal${ef.label ? ` <span class="src src-${esc(ef.orig ? "elle" : it.st ?? "site")}" title="${esc(ef.label.title)}">${esc(ef.label.text)}</span>` : ""}${already ? " · ✓ eklendi" : ""}</span>
          ${ef.macros && ef.kcal > 0 ? `<span class="imacro">${fmtMacros(ef.macros)}${ef.g ? ` · ${fmtNum(ef.g)} g porsiyon` : ""}</span>` : ""}
        </label>
        <div class="item-tools">
          <div class="qchips">${chips}</div>
          ${it.extra ? "" : `<button type="button" class="tool-btn" data-swap="${idx}" data-card="${card.id}">${ef.orig ? "geri al" : "değiştir"}</button>`}
        </div>
      </div>`;
    })
    .join("");

  const extras = sel.extras.map((x, i) => `
      <div class="item checked">
        <input type="checkbox" checked data-extra-del="${i}" data-card="${card.id}" />
        <label><span class="iname">${esc(x.name)}</span><span class="ikcal">${fmtNum(x.kcal * x.qty)} kcal · eklenen</span>
          ${x.p != null ? `<span class="imacro">${fmtMacros({ p: x.p, c: x.c, f: x.f }, x.qty)}</span>` : ""}</label>
        <div class="item-tools"><div class="qchips">${QTY_CHIPS.map((q) => `<button type="button" data-xq="${q}" data-xi="${i}" data-card="${card.id}" class="${x.qty === q ? "on" : ""}">${fmtQty(q)}</button>`).join("")}</div></div>
      </div>`).join("");

  // KYK kahvaltı: Al Götür (seçilince kart o paketin kalemlerine döner)
  let algo = "";
  if (card.id === "kyk-k" && card.data.algotur?.length) {
    algo = `<div class="algotur" style="border-top:0;border-bottom:1px solid var(--line)"><div class="algotur-title">${sel.algo ? `${esc(sel.algo)}: yediklerini işaretle` : "Al Götür paket aldıysan:"}</div><div class="chips">${card.data.algotur
      .map((n) => {
        const k = algoTypicalKcal(n);
        return `<button class="chip ${sel.algo === n ? "on" : ""}" data-algo="${esc(n)}" data-card="${card.id}">${esc(n.replace("Al Götür ", ""))}${k ? ` · ~${fmtNum(k)} kcal` : ""}</button>`;
      }).join("")}${sel.algo ? `<button class="chip" data-algo="${esc(sel.algo)}" data-card="${card.id}">← Normal kahvaltı</button>` : ""}</div>
      ${sel.algo && !algotur[sel.algo]?.items?.length ? `<p class="small muted" style="margin:6px 0 0">Bu paketin içeriği girilmemiş; "Menüde olmayan bir şey ekle" ile yaz.</p>` : ""}</div>`;
  }

  const { sum, count } = selectionTotals(card, sel);
  const range = card.data?.range && !sel.algo ? `<span class="range">Site: ${esc(card.data.range)} kcal</span>` : "";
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
      ${algo}
      ${items.length ? rows : `<div class="empty">Bu menüde yemek yok.</div>`}
      ${extras}
      <button class="add-extra" data-extra="${card.id}">＋ Menüde olmayan bir şey ekle</button>
      <div class="menu-foot">
        <span>${range || ""} <span class="sum">${count ? fmtNum(sum) + " kcal" : ""}</span></span>
        <button class="btn primary" data-addcard="${card.id}" ${count ? "" : "disabled"}>
          ${count ? `${count} kalemi ${esc(mealDat(card.meal))} ekle` : "Yediklerini seç"}
        </button>
      </div>
    </div>`;
}

function selectionTotals(card, sel) {
  let sum = 0, count = 0;
  for (const [i, q] of Object.entries(sel.checked)) {
    if (!cardItems(card, sel)[i]) continue;
    sum += effective(card, sel, Number(i)).kcal * q;
    count++;
  }
  for (const x of sel.extras) {
    sum += x.kcal * x.qty;
    count++;
  }
  return { sum, count };
}

/** Kart; Ekle penceresi açıksa öğün pencerede seçilen öğündür (ör. SAÜ menüsü akşam yemeğine) */
function cardById(cardId) {
  const card = allCards(state.menu?.days?.[state.date]).find((c) => c.id === cardId);
  return card && state.flow?.meal && state.flow.meal !== "ara" ? { ...card, meal: state.flow.meal } : card;
}

function toggleMenuItem(cardId, idx, on) {
  const card = cardById(cardId);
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
  const card = cardById(cardId);
  if (!card) return;
  const sel = selFor(`${state.date}:${cardId}`);
  const items = cardItems(card, sel);
  const place = card.tag === "uni" ? "sau" : "kyk";
  const list = [];
  for (const [i, qty] of Object.entries(sel.checked)) {
    if (!items[i]) continue;
    const ef = effective(card, sel, Number(i));
    list.push({
      date: state.date, meal: card.meal, name: ef.name, kcalPer: ef.kcal, qty, source: card.tag, place,
      ...(ef.macros ? { proteinPer: ef.macros.p, carbPer: ef.macros.c, fatPer: ef.macros.f } : {}),
      ...(ef.orig ? { swapOf: ef.orig } : {}),
    });
  }
  for (const x of sel.extras) {
    list.push({ date: state.date, meal: card.meal, name: x.name, kcalPer: x.kcal, qty: x.qty, source: "db", place,
      ...(x.p != null ? { proteinPer: x.p, carbPer: x.c, fatPer: x.f } : {}) });
  }
  if (!list.length) return;
  const ids = await db.addEntries(list);
  const total = list.reduce((t, e) => t + e.kcalPer * e.qty, 0);
  sel.checked = {};
  sel.swaps = {};
  sel.extras = [];
  sel.algo = null;
  afterAdd(ids, `${mealLabel(card.meal)}: +${fmtNum(total)} kcal eklendi`);
}

async function swapItem(cardId, idx) {
  const card = cardById(cardId);
  const sel = selFor(`${state.date}:${cardId}`);
  if (sel.swaps[idx]) {
    delete sel.swaps[idx];
    return render();
  }
  const it = cardItems(card, sel)[idx];
  const t = await typeOf(it.name);
  openFoodPicker({
    title: `"${pretty(it.name)}" yerine`,
    hint: "Ne vardı? Yazmaya başla; önce aynı türdeki yemekhane yemekleri çıkar. Bulamazsan yapay zekâya sorabilirsin.",
    prefGroup: t ? typeGroup(t) : null,
    prefSrc: card.tag === "uni" ? "u" : "k",
    onPick: (food) => {
      sel.swaps[idx] = food;
      toggleMenuItem(cardId, idx, true);
      render();
    },
  });
}

function addExtra(cardId) {
  const card = cardById(cardId);
  const sel = selFor(`${state.date}:${cardId}`);
  openFoodPicker({
    title: `${mealLabel(card.meal)}: menüde olmayan`,
    hint: "Örn. ayran, meyve, ekstra ekmek…",
    prefSrc: card.tag === "uni" ? "u" : "k",
    onPick: (food) => {
      sel.extras.push({ ...food, qty: 1 });
      render();
    },
  });
}

// ---------- Ayarlar ----------

function profileFromForm(f) {
  const val = (n) => f.elements[n]?.value ?? "";
  return {
    sex: f.querySelector('input[name="sex"]:checked')?.value ?? "",
    age: parseNum(val("age")) || 0,
    heightCm: parseNum(val("heightCm")) || 0,
    steps: parseNum(val("steps")) || 0,
    lifestyle: val("lifestyle"),
    deficit: val("deficit") === "" ? -1 : parseNum(val("deficit")),
    dietStart: val("dietStart") || null,
    startWeight: parseNum(val("startWeight")) || null,
    weight: parseNum(val("weight")) || 0,
  };
}

async function renderDeficitPreview() {
  const f = $("#profileForm");
  const p = profileFromForm(f);
  const out = $("#deficitPreview");
  if (!(p.sex && p.age && p.heightCm && p.weight && (p.steps || p.lifestyle))) {
    out.textContent = "Bilgileri doldurdukça hedefin burada görünecek.";
    return;
  }
  const base = computeTargets({ ...p, deficit: 0, tdeeAdjust: state.profile?.tdeeAdjust ?? 0 }, p.weight);
  const sel = f.elements.deficit;
  const cur = sel.value;
  sel.innerHTML = `<option value="">— seç —</option>` + DEFICIT_OPTIONS.map((d) => {
    const t = computeTargets({ ...p, deficit: d, tdeeAdjust: state.profile?.tdeeAdjust ?? 0 }, p.weight);
    return `<option value="${d}" ${String(d) === cur ? "selected" : ""}>${d} kcal → hedef ${fmtNum(t.goal)} · ~${fmtKg(t.weeklyLossKg, 2)} kg/hafta${t.floored ? " (alt sınır)" : ""}</option>`;
  }).join("");
  if (p.deficit >= 0) {
    const t = computeTargets({ ...p, tdeeAdjust: state.profile?.tdeeAdjust ?? 0 }, p.weight);
    out.innerHTML = `Günlük harcaman ~<b>${fmtNum(t.tdee)}</b> kcal → hedef <b>${fmtNum(t.goal)} kcal</b>, protein <b>${t.protein} g</b>.
      İlk haftalarda ~${fmtKg(t.weeklyLossKg, 2)} kg/hafta beklenir.${t.floored ? ` <span class="warn">Hedef ${MIN_KCAL[p.sex]} kcal alt sınırına çekildi.</span>` : ""}${t.deficitWarn ? ` <span class="warn">Açık, harcamanın %25'inden fazla; zorlayabilir.</span>` : ""}`;
  } else {
    out.textContent = `Günlük harcaman ~${fmtNum(base.tdee)} kcal. Bir açık seç.`;
  }
}

async function renderGoalExplain() {
  const card = $("#goalExplainCard");
  if (!hasProfile()) {
    card.hidden = true;
    return;
  }
  const p = state.profile;
  const kg = await weightAt(todayISO());
  if (!kg) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const t = computeTargets(p, kg);
  const act = activity(p);
  $("#goalSummary").innerHTML = `<div class="kv">
    <span>Günlük kalori hedefi</span><span>${fmtNum(t.goal)} kcal</span>
    <span>Protein hedefi (en az)</span><span>${t.protein} g (${t.proteinMin} g)</span>
    <span>Beklenen kayıp</span><span>~${fmtKg(t.weeklyLossKg, 2)} kg/hafta</span>
  </div><p class="small muted" style="margin:4px 0 0">Spor: son 7 günde yaptığın antrenmanların net kalorisi 7'ye bölünüp her günün hedefine eklenir (4 gün spor yaptıysan haftanın tamamına yayılır).</p>`;
  $("#goalExplain").innerHTML = `
    <p><b>1. Dinlenirken harcanan (Mifflin-St Jeor):</b> 10 × ${fmtKg(kg)} kg + 6,25 × ${p.heightCm} cm − 5 × ${p.age} yaş ${p.sex === "erkek" ? "+ 5" : "− 161"} = <b>${fmtNum(bmrMSJ(p, kg))} kcal</b>. Kilo trendin kullanılır.</p>
    <p><b>2. Günlük harcama:</b> × ${String(act.factor).replace(".", ",")} (${esc(act.label)}${p.steps ? `, günde ~${fmtNum(p.steps)} adım` : ""}) = ${fmtNum(t.tdeeFormula)} kcal${p.tdeeAdjust ? `, gerçek verilerle düzeltme ${p.tdeeAdjust > 0 ? "+" : "−"}${fmtNum(Math.abs(p.tdeeAdjust))} → <b>${fmtNum(t.tdee)}</b>` : ""}.</p>
    <p><b>3. Hedef:</b> ${fmtNum(t.tdee)} − ${t.deficit} açık = <b>${fmtNum(t.goal)} kcal</b>${t.floored ? ` (alt sınır ${t.floor})` : ""}.</p>
    <p><b>4. 1 kg kaç kalori:</b> Vücut yağın ~%${fmtNum(bodyFatPct(p, kg))} tahmin ediliyor (Deurenberg); verilen kilonun bir kısmı kas/su olduğundan 1 kg ≈ <b>${fmtNum(energyPerKg(p, kg))} kcal</b> (Hall 2008; 7700 kuralı yerine).</p>
    <p><b>5. Protein:</b> 1,4 g × ${fmtKg(Math.min(kg, bmi25Weight(p.heightCm)))} kg (mevcut kilo ile BMI 25 kilosundan küçüğü) = ${t.protein} g; 1,0 g × ${fmtKg(kg)} = ${t.proteinMin} g altı "düşük" sayılır.</p>
    <p><b>6. Kendini düzeltme:</b> En az 21 gün kayıt (günde ≥2 öğün) ve haftada ≥2 tartı olunca, ortalama kayıtlı kalori ile tartı trendinden gerçek harcaman hesaplanır. Fark 100 kcal'den büyükse yeni hedef önerilir; sen onaylarsan uygulanır. Regl günleri tartı trendini az etkiler.</p>`;
}

registerView("settings", async () => {
  const f = $("#profileForm");
  const p = state.profile ?? {};
  for (const r of f.querySelectorAll('input[name="sex"]')) r.checked = r.value === p.sex;
  f.age.value = p.age || "";
  f.heightCm.value = p.heightCm || "";
  const kg = await weightAt(todayISO());
  f.weight.value = kg ? fmtKg(kg) : "";
  f.steps.value = p.steps || "";
  f.lifestyle.value = p.lifestyle || "";
  f.deficit.innerHTML = `<option value="">— seç —</option>` + DEFICIT_OPTIONS.map((d) => `<option value="${d}">${d} kcal</option>`).join("");
  f.deficit.value = p.deficit >= 0 ? String(p.deficit) : "";
  f.dietStart.value = p.dietStart || "";
  f.startWeight.value = p.startWeight ? fmtKg(p.startWeight) : "";
  await renderDeficitPreview();
  await renderGoalExplain();

  const key = await db.getSetting("geminiKey", "");
  $("#geminiForm").key.value = key ? "••••••••" + key.slice(-4) : "";
  $("#geminiStatus").textContent = key ? `Kayıtlı (${(await db.getSetting("geminiModel", "")) || "model ilk kullanımda seçilecek"}).` : "Anahtar yok: yazı/foto ile ekleme kapalı.";

  $("#aiMode").value = await db.getSetting("aiMode", "hizli");
  await renderPush();
  const tkey = await db.getSetting("tavilyKey", "");
  $("#tavilyForm").key.value = tkey ? "••••••••" + tkey.slice(-4) : "";
  $("#tavilyStatus").textContent = tkey ? "Kayıtlı: yapay zekâ önce internette arar." : "Anahtar yok: yapay zekâ internette aramadan tahmin eder.";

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
    return s.ok ? `${label}: ✓ ${fmt(s.updated)}${s.via ? ` (${s.via})` : ""}` : `${label}: ✗ son deneme başarısız (${fmt(s.failed)})`;
  };
  $("#dataStatus").innerHTML = [src("uni", "Üniversite"), src("kyk", "KYK")].map(esc).join("<br>");
});

async function saveProfile(ev) {
  ev.preventDefault();
  const f = ev.target;
  const p = profileFromForm(f);
  if (!(p.sex === "kadin" || p.sex === "erkek")) return toast("Cinsiyet seç");
  if (!(p.age >= 14 && p.age <= 90)) return toast("Yaş 14–90 arası olmalı");
  if (!(p.heightCm >= 120 && p.heightCm <= 220)) return toast("Boy 120–220 cm arası olmalı");
  if (!(p.weight >= 30 && p.weight <= 300)) return toast("Kilo 30–300 kg arası olmalı");
  if (!p.steps && !p.lifestyle) return toast("Adım sayısı ya da gün içi hareket seç");
  if (!(p.deficit >= 0)) return toast("Günlük kalori açığı seç");
  const today = todayISO();
  const profile = {
    sex: p.sex, age: p.age, heightCm: p.heightCm, steps: p.steps || 0, lifestyle: p.steps ? "" : p.lifestyle,
    deficit: p.deficit, dietStart: p.dietStart, startWeight: p.startWeight, weight: p.weight,
    tdeeAdjust: state.profile?.tdeeAdjust ?? 0,
  };
  if (!profileComplete(profile)) return toast("Eksik bilgi var");
  // kilo değiştiyse bugünün tartısı olarak kaydet
  const last = (await db.allWeights()).filter((w) => w.date <= today).pop();
  if (!last || Math.abs(last.kg - p.weight) >= 0.05) await db.saveWeight(today, p.weight);
  if (p.dietStart && p.startWeight && p.dietStart < today) {
    const ws = await db.allWeights();
    if (!ws.some((w) => w.date === p.dietStart)) await db.saveWeight(p.dietStart, p.startWeight);
  }
  await db.setSetting("profile", profile);
  state.profile = profile;
  toast("Hedefin kaydedildi");
  render();
}

// ---------- alt sayfa (yemek ekle / düzenle) ----------

export function openSheet(opts) {
  state.sheet = opts;
  $("#toast").hidden = true;
  const f = $("#sheetForm");
  $("#sheetTitle").textContent = opts.mode === "edit" ? "Düzenle" : "Ekle";
  f.name.value = opts.name ?? "";
  f.kcalPer.value = opts.kcalPer ?? "";
  f.qty.value = opts.qty ?? 1;
  const mac = (v) => (v == null ? "" : String(Math.round(v * 10) / 10).replace(".", ","));
  f.proteinPer.value = mac(opts.proteinPer);
  f.carbPer.value = mac(opts.carbPer);
  f.fatPer.value = mac(opts.fatPer);
  $("#sheetMacros").open = opts.proteinPer != null;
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
  if (!state.modal) $("#sheetBackdrop").hidden = true;
}

function updateSheetTotal() {
  const f = $("#sheetForm");
  const q = Number(f.qty.value) || 0;
  const t = (Number(f.kcalPer.value) || 0) * q;
  const p = parseNum(f.proteinPer.value);
  $("#sheetTotal").textContent = `Toplam: ${fmtNum(t)} kcal${Number.isFinite(p) && p > 0 ? ` · ${fmtNum(p * q)} g protein` : ""}`;
}

export function renderMealChips(container, selected, attr) {
  container.innerHTML = MEALS.map(
    (m) => `<button type="button" class="chip ${m.id === selected ? "on" : ""}" role="radio" aria-checked="${m.id === selected}" ${attr}="${m.id}">${m.label}</button>`,
  ).join("");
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
  $$(".tab").forEach((t) => (t.onclick = () => setView(t.dataset.tab)));

  // Bugün
  $("#view-today").addEventListener("click", async (ev) => {
    const t = ev.target;
    const day = t.closest("[data-day]");
    if (day) return changeDate(day.dataset.day);
    const add = t.closest("[data-add-meal]");
    if (add) return openFlow({ meal: add.dataset.addMeal });
    const save = t.closest("[data-save-meal]");
    if (save) {
      const list = (await db.entriesFor(state.date)).filter((e) => e.meal === save.dataset.saveMeal);
      const name = prompt("Öğüne bir ad ver (ör. KYK kahvaltım):", `${mealLabel(save.dataset.saveMeal)} ${fmtNum(list.reduce((s, e) => s + e.kcal, 0))} kcal`);
      if (!name) return;
      await db.saveMeal({ name, items: list.map(({ id, date, meal, createdAt, kcal, ...rest }) => rest) });
      return toast("Kaydedildi: Ekle → Başka yerden → Kayıtlı öğünler");
    }
    if (t.closest("[data-goto-settings]")) return setView("settings");
    if (t.closest("[data-goto-sport]")) return setView("sport");
    const adapt = t.closest("[data-adapt]");
    if (adapt && state.pendingAdjust) {
      if (adapt.dataset.adapt === "apply") {
        state.profile = { ...state.profile, tdeeAdjust: state.pendingAdjust.adjust };
        await db.setSetting("profile", state.profile);
        toast("Hedef güncellendi");
      } else {
        await db.setSetting("adaptDismissed", state.pendingAdjust.to);
      }
      return render();
    }
    if (t.closest("[data-suggest]") && state.suggestion) {
      const { cardId, idxs } = state.suggestion;
      const sel = selFor(`${state.date}:${cardId}`);
      sel.checked = {};
      for (const i of idxs) toggleMenuItem(cardId, i, true);
      return openFlow({ meal: cardById(cardId)?.meal, step: "menu", cardId });
    }
    const edit = t.closest("[data-edit]");
    if (edit) {
      const e = (await db.entriesFor(state.date)).find((x) => x.id === edit.dataset.edit);
      if (e) openSheet({ mode: "edit", ...e });
    }
  });

  // Yemek → Ekle
  $("#addBtn").onclick = () => openFlow();
  $("#flowBack").onclick = flowBack;
  $("#flowClose").onclick = closeFlow;
  $("#flowPick").addEventListener("click", (ev) => {
    const m = ev.target.closest("[data-fmeal]");
    if (m) {
      state.flow.meal = m.dataset.fmeal;
      state.flow.step = m.dataset.fmeal === "ara" ? "other" : "place";
      return render();
    }
    const p = ev.target.closest("[data-fplace]");
    if (p && !p.disabled) choosePlace(p.dataset.fplace);
  });

  // Menü sekmesi (yalnızca görüntüleme)
  $("#menuView").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-mtab]");
    if (!b) return;
    state.menuTab = b.dataset.mtab;
    render();
  });

  // Ekle penceresindeki menü kartı
  $("#menuCards").addEventListener("change", (ev) => {
    const cb = ev.target.closest('input[type="checkbox"][data-card]');
    if (!cb) return;
    if (cb.dataset.extraDel != null) {
      selFor(`${state.date}:${cb.dataset.card}`).extras.splice(Number(cb.dataset.extraDel), 1);
      return render();
    }
    toggleMenuItem(cb.dataset.card, Number(cb.dataset.idx), cb.checked);
    render();
  });
  $("#menuCards").addEventListener("click", (ev) => {
    const t = ev.target;
    const q = t.closest("[data-q]");
    if (q) {
      const sel = selFor(`${state.date}:${q.dataset.card}`);
      sel.checked[Number(q.dataset.idx)] = Number(q.dataset.q);
      return render();
    }
    const g = t.closest("[data-grams]");
    if (g) {
      const card = cardById(g.dataset.card);
      const sel = selFor(`${state.date}:${g.dataset.card}`);
      const idx = Number(g.dataset.idx);
      const ef = effective(card, sel, idx);
      const v = parseNum(prompt(`${ef.name}: kaç gram? (standart porsiyon ${fmtNum(ef.g)} g)`, String(Math.round((sel.checked[idx] ?? 1) * ef.g))));
      if (v > 0) sel.checked[idx] = Math.round((v / ef.g) * 100) / 100;
      return render();
    }
    const xq = t.closest("[data-xq]");
    if (xq) {
      selFor(`${state.date}:${xq.dataset.card}`).extras[Number(xq.dataset.xi)].qty = Number(xq.dataset.xq);
      return render();
    }
    const sw = t.closest("[data-swap]");
    if (sw) return swapItem(sw.dataset.card, Number(sw.dataset.swap));
    const ex = t.closest("[data-extra]");
    if (ex) return addExtra(ex.dataset.extra);
    const al = t.closest("[data-algo]");
    if (al) {
      const sel = selFor(`${state.date}:${al.dataset.card}`);
      sel.algo = sel.algo === al.dataset.algo ? null : al.dataset.algo;
      // Al Götür ile normal kahvaltının satırları farklı: seçimler sıfırlanır
      sel.checked = {};
      sel.swaps = {};
      return render();
    }
    const tab = t.closest("[data-tabsel]");
    if (tab) {
      const sel = selFor(`${state.date}:${tab.dataset.card}`);
      if (sel.tab !== tab.dataset.tabsel) {
        sel.tab = tab.dataset.tabsel;
        sel.checked = {};
        sel.swaps = {};
      }
      return render();
    }
    const addBtn = t.closest("[data-addcard]");
    if (addBtn) addCard(addBtn.dataset.addcard);
  });

  // Alt sayfa
  $("#sheetBackdrop").onclick = () => {
    if (state.sheet) closeSheet();
    else closeModal();
  };
  $("#modalClose").onclick = closeModal;
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (state.sheet) closeSheet();
    else if (state.modal) closeModal();
    else if (state.flow) closeFlow();
  });
  $("#sheetForm").addEventListener("input", updateSheetTotal);
  $("#sheetForm").addEventListener("click", (ev) => {
    const step = ev.target.closest("[data-step]");
    if (step) {
      const q = $("#sheetForm").qty;
      q.value = Math.min(20, Math.max(0.25, (Number(q.value) || 1) + Number(step.dataset.step)));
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
    const macro = (n) => {
      const v = parseNum(f[n].value);
      return f[n].value.trim() !== "" && Number.isFinite(v) && v >= 0 ? v : undefined;
    };
    const data = {
      name: f.name.value.trim(), kcalPer: Number(f.kcalPer.value) || 0, qty: Number(f.qty.value) || 1, meal: s.meal,
      proteinPer: macro("proteinPer"), carbPer: macro("carbPer"), fatPer: macro("fatPer"),
    };
    for (const k of ["proteinPer", "carbPer", "fatPer"]) if (data[k] === undefined) delete data[k];
    if (s.mode === "edit") {
      await db.updateEntry(s.id, data);
      toast("Kaydedildi");
    } else {
      const ids = await db.addEntries([{ ...data, date: state.date, source: s.source || "db", place: s.place, swapOf: s.swapOf }]);
      // dışarıda / elle eklenenler kişisel listeye
      if (s.remember !== false && (s.source ?? "db") !== "kyk" && (s.source ?? "db") !== "uni") {
        await db.saveMyFood({ name: data.name, place: s.placeName, kcal: data.kcalPer, p: data.proteinPer, c: data.carbPer, f: data.fatPer, portion: s.portion, source: s.source || "elle" });
      }
      $("#searchInput").value = "";
      closeSheet();
      return afterAdd(ids, `${mealLabel(s.meal)}: ${data.name} eklendi`);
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
  $("#profileForm").addEventListener("submit", saveProfile);
  $("#profileForm").addEventListener("input", (ev) => {
    if (ev.target.name !== "deficit") renderDeficitPreview();
  });
  $("#profileForm").addEventListener("change", (ev) => {
    if (ev.target.name === "deficit" || ev.target.name === "sex" || ev.target.name === "lifestyle") renderDeficitPreview();
  });
  $("#geminiForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const v = ev.target.key.value.trim();
    if (v.startsWith("••")) return toast("Anahtar zaten kayıtlı");
    await db.setSetting("geminiKey", v);
    await db.setSetting("geminiModel", null);
    await db.setSetting("geminiFastModel", null);
    await db.setSetting("geminiFastModelOff", 0);
    await db.setSetting("geminiMidModel", null);
    await db.setSetting("geminiMidModelOff", 0);
    toast(v ? "Anahtar kaydedildi" : "Anahtar silindi");
    render();
  });
  $("#pushBtn").onclick = async () => {
    try {
      if (await push.currentSubscription()) {
        await push.disablePush();
        await db.setSetting("pushSub", null);
        toast("Bildirimler kapatıldı");
      } else {
        const sub = await push.enablePush();
        await db.setSetting("pushSub", sub);
        toast("Bildirimler açıldı");
      }
    } catch (err) {
      toast(err.message || String(err));
    }
    renderPush();
  };
  $("#pushCopy").onclick = async () => {
    const t = $("#pushSubText");
    try {
      await navigator.clipboard.writeText(t.value);
      toast("Kopyalandı");
    } catch {
      t.select();
      toast("Seçildi: Kopyala'ya bas");
    }
  };
  $("#pushTest").onclick = async () => {
    await push.testNotification();
    toast("Deneme bildirimi gönderildi");
  };
  $("#aiMode").addEventListener("change", async (ev) => {
    await db.setSetting("aiMode", ev.target.value);
    toast(ev.target.value === "dikkatli" ? "Dikkatli mod: en güçlü model (yavaş)" : "Hızlı mod");
  });
  $("#tavilyForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const v = ev.target.key.value.trim();
    if (v.startsWith("••")) return toast("Anahtar zaten kayıtlı");
    await db.setSetting("tavilyKey", v);
    toast(v ? "Arama anahtarı kaydedildi" : "Arama anahtarı silindi");
    render();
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
      await loadProfile();
      toast(`${n} kayıt içe aktarıldı`);
      render();
    } catch (err) {
      toast(err.message || "Dosya okunamadı");
    }
  });
  $("#wipeBtn").onclick = async () => {
    if (!confirm("Tüm kayıtların, tartıların, spor programın ve ayarların bu telefondan silinecek. Emin misin?")) return;
    await db.wipeAll();
    await loadProfile();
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

/** Ayarlar → Akşam bildirimi kartı */
async function renderPush() {
  const status = $("#pushStatus"), btn = $("#pushBtn"), setup = $("#pushSetup");
  if (!push.pushSupported()) {
    status.textContent = push.isStandalone() ? "Bu cihaz bildirimleri desteklemiyor (iOS 16.4 ve sonrası gerekir)." : "Önce uygulamayı Ana Ekrana ekle ve oradan aç; iPhone bildirimleri yalnızca öyle izin veriyor.";
    btn.hidden = true;
    setup.hidden = true;
    return;
  }
  const sub = await push.currentSubscription().catch(() => null);
  btn.hidden = false;
  btn.textContent = sub ? "Bildirimleri kapat" : "Bildirimleri aç";
  status.textContent = sub ? "Açık. Her akşam ~21:00'de gelir (GitHub birkaç dakika geciktirebilir)." : "Kapalı.";
  setup.hidden = !sub;
  if (sub) $("#pushSubText").value = JSON.stringify(sub.toJSON());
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
  bindAdd({ openSheet, afterAdd });
  bindWeight();
  bindSport();
  bindRegl();
  registerView("sport", renderSport);
  registerView("regl", renderRegl);
  await loadProfile();
  render();
  await loadMenu(true);
  loadFoodsLite();
  render();

  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW kaydı başarısız", err));
  }
}

init();
