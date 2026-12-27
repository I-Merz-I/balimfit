import * as db from "./db.js";
import * as push from "./push.js";
import {
  $, $$, esc, state, MEALS, MAX_FUTURE_DAYS, mealDat, mealLabel, todayISO, addDays, isoToDate, fmtLong, fmtDayLetter,
  fmtQty, fmtNum, fmtKg, fmtMacros, parseNum, defaultMeal, pretty, lower, toast, registerView, registerHeader, registerFlow,
  render, setView, loadMenu, loadAlgotur, loadFoodsLite, loadProfile, hasProfile, targetsFor, weightAt, closeModal, fmtShort, openModal,
} from "./core.js";
import { estimateKcal } from "./foods.js";
import {
  computeTargets, DEFICIT_OPTIONS, profileComplete, activity, bmrMSJ, energyPerKg, bodyFatPct, bmi25Weight,
  adaptiveEstimate, MIN_KCAL,
} from "./goal.js";
import { openFoodPicker, renderAdd, bindAdd, startAdd, openAI, openBarcode, myItem } from "./add.js";
import { renderWeightCard, bindWeight } from "./weight.js";
import { renderSport, bindSport, shiftSportWeek } from "./sport.js";
import { weekStart, weekLabel, rangeLabel } from "./sport-week.js";
import { renderRegl, bindRegl, cycleNoteHtml, cycleChip } from "./regl.js";
import { medCardHtml, bindMedCard, openMedEditor, renderMedSettings, bindMedSettings, focusMed } from "./meds-ui.js";
import { typeOf, typeGroup } from "./search.js";
import { ozelTopHtml, ozelCheck, ozelFreeDay, bindOzel } from "./ozel.js";
import { groupMerkez } from "./menu-groups.js";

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

// Üst çubuk: Spor'da hafta (oklar haftayı değiştirir), diğer sekmelerde gün
const sportHeader = () => state.view === "sport" && !state.flow;
registerHeader(() => {
  if (state.view === "regl" && !state.flow) return; // Regl başlığı döngü durumunu gösterir (js/regl.js)
  if (state.view === "settings" && !state.flow) {
    $("#dateMain").textContent = "Ayarlar";
    $("#dateSub").textContent = "kayıtların yalnızca bu telefonda";
    return;
  }
  const sport = sportHeader();
  const wk = state.sportWeek || 0;
  $("#dateMain").textContent = sport ? weekLabel(wk) : dayName(state.date);
  $("#dateSub").textContent = sport ? rangeLabel(addDays(weekStart(todayISO()), 7 * wk)) : fmtLong(state.date);
  $("#nextDay").disabled = sport ? wk >= 0 : state.date >= addDays(todayISO(), MAX_FUTURE_DAYS);
  $("#prevDay").setAttribute("aria-label", sport ? "Önceki hafta" : "Önceki gün");
  $("#nextDay").setAttribute("aria-label", sport ? "Sonraki hafta" : "Sonraki gün");
  $("#dateLabel").setAttribute("aria-label", sport ? "Bu haftaya dön" : "Bugüne dön");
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

// Yemek sekmesi: hafta şeridi, durum çipleri, özet (yarım halka + makro kutuları), öğünler, sık yediklerin,
// haftalık denge, kilo satırı. Öğün satırına dokununca kayıtları açılır.
const openMeals = new Set();
const MEAL_SVG = {
  kahvalti: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  ogle: '<circle cx="12" cy="13" r="7"/><circle cx="12" cy="13" r="3.5"/>',
  aksam: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5 7.5 7.5 0 1 0 19 14.5z"/>',
  ara: '<path d="M12 7c-3-2-7 0-7 5 0 4 3 8 5 8 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5-4-7-7-5zM12 7c0-2 1-3 3-4"/>',
};
const MEAL_ACC = { kahvalti: "kahvaltıyı", ogle: "öğle yemeğini", aksam: "akşam yemeğini", ara: "ara öğünü" };
const svgIco = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;

/** Tam halka (makro kutuları, hafta şeridi) */
function ringSvg(r, frac, cls, sw) {
  const c = 2 * Math.PI * r, s = r + sw / 2 + 1;
  return `<svg class="mring" viewBox="0 0 ${2 * s} ${2 * s}" aria-hidden="true"><circle class="tr" cx="${s}" cy="${s}" r="${r}" stroke-width="${sw}"/>`
    + (frac > 0 ? `<circle class="fl ${cls}" cx="${s}" cy="${s}" r="${r}" stroke-width="${sw}" stroke-dasharray="${(c * Math.min(frac, 1)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${s} ${s})"/>` : "")
    + `</svg>`;
}

/** Yarım halka (kalori) */
function gaugeSvg(w, frac, sw) {
  const r = (w - sw) / 2, h = r + sw / 2 + 1, len = Math.PI * r;
  const d = `M ${sw / 2} ${h} A ${r} ${r} 0 0 1 ${w - sw / 2} ${h}`;
  return `<svg class="gauge" viewBox="0 0 ${w} ${h + 1}" aria-hidden="true"><path class="tr" d="${d}" stroke-width="${sw}"/>`
    + (frac > 0 ? `<path class="fl" d="${d}" stroke-width="${sw}" stroke-dasharray="${(len * Math.min(frac, 1)).toFixed(1)} ${(len * 2).toFixed(1)}"/>` : "")
    + `</svg>`;
}

/** Pazartesiden başlayan hafta */
const weekDays = (iso) => {
  const mon = addDays(iso, -((isoToDate(iso).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
};

registerView("today", async () => {
  const today = todayISO();
  const [entries, targets, workouts, stats] = await Promise.all([
    db.entriesFor(state.date), targetsFor(state.date), db.workoutsFor(state.date), db.dailyStats(),
  ]);
  const tot = sumEntries(entries);
  const goal = targets.goal;
  // akşam bildirimi (service worker) bugünün hedefini buradan okur
  if (state.date === today && !targets.legacy) {
    db.setSetting("todayGoal", { date: state.date, goal, base: goal - (targets.exerciseKcal || 0), protein: targets.protein || 0 });
  }
  const days = weekDays(state.date);
  const goals = await Promise.all(days.map((d) => (d === state.date ? goal : targetsFor(d).then((t) => t.goal))));

  $("#ozelTop").innerHTML = await ozelTopHtml(stats);
  $("#weekStrip").innerHTML = weekStripHtml(days, goals, stats, today);
  $("#dayChips").innerHTML = await dayChipsHtml(targets, workouts, stats, today);
  $("#todaySummary").innerHTML = summaryHtml(tot, targets, await ozelFreeDay(state.date));
  await renderNotes(targets, tot, entries);
  $("#medCard").innerHTML = await medCardHtml(state.date);
  $("#mealList").innerHTML = await mealListHtml(entries, targets, tot);
  $("#quickAdd").innerHTML = await quickAddHtml();
  $("#weekBalance").innerHTML = weekBalanceHtml(days, goals, stats, today);
  await renderWeightCard($("#weightCard"));
  if (state.date === today) ozelCheck(stats);
});

function weekStripHtml(days, goals, stats, today) {
  const max = addDays(today, MAX_FUTURE_DAYS);
  return days.map((d, i) => {
    const k = stats[d]?.kcal || 0;
    const cls = [d === state.date ? "sel" : "", d === today ? "today" : "", d > today ? "future" : ""].filter(Boolean).join(" ");
    return `<button data-day="${d}" class="${cls}" ${d > max ? "disabled" : ""} aria-label="${esc(fmtLong(d))}: ${fmtNum(k)} kcal">
      <span class="wl">${esc(fmtDayLetter(d))}</span><b>${isoToDate(d).getDate()}</b>${ringSvg(5.5, k / Math.max(goals[i], 1), "kcal", 2)}</button>`;
  }).join("");
}

async function dayChipsHtml(targets, workouts, stats, today) {
  const chips = [];
  if (targets.exerciseKcal || workouts.length) {
    const w = workouts[0];
    chips.push(`<button class="dchip sp" data-goto-sport="1">🏋️ ${w ? `${esc(w.name)} · ` : ""}+${fmtNum(targets.exerciseKcal)} kcal spor</button>`);
  }
  if (state.date === today && state.profile?.sex !== "erkek") {
    const c = await cycleChip();
    if (c) chips.push(`<button class="dchip rg" data-cycle-chip="1">🌸 ${esc(c.text)}</button>`);
  }
  if (state.date === today) {
    let d = stats[today]?.kcal ? today : addDays(today, -1);
    let n = 0;
    while (stats[d]?.kcal) {
      n++;
      d = addDays(d, -1);
    }
    if (n >= 2) chips.push(`<span class="dchip st">🔥 ${n} gündür kayıt</span>`);
  }
  return chips.join("");
}

function summaryHtml(tot, t, free = false) {
  const left = t.goal - tot.kcal;
  const over = left < 0 && !free;
  const macro = (label, val, target, cls) => `<div class="tile">
      <div><small>${label}</small><b>${fmtNum(val)}${target ? ` <span>/ ${fmtNum(target)} g</span>` : ` <span>g</span>`}</b></div>
      ${target ? ringSvg(12, val / target, cls, 4.5) : ""}</div>`;
  return `
    <div class="tile big ${over ? "over" : ""}">
      <small>${over ? "Hedefin üstü" : "Kalan"}</small>
      <div class="gwrap">${gaugeSvg(150, tot.kcal / Math.max(t.goal, 1), 13)}
        <div class="gnum"><b>${over ? "+" : ""}${fmtNum(Math.abs(left))}</b><span>kcal</span></div></div>
      <div class="gfoot"><span><b>${fmtNum(tot.kcal)}</b> alınan</span><span><b>${fmtNum(t.goal)}</b> hedef</span></div>
      ${free ? `<div class="gnote oz-free">bugün sayılmaz 🎂</div>` : t.legacy ? `<div class="gnote">Profil yok: sabit hedef</div>` : ""}
    </div>
    <div class="stack">
      ${macro("Protein", tot.p, t.protein, "prot")}
      ${macro("Karbonhidrat", tot.c, t.carb, "carb")}
      ${macro("Yağ", tot.f, t.fat, "fat")}
    </div>`;
}

/** Bir öğün için bugünün menü kartı (kahvaltı/akşam KYK, öğle SAÜ; akşam KYK yoksa SAÜ) */
function mealCard(meal, day) {
  const order = { kahvalti: ["kyk-k"], ogle: ["uni"], aksam: ["kyk-a", "uni"] }[meal] ?? [];
  const cards = allCards(day);
  for (const id of order) {
    const c = cards.find((x) => x.id === id);
    if (c) return c;
  }
  return null;
}

/** Tipik tabak: her alternatif grubundan ilk yemek, ekstralar hariç */
function typicalTotal(items) {
  let total = 0;
  const seen = new Set();
  for (const it of items) {
    if (it.extra || (it.group && seen.has(it.group))) continue;
    if (it.group) seen.add(it.group);
    total += itemKcal(it).kcal;
  }
  return total;
}

async function mealListHtml(entries, targets, tot) {
  const day = state.menu?.days?.[state.date];
  if (day) await loadAlgotur();
  const sugg = state.date === todayISO() && hasProfile() ? await menuSuggestion(targets, tot) : null;
  return MEALS.map((m) => {
    const list = entries.filter((e) => e.meal === m.id);
    const ico = `<span class="mico ${m.id} ${list.length ? "" : "off"}">${svgIco(MEAL_SVG[m.id])}</span>`;
    if (!list.length) {
      let sub = "Başka yerden ekle", act = `data-add-meal="${m.id}"`;
      if (sugg?.meal === m.id) {
        sub = `Öneri: ${sugg.names} · ~${fmtNum(sugg.kcal)} kcal`;
        act = `data-suggest="1"`;
      } else if (m.id !== "ara") {
        const card = mealCard(m.id, day);
        if (card) {
          const k = typicalTotal(cardItems(card, { tab: "normal", checked: {}, swaps: {}, extras: [] }));
          sub = `${card.tag === "kyk" ? "KYK" : "SAÜ"} menüsü hazır${k ? `, ~${fmtNum(k)} kcal` : ""}`;
        } else if (day || state.menu) sub = "Bugün menü yok, başka yerden ekle";
      }
      return `<div class="mrow empty" ${act}>${ico}<div class="mt"><b>${m.label}</b><span>${esc(sub)}</span></div>
        <button class="pill" ${act}>Ekle</button></div>`;
    }
    const sum = list.reduce((t, e) => t + e.kcal, 0);
    const open = openMeals.has(m.id);
    return `<div class="mgroup ${open ? "open" : ""}">
      <button class="mrow" data-toggle-meal="${m.id}" aria-expanded="${open}">${ico}
        <div class="mt"><b>${m.label}</b><span>${esc(list.map((e) => e.name).join(", "))}</span></div>
        <span class="mk">${fmtNum(sum)}</span><span class="chev" aria-hidden="true">›</span></button>
      ${open ? `<div class="mitems">
        ${list.map((e) => `<button class="entry" data-edit="${esc(e.id)}">
            ${fromMenu(e) ? `<span class="src ${e.source}">${e.source === "kyk" ? "KYK" : "SAÜ"}</span>` : ""}
            <span class="name">${esc(e.name)}${e.swapOf ? ` <span class="badge">${esc(e.swapOf)} yerine</span>` : ""}</span>
            ${e.qty !== 1 ? `<span class="qty">×${fmtQty(e.qty)}</span>` : ""}
            <span class="kcal">${fmtNum(e.kcal)}</span></button>`).join("")}
        <div class="mact"><button data-add-meal="${m.id}">＋ ${m.label} ekle</button>${list.length > 1 ? `<button data-save-meal="${m.id}">☆ Öğünü kaydet</button>` : ""}</div>
      </div>` : ""}
    </div>`;
  }).join("");
}

// Sık yediklerin: kişisel liste + kayıtlı öğünler, tek dokunuşla o anki öğüne
let quickCache = { my: [], meals: [], again: null, meal: "ara" };

async function quickAddHtml() {
  const meal = defaultMeal();
  const [my, meals] = await Promise.all([db.rankedMyFoods(6), db.allMeals()]);
  const prev = (await db.entriesFor(addDays(state.date, -1))).filter((e) => e.meal === meal);
  const again = prev.length && !prev.some(fromMenu) ? prev : null;
  quickCache = { my, meals: meals.slice(0, 3), again, meal };
  if (!my.length && !meals.length && !again) return "";
  const chips = [
    ...quickCache.meals.map((m, i) => `<button class="qchip" data-qmeal="${i}">★ ${esc(m.name)}</button>`),
    ...my.map((f, i) => `<button class="qchip" data-qmy="${i}">+ ${esc(f.name)}</button>`),
  ].join("");
  return `<div class="sec-h"><b>Sık yediklerin</b><span>${esc(mealLabel(meal).toLocaleLowerCase("tr-TR"))} için</span></div>
    <div class="card quick">${chips ? `<div class="fchips">${chips}</div>` : ""}
      ${again ? `<button class="again" data-again="1"><span>↺ Dünkü ${MEAL_ACC[meal]} tekrar ekle</span><span class="muted">${fmtNum(again.reduce((t, e) => t + e.kcal, 0))} kcal</span></button>` : ""}
    </div>`;
}

async function quickAdd(el) {
  const meal = quickCache.meal;
  if (el.dataset.qmy != null) {
    const f = quickCache.my[Number(el.dataset.qmy)];
    if (!f) return;
    if (!f.kcal && f.per100) {
      state.addMeal = meal;
      return startAdd(myItem(f));
    }
    const ids = await db.addEntries([{
      date: state.date, meal, name: f.name, kcalPer: f.kcal || 0, qty: 1, source: "my", place: "disarida",
      proteinPer: f.p, carbPer: f.c, fatPer: f.f,
    }].map((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined))));
    await db.useMyFood(f.id);
    return afterAdd(ids, `${mealLabel(meal)}: ${f.name} eklendi`);
  }
  if (el.dataset.qmeal != null) {
    const m = quickCache.meals[Number(el.dataset.qmeal)];
    if (!m) return;
    const ids = await db.addEntries(m.items.map((it) => ({ ...it, date: state.date, meal })));
    return afterAdd(ids, `${mealLabel(meal)}: ${m.name} eklendi`);
  }
  if (el.dataset.again && quickCache.again) {
    const ids = await db.addEntries(quickCache.again.map(({ id, createdAt, kcal, ...rest }) => ({ ...rest, date: state.date, meal })));
    return afterAdd(ids, `${mealLabel(meal)}: dünkü öğün eklendi`);
  }
}

function weekBalanceHtml(days, goals, stats, today) {
  const counted = days.map((d, i) => ({ d, k: stats[d]?.kcal || 0, g: goals[i] })).filter((x) => x.k > 0 && x.d < today);
  const max = Math.max(...goals, ...days.map((d) => stats[d]?.kcal || 0)) * 1.12 || 1;
  const avgGoal = goals.reduce((t, g) => t + g, 0) / goals.length;
  const bars = days.map((d) => {
    const k = stats[d]?.kcal || 0;
    const cls = d === state.date ? "sel" : d === today ? "today" : "";
    return k ? `<i class="${cls}" style="height:${((k / max) * 100).toFixed(1)}%"></i>` : `<i class="none ${d > today ? "future" : ""}"></i>`;
  }).join("");
  let head;
  if (counted.length) {
    const avg = counted.reduce((t, x) => t + x.k, 0) / counted.length;
    const g = counted.reduce((t, x) => t + x.g, 0) / counted.length;
    const diff = Math.round(avg - g);
    head = `<div class="wbt"><b>${fmtNum(avg)}</b> kcal günlük ortalama<em>hedef ${fmtNum(g)}</em></div>
      <div class="wbs">${counted.length} gün · ${Math.abs(diff) < 25 ? "hedefle aynı" : `hedefin ${fmtNum(Math.abs(diff))} kcal ${diff < 0 ? "altında" : "üstünde"}`}</div>`;
  } else {
    head = `<div class="wbs">Bu hafta henüz tamamlanmış gün yok; ortalama ilk günden sonra çıkar.</div>`;
  }
  return `<div class="sec-h"><b>Bu hafta</b><span>${esc(fmtShort(days[0]))} – ${esc(fmtShort(days[6]))}</span></div>
    <div class="card wbal">${head}
      <div class="wbb">${bars}<s style="bottom:${((avgGoal / max) * 100).toFixed(1)}%"></s></div>
      <div class="wbd">${days.map((d) => `<span>${esc(fmtDayLetter(d))}</span>`).join("")}</div></div>`;
}

async function renderNotes(targets, tot, entries) {
  const notes = [];
  const today = todayISO();
  if (!hasProfile()) {
    notes.push(`<div class="note info-note"><span class="ico">🎯</span><div class="note-body">Kalori ve protein hedefini senin için hesaplayalım (boy, kilo, adım, açık).
      <br><button class="btn primary" data-goto-settings="1">Hedefini hesapla</button></div></div>`);
  }
  if (state.date === today && hasProfile()) {
    const sugg = await adaptiveSuggestion();
    if (sugg) notes.push(sugg);
  }
  // Protein uyarısı: geçmiş günler veya bugün akşam 18'den sonra
  if (targets.protein && entries.length && (state.date < today || new Date().getHours() >= 18) && tot.p < targets.proteinMin) {
    notes.push(`<div class="note warn-note"><span class="ico">🥚</span><div class="note-body"><b>Protein düşük:</b> ${fmtNum(tot.p)} g (en az ${fmtNum(targets.proteinMin)} g, hedef ${fmtNum(targets.protein)} g).
      Yoğurt, ayran, yumurta, peynir, tavuk ya da baklagil ekleyebilirsin.</div></div>`);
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

/** Açık menüden kalan kaloriye ve proteine göre öneri (yalnızca bugün, kaydı olmayan öğün için).
 *  Döner: { meal, names, kcal, p } ya da null; seçim state.suggestion'a yazılır. */
async function menuSuggestion(targets, tot) {
  const day = state.menu?.days?.[state.date];
  if (!day) return null;
  const h = new Date().getHours();
  const cards = allCards(day).filter((c) => !tot.meals.has(c.meal) && ((c.meal === "kahvalti" && h < 11) || (c.meal === "ogle" && h < 15) || (c.meal === "aksam" && h < 21)));
  const card = cards[0];
  if (!card) return null;
  const remaining = targets.goal - tot.kcal;
  if (remaining < 150) return null;
  const items = cardItems(card, selFor(`${state.date}:${card.id}`)).map((it, idx) => ({ it, idx, ...itemKcal(it) }))
    .filter((x) => !x.it.extra && x.kcal > 0 && x.macros);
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
  if (!chosen.length) return null;
  chosen.sort((a, b) => a.idx - b.idx);
  state.suggestion = { cardId: card.id, idxs: chosen.map((x) => x.idx) };
  const short = (n) => pretty(n).split(" ").slice(0, 2).join(" ");
  return { meal: card.meal, names: chosen.map((x) => short(x.it.name)).join(" + "), kcal: k, p };
}

// ---------- Menüler ----------

/** O günün menü kartları: KYK kahvaltı, SAÜ öğle, KYK akşam (olanlar) */
/** SAÜ listeleri, "merkez yemekhane" karşılıkları ana yemekle aynı gruba alınmış (js/menu-groups.js) */
const uniCache = new WeakMap();
function uniGrouped(uni) {
  let g = uniCache.get(uni);
  if (!g) uniCache.set(uni, (g = { ...uni, normal: groupMerkez(uni.normal), diyet: groupMerkez(uni.diyet) }));
  return g;
}

function allCards(day) {
  const cards = [];
  if (day?.kyk?.kahvalti) cards.push({ id: "kyk-k", tag: "kyk", title: "KYK Kahvaltı", meal: "kahvalti", data: day.kyk.kahvalti });
  if (day?.uni) cards.push({ id: "uni", tag: "uni", title: "SAÜ Yemekhane", meal: "ogle", uni: uniGrouped(day.uni) });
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

// ---------- Menü sekmesi (yalnızca görüntüleme): üstte üç sekme, altta seçilen menü ----------

const MENU_SEGS = [
  { id: "kyk-k", label: "KYK Kahvaltı", meal: "kahvalti", none: "KYK kahvaltı" },
  { id: "uni", label: "SAÜ Yemek", meal: "ogle", none: "SAÜ menüsü" },
  { id: "kyk-a", label: "KYK Akşam", meal: "aksam", none: "KYK akşam menüsü" },
];
const SOURCE_TEXT = {
  dogrulandi: "Sitede yazan değer; hesapla uyumlu.",
  supheli: "Sitedeki değer porsiyonla uyuşmadı; standart porsiyona göre hesaplandı.",
  duzeltildi: "Sitedeki değer hatalıydı; standart porsiyona göre hesaplandı.",
  hesaplandi: "Sitede değer yok; standart porsiyona göre hesaplandı.",
  yeni: "Standart porsiyona göre hesaplandı.",
  elle: "Elle düzeltilmiş değer.",
  paket: "Al Götür paketinin içeriğinden hesaplandı.",
};
let menuViewItems = []; // ayrıntı penceresi için: o an ekrandaki yemekler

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
    .map(([k]) => (k === "kyk" ? "KYK" : "SAÜ"));
  status.innerHTML = `Güncellendi: ${esc(updated.toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}`;
  await loadAlgotur();
  const cards = allCards(state.menu.days?.[state.date]);
  if (!state.menuSeg) {
    // ilk açılış: saate göre; o gün yoksa ilk olan menü
    const want = { kahvalti: "kyk-k", ogle: "uni", aksam: "kyk-a", ara: "kyk-a" }[defaultMeal()];
    state.menuSeg = cards.some((c) => c.id === want) ? want : cards[0]?.id ?? want;
  }
  const seg = MENU_SEGS.find((s) => s.id === state.menuSeg) ?? MENU_SEGS[0];
  const card = cards.find((c) => c.id === seg.id);
  box.innerHTML = `
    ${errs.length ? `<div class="note warn-note"><span class="ico">⚠️</span><div class="note-body">${errs.join(", ")} menüsü son denemede alınamadı; gösterilen önceki kayıt.</div></div>` : ""}
    <div class="mseg" role="tablist">${MENU_SEGS.map((s) => `<button role="tab" data-mseg="${s.id}" aria-selected="${s.id === seg.id}"
      class="${s.id === seg.id ? "on" : ""} ${cards.some((c) => c.id === s.id) ? "" : "none"}">${s.label}</button>`).join("")}</div>
    ${card ? menuViewHtml(card) : `<div class="card mempty">Bu gün ${seg.none} yok. Hafta sonu ya da tatil olabilir, veya menü henüz yayınlanmadı.</div>`}`;
});

/** Menüden bir yemeğin ekrandaki hâli */
function viewDish(it, card) {
  const k = itemKcal(it);
  const prot = k.macros && k.kcal > 0 && k.macros.p >= 5 && (k.macros.p * 4) / k.kcal >= 0.3;
  return { it, card, name: pretty(it.name), ...k, prot };
}

/** Seçili menünün kartları: özet + yemek listesi (+ kahvaltıda Al Götür) */
function menuViewHtml(card) {
  const diyetVar = !!card.uni?.diyet?.length;
  const sel = { tab: diyetVar ? state.menuTab : "normal", checked: {}, swaps: {}, extras: [] };
  const dishes = cardItems(card, sel).map((it) => viewDish(it, card));
  menuViewItems = dishes;
  if (!dishes.length) return `<div class="card mempty">Bu menüde yemek yok.</div>`;

  // tipik tabak: her "veya" grubundan ilki, ekstralar hariç
  const seen = new Set();
  const tot = { k: 0, p: 0, c: 0, f: 0 };
  for (const d of dishes) {
    if (d.it.extra || (d.it.group && seen.has(d.it.group))) continue;
    if (d.it.group) seen.add(d.it.group);
    tot.k += d.kcal;
    tot.p += d.macros?.p ?? 0;
    tot.c += d.macros?.c ?? 0;
    tot.f += d.macros?.f ?? 0;
  }
  const e = tot.p * 4 + tot.c * 4 + tot.f * 9;
  const bar = e > 0 ? `<div class="mbar"><i style="flex:${tot.p * 4}" class="p"></i><i style="flex:${tot.c * 4}" class="c"></i><i style="flex:${tot.f * 9}" class="f"></i></div>
    <div class="mmac"><span><i class="p"></i>Protein <b>${fmtNum(tot.p)} g</b></span><span><i class="c"></i>Karb. <b>${fmtNum(tot.c)} g</b></span><span><i class="f"></i>Yağ <b>${fmtNum(tot.f)} g</b></span></div>` : "";
  const side = card.uni
    ? `<div class="mseg mini" role="tablist"><button data-mtab="normal" class="${sel.tab === "normal" ? "on" : ""}">Normal</button><button data-mtab="diyet" class="${sel.tab === "diyet" ? "on" : ""}" ${diyetVar ? "" : "disabled"}>Diyet</button></div>`
    : `<span class="tag ${card.tag}">${card.tag === "kyk" ? "KYK" : "SAÜ"}</span>`;
  const range = card.data?.range ? `<div class="mrange">KYK sitesine göre ${esc(String(card.data.range).split("-").map((x) => fmtNum(x)).join("–"))} kcal</div>` : "";

  // liste: gruplar bir arada, ekstralar en altta
  const row = (d, i, cls = "", light = false) => `<button class="dish ${cls}" data-dish="${i}">
      <span class="dn">${esc(d.name)}${d.prot ? `<span class="ptag">protein</span>` : ""}${light ? `<span class="ltag">en hafif</span>` : ""}</span>
      <span class="dk">${d.approx ? "≈ " : ""}${fmtNum(d.kcal)} <small>kcal</small></span></button>`;
  const groups = {};
  dishes.forEach((d, i) => d.it.group && !d.it.extra && (groups[d.it.group] ??= []).push(i));
  const done = new Set();
  let list = "";
  dishes.forEach((d, i) => {
    if (d.it.extra) return;
    const g = d.it.group;
    if (!g) return (list += row(d, i));
    if (done.has(g)) return;
    done.add(g);
    const idxs = groups[g];
    if (idxs.length < 2) return (list += row(d, i));
    const sorted = [...idxs].sort((a, b) => dishes[a].kcal - dishes[b].kcal);
    const light = dishes[sorted[1]].kcal - dishes[sorted[0]].kcal >= 20 ? sorted[0] : -1;
    list += `<div class="dgrp"><div class="dgl">${idxs.length === 2 ? "İkisinden biri" : `${idxs.length} seçenekten biri`}</div>
      ${idxs.map((j, n) => row(dishes[j], j, n ? "" : "first", j === light)).join("")}</div>`;
  });
  const extras = dishes.map((d, i) => [d, i]).filter(([d]) => d.it.extra);
  if (extras.length) list += `<div class="dextra"><div class="dgl">Yanında</div>${extras.map(([d, i]) => row(d, i)).join("")}</div>`;

  const algo = card.id === "kyk-k" && card.data.algotur?.length
    ? `<div class="sec-h"><b>Al Götür</b><span>paket alırsan</span></div>
      <div class="card malgo">${card.data.algotur.map((n) => {
        const items = state.algotur?.[n]?.items ?? [];
        const k = algoTypicalKcal(n);
        const desc = [...new Set(items.map((x) => x.name.replace(/\s*\(.*\)$/, "")))].slice(0, 4).join(", ");
        return `<button data-algo-info="${esc(n)}"><span><b>${esc(n.replace("Al Götür ", ""))}</b>${desc ? `<small>${esc(desc)}</small>` : ""}</span>${k ? `<em>~${fmtNum(k)}</em>` : ""}</button>`;
      }).join("")}</div>`
    : "";

  return `
    <div class="card msum">
      <div class="mtop"><div><small>Tipik tabak</small><b>${fmtNum(tot.k)}<span>kcal</span></b></div>${side}</div>
      ${bar}${range}
    </div>
    <div class="card dlist">${list}</div>
    ${algo}`;
}

/** Yemeğe dokununca: porsiyon, makrolar, kalorinin kaynağı */
function openDishInfo(d) {
  const seg = MENU_SEGS.find((s) => s.id === d.card.id);
  const m = d.macros;
  const src = SOURCE_TEXT[d.it.st] ?? (d.approx ? "Adından tahmin edildi." : "Sitede yazan değer.");
  openModal({
    title: d.name,
    html: `<p class="muted small" style="margin:0 0 8px">${esc(seg?.label ?? "")}${d.it.g ? ` · ${fmtNum(d.it.g)} g porsiyon` : ""}</p>
      <div class="kv">
        <span>Kalori</span><span>${d.approx ? "≈ " : ""}${fmtNum(d.kcal)} kcal</span>
        ${m ? `<span>Protein</span><span>${fmtKg(m.p)} g</span><span>Karbonhidrat</span><span>${fmtKg(m.c)} g</span><span>Yağ</span><span>${fmtKg(m.f)} g</span>` : ""}
      </div>
      ${d.it.desc ? `<p class="small" style="margin:10px 0 0">${esc(d.it.desc)}</p>` : ""}
      <p class="small muted" style="margin:10px 0 0">${esc(src)}${d.it.site && d.it.site !== d.kcal ? ` Sitede ${fmtNum(d.it.site)} kcal yazıyor.` : ""}</p>`,
  });
}

function openAlgoInfo(name) {
  const items = state.algotur?.[name]?.items ?? [];
  let last = null;
  openModal({
    title: name,
    html: items.length
      ? `<div class="kv">${items.map((it) => {
        const or = it.group && it.group === last ? `<span class="muted small" style="grid-column:1/-1">veya</span>` : "";
        last = it.group ?? null;
        return `${or}<span>${esc(it.name)}</span><span>${fmtNum(it.kcal || 0)} kcal</span>`;
      }).join("")}</div><p class="small muted" style="margin:10px 0 0">Tipik paket: ~${fmtNum(algoTypicalKcal(name))} kcal (her “veya”dan biri).</p>`
      : `<p class="muted">Bu paketin içeriği girilmemiş.</p>`,
  });
}

// ---------- Ekle penceresi: öğün → nereden → menüden tik / başka yerden ----------

/** Ekle penceresi: "Nereden?" satırlarının ikonları */
const PLACE_SVG = {
  kyk: '<path d="M4 20V9.5L12 4l8 5.5V20"/><path d="M9.5 20v-5.5h5V20"/>',
  uni: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.8V16c3 2.2 8 2.2 11 0v-4.2"/>',
  diet: '<path d="M5 19c0-8 5-13.5 14-14 0 9.5-5.5 14-14 14z"/><path d="m5 19 7.5-7.5"/>',
  other: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  med: '<rect x="2.6" y="8.6" width="18.8" height="6.8" rx="3.4" transform="rotate(-45 12 12)"/><path d="m9.6 9.6 4.8 4.8"/>',
};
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
  const day = state.menu?.days?.[state.date];
  const rows = MEALS.map((m) => {
    const k = entries.filter((e) => e.meal === m.id).reduce((t, e) => t + e.kcal, 0);
    const card = m.id === "ara" ? null : mealCard(m.id, day);
    const sub = k ? `şu ana kadar ${fmtNum(k)} kcal` : card ? `${card.tag === "kyk" ? "KYK" : "SAÜ"} menüsü var` : m.id === "ara" ? "atıştırmalık, meyve, içecek" : "";
    const def = m.id === state.flow.meal;
    return `<button class="opt ${def ? "def" : ""}" data-fmeal="${m.id}">
      <span class="mico ${m.id}">${svgIco(MEAL_SVG[m.id])}</span>
      <span class="otext"><span class="otitle">${m.label}${def ? ` <span class="otag">şimdi</span>` : ""}</span>${sub ? `<span class="osub">${esc(sub)}</span>` : ""}</span>
      <span class="arrow">›</span></button>`;
  }).join("");
  return `<div class="card olist">${rows}</div>
    <div class="card olist"><button class="opt md-opt" data-fmed="1"><span class="mico med">${svgIco(PLACE_SVG.med)}</span>
      <span class="otext"><span class="otitle">İlaç hatırlatması</span><span class="osub">ilaç ekle, saatinde "içtin mi?" diye sorsun</span></span>
      <span class="arrow">›</span></button></div>`;
}

async function placeStepHtml(meal) {
  const day = state.menu?.days?.[state.date];
  const done = (await db.entriesFor(state.date)).filter((e) => e.meal === meal && fromMenu(e));
  const last = (await db.getSetting("lastPlace", {}))[meal];
  const opts = (PLACE_OPTS[meal] ?? []).map((o) => {
    const [cardId, tab = "normal"] = o.id.split(":");
    const card = allCards(day).find((c) => c.id === cardId);
    const items = card ? cardItems(card, { tab, checked: {}, swaps: {}, extras: [] }) : [];
    const preview = items.filter((it) => !it.extra).slice(0, 4).map((it) => pretty(it.name)).join(", ");
    const tag = cardId === "uni" ? "uni" : "kyk";
    const doneK = done.filter((e) => e.source === tag).reduce((t, e) => t + e.kcal, 0);
    return {
      id: o.id, ico: tab === "diyet" ? "diet" : tag, title: o.title, disabled: !items.length,
      sub: items.length ? preview : "Bu gün menü yok",
      done: doneK ? `✓ ${fmtNum(doneK)} kcal` : "",
    };
  });
  opts.push({ id: "other", ico: "other", title: "Başka yerden", sub: "Arama, barkod, yaz/foto, kayıtlı öğün, elle" });
  const li = opts.findIndex((o) => o.id === last && !o.disabled);
  if (li > 0) opts.unshift(...opts.splice(li, 1));
  const def = opts.find((o) => !o.disabled)?.id;
  return `<div class="card olist">${opts.map((o) => `
    <button class="opt ${o.id === def ? "def" : ""}" data-fplace="${o.id}" ${o.disabled ? "disabled" : ""}>
      <span class="mico ${o.ico}">${svgIco(PLACE_SVG[o.ico])}</span>
      <span class="otext"><span class="otitle">${esc(o.title)}</span><span class="osub">${esc(o.sub)}</span></span>
      ${o.done ? `<span class="odone">${esc(o.done)}</span>` : ""}<span class="arrow">›</span>
    </button>`).join("")}</div>
    ${done.length ? `<p class="flow-hint">✓ bu öğüne menüden eklenenler; tekrar seçersen üstüne eklenir.</p>` : ""}`;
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
    box.innerHTML = `<div class="card mempty">Bu gün için menü yok.</div>`;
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
  const grpSize = {};
  items.forEach((it) => it.group && (grpSize[it.group] = (grpSize[it.group] ?? 0) + 1));
  let lastGroup = null;
  const qseg = (on, attrs) => `<div class="qseg">${QTY_CHIPS.map((q) => `<button type="button" ${attrs(q)} class="${on === q ? "on" : ""}">${fmtQty(q)}</button>`).join("")}`;
  const rows = items
    .map((it, idx) => {
      const ef = effective(card, sel, idx);
      const qty = sel.checked[idx];
      const checked = qty != null;
      const already = logged.has(`${card.meal}|${lower(ef.name)}`);
      const head = it.group && it.group !== lastGroup && grpSize[it.group] > 1
        ? `<div class="fm-or">${grpSize[it.group] === 2 ? "İkisinden biri" : `${grpSize[it.group]} seçenekten biri`}</div>` : "";
      lastGroup = it.group ?? null;
      const custom = qty != null && !QTY_CHIPS.includes(qty);
      const meta = [
        ef.macros && ef.kcal > 0 ? fmtMacros(ef.macros, qty ?? 1) : "",
        ef.g ? `${fmtNum(ef.g * (qty ?? 1))} g` : "",
      ].filter(Boolean).join(" · ");
      return `${head}
      <div class="item ${checked ? "checked" : ""} ${it.extra ? "extra" : ""} ${it.group && grpSize[it.group] > 1 ? "alt" : ""}">
        <input type="checkbox" id="c-${card.id}-${idx}" data-card="${card.id}" data-idx="${idx}" ${checked ? "checked" : ""} aria-label="${esc(ef.name)}" />
        <label for="c-${card.id}-${idx}">
          <span class="iname">${esc(ef.name)}${already ? ` <span class="ok-tag">eklendi</span>` : ""}</span>
          ${ef.orig ? `<span class="swapped">menüde: ${esc(ef.orig)}</span>` : ef.desc ? `<span class="swapped">${esc(ef.desc)}</span>` : ""}
          ${meta || ef.label ? `<span class="imacro">${meta}${ef.label ? ` <span class="src src-${esc(ef.orig ? "elle" : it.st ?? "site")}" title="${esc(ef.label.title)}">${esc(ef.label.text)}</span>` : ""}</span>` : ""}
        </label>
        <span class="ik">${ef.approx ? "≈" : ""}${fmtNum(ef.kcal * (qty ?? 1))}<small> kcal</small></span>
        ${checked ? `<div class="item-tools">
          ${qseg(qty, (q) => `data-q="${q}" data-card="${card.id}" data-idx="${idx}"`)}${ef.g ? `<button type="button" data-grams="1" data-card="${card.id}" data-idx="${idx}" class="${custom ? "on" : ""}">${custom ? `${fmtNum(qty * ef.g)} g` : "g"}</button>` : ""}</div>
          ${it.extra ? "" : `<button type="button" class="tool-btn" data-swap="${idx}" data-card="${card.id}">${ef.orig ? "geri al" : "değiştir"}</button>`}
        </div>` : ""}
      </div>`;
    })
    .join("");

  const extras = sel.extras.map((x, i) => `
      <div class="item checked">
        <input type="checkbox" checked data-extra-del="${i}" data-card="${card.id}" aria-label="${esc(x.name)} çıkar" />
        <label><span class="iname">${esc(x.name)} <span class="ok-tag add">eklenen</span></span>
          ${x.p != null ? `<span class="imacro">${fmtMacros({ p: x.p, c: x.c, f: x.f }, x.qty)}</span>` : ""}</label>
        <span class="ik">${fmtNum(x.kcal * x.qty)}<small> kcal</small></span>
        <div class="item-tools">${qseg(x.qty, (q) => `data-xq="${q}" data-xi="${i}" data-card="${card.id}"`)}</div></div>
      </div>`).join("");

  // KYK kahvaltı: Al Götür (seçilince liste o paketin kalemlerine döner)
  let algo = "";
  if (card.id === "kyk-k" && card.data.algotur?.length) {
    const pk = card.data.algotur;
    algo = `<div class="mseg fm-algo" role="tablist" aria-label="Al Götür">
        <button data-algo="" data-card="${card.id}" class="${sel.algo ? "" : "on"}">Kahvaltı</button>
        ${pk.map((n) => `<button data-algo="${esc(n)}" data-card="${card.id}" class="${sel.algo === n ? "on" : ""}">${esc(n.replace("Al Götür Menü ", "Al Götür ").replace("Al Götür ", pk.length > 2 ? "AG " : "Al Götür "))}</button>`).join("")}
      </div>
      ${sel.algo ? `<p class="fm-tip">${esc(sel.algo)}: tipik ~${fmtNum(algoTypicalKcal(sel.algo))} kcal. Paketten yediklerini işaretle.</p>` : ""}
      ${sel.algo && !algotur[sel.algo]?.items?.length ? `<p class="fm-tip">Bu paketin içeriği girilmemiş; "Menüde olmayan bir şey ekle" ile yaz.</p>` : ""}`;
  }

  const { sum, count, p, c, f } = selectionTotals(card, sel);
  const range = card.data?.range && !sel.algo ? `<div class="mrange">Sitede menünün tamamı: ${esc(card.data.range)} kcal</div>` : "";
  const seg = card.uni
    ? `<div class="mseg mini" role="tablist">
        <button data-tabsel="normal" data-card="${card.id}" class="${sel.tab === "normal" ? "on" : ""}">Normal</button>
        <button data-tabsel="diyet" data-card="${card.id}" class="${sel.tab === "diyet" ? "on" : ""}" ${card.uni.diyet?.length ? "" : "disabled"}>Diyet</button>
      </div>`
    : "";
  const bar = sum > 0 && p + c + f > 0 ? `<div class="mbar"><i style="flex:${p * 4}" class="p"></i><i style="flex:${c * 4}" class="c"></i><i style="flex:${f * 9}" class="f"></i></div>
    <div class="mmac"><span><i class="p"></i>Protein <b>${fmtNum(p)} g</b></span><span><i class="c"></i>Karb. <b>${fmtNum(c)} g</b></span><span><i class="f"></i>Yağ <b>${fmtNum(f)} g</b></span></div>` : "";
  return `
    <div class="card msum fm-sum">
      <div class="mtop">
        <div><h3>${esc(card.title)}</h3><b class="${count ? "" : "zero"}">${fmtNum(sum)}<span>kcal</span></b></div>
        ${seg}
      </div>
      ${algo}
      ${bar || (sel.algo ? "" : `<p class="fm-tip">Yediklerine dokun; porsiyonu sonra seçersin.</p>`)}
      ${range}
    </div>
    <div class="card menu-card">
      ${items.length ? rows : `<div class="empty">Bu menüde yemek yok.</div>`}
      ${extras}
      <button class="add-extra" data-extra="${card.id}"><span class="fm-plus">＋</span>Menüde olmayan bir şey ekle</button>
    </div>
    <div class="fm-foot">
      <div class="fm-tot">${count ? `<b>${fmtNum(sum)} kcal</b><small>${count} kalem${p ? ` · P ${fmtNum(p)} g` : ""}</small>` : `<small>Henüz seçim yok</small>`}</div>
      <button class="btn primary" data-addcard="${card.id}" ${count ? "" : "disabled"}>
        ${count ? `${count} kalemi ${esc(mealDat(card.meal))} ekle` : "Yediklerini seç"}
      </button>
    </div>`;
}

function selectionTotals(card, sel) {
  let sum = 0, count = 0, p = 0, c = 0, f = 0;
  for (const [i, q] of Object.entries(sel.checked)) {
    if (!cardItems(card, sel)[i]) continue;
    const ef = effective(card, sel, Number(i));
    sum += ef.kcal * q;
    if (ef.macros) {
      p += (ef.macros.p || 0) * q;
      c += (ef.macros.c || 0) * q;
      f += (ef.macros.f || 0) * q;
    }
    count++;
  }
  for (const x of sel.extras) {
    sum += x.kcal * x.qty;
    p += (x.p || 0) * x.qty;
    c += (x.c || 0) * x.qty;
    f += (x.f || 0) * x.qty;
    count++;
  }
  return { sum, count, p, c, f };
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
  $("#goalSummary").innerHTML = `<div class="st-gh"><div><small>Günlük hedefin</small><b>${fmtNum(t.goal)} <span>kcal</span></b></div>
    <span class="st-loss">~${fmtKg(t.weeklyLossKg, 2)} kg<small>haftada</small></span></div>
    <div class="st-mac"><div><small>Protein</small><b>${t.protein} g</b><span>en az ${t.proteinMin}</span></div>
      <div><small>Karbonhidrat</small><b>${t.carb} g</b></div><div><small>Yağ</small><b>${t.fat} g</b></div></div>
    <p class="small muted" style="margin:10px 0 0">Spor: son 7 günde yaptığın antrenmanların net kalorisi 7'ye bölünüp her günün hedefine eklenir (4 gün spor yaptıysan haftanın tamamına yayılır).</p>`;
  $("#goalExplain").innerHTML = `
    <p><b>1. Dinlenirken harcanan (Mifflin-St Jeor):</b> 10 × ${fmtKg(kg)} kg + 6,25 × ${p.heightCm} cm − 5 × ${p.age} yaş ${p.sex === "erkek" ? "+ 5" : "− 161"} = <b>${fmtNum(bmrMSJ(p, kg))} kcal</b>. Kilo trendin kullanılır.</p>
    <p><b>2. Günlük harcama:</b> × ${String(act.factor).replace(".", ",")} (${esc(act.label)}${p.steps ? `, günde ~${fmtNum(p.steps)} adım` : ""}) = ${fmtNum(t.tdeeFormula)} kcal${p.tdeeAdjust ? `, gerçek verilerle düzeltme ${p.tdeeAdjust > 0 ? "+" : "−"}${fmtNum(Math.abs(p.tdeeAdjust))} → <b>${fmtNum(t.tdee)}</b>` : ""}.</p>
    <p><b>3. Hedef:</b> ${fmtNum(t.tdee)} − ${t.deficit} açık = <b>${fmtNum(t.goal)} kcal</b>${t.floored ? ` (alt sınır ${t.floor})` : ""}.</p>
    <p><b>4. 1 kg kaç kalori:</b> Vücut yağın ~%${fmtNum(bodyFatPct(p, kg))} tahmin ediliyor (Deurenberg); verilen kilonun bir kısmı kas/su olduğundan 1 kg ≈ <b>${fmtNum(energyPerKg(p, kg))} kcal</b> (Hall 2008; 7700 kuralı yerine).</p>
    <p><b>5. Protein:</b> 1,4 g × ${fmtKg(Math.min(kg, bmi25Weight(p.heightCm)))} kg (mevcut kilo ile BMI 25 kilosundan küçüğü) = ${t.protein} g; 1,0 g × ${fmtKg(kg)} = ${t.proteinMin} g altı "düşük" sayılır.</p>
    <p><b>6. Karbonhidrat ve yağ:</b> Yağ hedefin %30'u (EFSA aralığı %20–35): ${fmtNum(t.goal)} × 0,30 ÷ 9 = ${t.fat} g. Karbonhidrat kalanı doldurur: (${fmtNum(t.goal)} − ${t.protein} × 4 − ${t.fat} × 9) ÷ 4 = ${t.carb} g. Yemek sekmesinde spor kalorisi de eklenmiş hedefle hesaplanır.</p>
    <p><b>7. Kendini düzeltme:</b> En az 21 gün kayıt (günde ≥2 öğün) ve haftada ≥2 tartı olunca, ortalama kayıtlı kalori ile tartı trendinden gerçek harcaman hesaplanır. Fark 100 kcal'den büyükse yeni hedef önerilir; sen onaylarsan uygulanır. Regl günleri tartı trendini az etkiler.</p>`;
}

registerView("settings", async () => {
  const f = $("#profileForm");
  if (!f.dataset.dirty) await fillProfile(f); // yazılıp kaydedilmemiş değerlerin üstüne yazma
  await renderDeficitPreview();
  await renderGoalExplain();

  const keyForm = async (sel, name) => {
    const k = await db.getSetting(name, "");
    if (!$(sel).dataset.dirty) $(sel).key.value = k ? "••••••••" + k.slice(-4) : "";
    return k;
  };
  const key = await keyForm("#geminiForm", "geminiKey");
  $("#geminiStatus").textContent = key ? `Kayıtlı (${(await db.getSetting("geminiModel", "")) || "model ilk kullanımda seçilecek"}).` : "Anahtar yok: yazı/foto ile ekleme kapalı.";

  $("#aiMode").value = await db.getSetting("aiMode", "hizli");
  await renderMedSettings($("#medsList"));
  await renderPush();
  const tkey = await keyForm("#tavilyForm", "tavilyKey");
  $("#tavilyStatus").textContent = tkey ? "Kayıtlı: önce kalori yazan sitelere bakılır." : "Anahtar yok: yalnızca Open Food Facts'e bakılır, bulunamazsa yapay zekâ tahmin eder.";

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

async function fillProfile(f) {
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
}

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
  delete f.dataset.dirty;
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
    (m) => `<button type="button" class="${m.id === selected ? "on" : ""}" role="radio" aria-checked="${m.id === selected}" ${attr}="${m.id}">${m.label}</button>`,
  ).join("");
}

// ---------- olaylar ----------

function changeDate(iso) {
  const max = addDays(todayISO(), MAX_FUTURE_DAYS);
  state.date = iso > max ? max : iso;
  render();
}

function bindEvents() {
  $("#prevDay").onclick = () => (sportHeader() ? shiftSportWeek(-1) : changeDate(addDays(state.date, -1)));
  $("#nextDay").onclick = () => (sportHeader() ? shiftSportWeek(1) : changeDate(addDays(state.date, 1)));
  $("#dateLabel").onclick = () => (state.view === "regl" || state.view === "settings" ? null : sportHeader() ? shiftSportWeek(0) : changeDate(todayISO()));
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
    const tog = t.closest("[data-toggle-meal]");
    if (tog) {
      const id = tog.dataset.toggleMeal;
      if (openMeals.has(id)) openMeals.delete(id);
      else openMeals.add(id);
      return render();
    }
    const q = t.closest("[data-qmy], [data-qmeal], [data-again]");
    if (q) return quickAdd(q);
    if (t.closest("[data-cycle-chip]")) {
      const c = await cycleChip();
      return openModal({
        title: c?.text ?? "Regl",
        html: `${c?.note || `<p class="small muted">Bu dönemde yemekle ilgili özel bir not yok.</p>`}
          <button class="btn" style="width:100%;margin-top:12px" data-close-goto="regl">Regl sekmesine git</button>`,
        onMount: (root) => root.querySelector("[data-close-goto]").addEventListener("click", () => {
          closeModal();
          setView("regl");
        }),
      });
    }
    if (t.closest("[data-goto-settings]")) return setView("settings");
    if (t.closest("[data-goto-sport]")) {
      state.sportWeek = 0;
      return setView("sport");
    }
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

  // Sık yediklerin: basılı tut → porsiyonu seçerek ekle
  let qTimer = null;
  $("#quickAdd").addEventListener("pointerdown", (ev) => {
    const b = ev.target.closest("[data-qmy]");
    if (!b) return;
    qTimer = setTimeout(() => {
      qTimer = "fired";
      const f = quickCache.my[Number(b.dataset.qmy)];
      if (f) {
        state.addMeal = quickCache.meal;
        startAdd(myItem(f));
      }
    }, 550);
  });
  for (const e of ["pointerup", "pointerleave", "pointercancel"]) $("#quickAdd").addEventListener(e, () => qTimer !== "fired" && clearTimeout(qTimer));
  $("#quickAdd").addEventListener("click", (ev) => {
    if (qTimer === "fired") {
      qTimer = null;
      ev.stopPropagation();
    }
  }, true);
  $("#quickAdd").addEventListener("contextmenu", (ev) => ev.preventDefault());

  // Yuvarlak Ekle: dokun → Ekle akışı; basılı tut → hızlı menü
  const fab = $("#fab"), fabMenu = $("#fabMenu");
  let fabTimer = null, fabLong = false;
  const closeFabMenu = () => (fabMenu.hidden = true);
  fab.addEventListener("pointerdown", () => {
    fabLong = false;
    fabTimer = setTimeout(() => {
      fabLong = true;
      fabMenu.hidden = false;
      navigator.vibrate?.(10);
    }, 450);
  });
  for (const e of ["pointerup", "pointerleave", "pointercancel"]) fab.addEventListener(e, () => clearTimeout(fabTimer));
  fab.addEventListener("contextmenu", (ev) => ev.preventDefault());
  fab.addEventListener("click", () => {
    if (fabLong) return;
    if (!fabMenu.hidden) return closeFabMenu();
    openFlow();
  });
  fabMenu.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-fab]");
    if (!b) return;
    closeFabMenu();
    const meal = defaultMeal();
    state.addMeal = meal;
    const act = b.dataset.fab;
    if (act === "photo") return openAI("", { photo: true });
    if (act === "barcode") return openBarcode();
    if (act === "manual") return openSheet({ mode: "add", name: "", kcalPer: null, qty: 1, meal, source: "elle", place: "disarida" });
    openFlow({ meal, step: "other" });
    setTimeout(() => $("#searchInput").focus(), 50);
  });
  document.addEventListener("pointerdown", (ev) => {
    if (!fabMenu.hidden && !ev.target.closest("#fabMenu, #fab")) closeFabMenu();
  });
  $("#flowBack").onclick = flowBack;
  $("#flowClose").onclick = closeFlow;
  $("#flowPick").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-fmed]")) {
      closeFlow();
      return openMedEditor();
    }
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
    const t = ev.target;
    const seg = t.closest("[data-mseg]");
    if (seg) {
      state.menuSeg = seg.dataset.mseg;
      return render();
    }
    const b = t.closest("[data-mtab]");
    if (b) {
      state.menuTab = b.dataset.mtab;
      return render();
    }
    const d = t.closest("[data-dish]");
    if (d && menuViewItems[Number(d.dataset.dish)]) return openDishInfo(menuViewItems[Number(d.dataset.dish)]);
    const a = t.closest("[data-algo-info]");
    if (a) openAlgoInfo(a.dataset.algoInfo);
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
      const v = al.dataset.algo || null;
      if ((sel.algo ?? null) === v) return;
      sel.algo = v;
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

  // Ayarlar: kaydedilmemiş yazı varken ekran yenilenirse (ör. anahtarı kopyalamaya gidip dönünce) silinmesin
  for (const id of ["#profileForm", "#geminiForm", "#tavilyForm"]) {
    $(id).addEventListener("input", (ev) => {
      if (ev.target.name !== "aiMode") ev.currentTarget.dataset.dirty = "1";
    });
    if (id !== "#profileForm") $(id).addEventListener("submit", (ev) => delete ev.currentTarget.dataset.dirty);
  }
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
  $("#pushBtn").onclick = async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      if (await push.currentSubscription()) {
        await push.disablePush();
        toast("Bildirimler kapatıldı");
      } else if ((await push.enablePush()) === "tamam") toast("Bildirimler açıldı");
    } catch (err) {
      toast(err.message || String(err));
    }
    btn.disabled = false;
    render();
  };
  $("#pushTest").onclick = async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      await push.testNotification();
      toast("Gönderildi; birkaç saniye içinde gelir");
    } catch (err) {
      toast(err.message || String(err), 5000);
    }
    btn.disabled = false;
    renderPush();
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
      $$("form[data-dirty]").forEach((x) => delete x.dataset.dirty);
      const n = await db.importAll(JSON.parse(await file.text()));
      await loadProfile();
      toast(`${n} kayıt içe aktarıldı`);
      render();
      push.syncPush();
    } catch (err) {
      toast(err.message || "Dosya okunamadı");
    }
  });
  $("#wipeBtn").onclick = async () => {
    if (!confirm("Tüm kayıtların, tartıların, spor programın ve ayarların bu telefondan silinecek. Emin misin?")) return;
    $$("form[data-dirty]").forEach((x) => delete x.dataset.dirty);
    await db.wipeAll();
    await loadProfile();
    toast("Tüm veriler silindi");
    render();
    push.syncPush(); // silinen ilaçların saatleri sunucuda da kalmasın
  };

  // Gün değiştiyse bugüne geç (dünkü ekrana kayıt girilmesin); uygulama açıkken gece yarısı geçince de.
  // Yemek ekleme ya da düzenleme penceresi açıkken yalnızca zaten "bugün"de olan ekran yeni güne geçer.
  let lastToday = todayISO();
  const checkDay = () => {
    const t = todayISO();
    if (t === lastToday) return false;
    if (!isBusy() || state.date === lastToday) state.date = t;
    lastToday = t;
    state.addMeal = defaultMeal();
    return true;
  };
  setInterval(() => {
    if (document.visibilityState === "visible" && !isBusy() && checkDay()) render();
  }, 30000);
  // Uygulamaya geri dönülünce: günü denetle, menüyü tazele
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible") return;
    checkDay();
    await loadMenu();
    render();
  });

  // Hızlı çift dokunuş aynı şeyi iki kez kaydetmesin: aynı form / ekle düğmesi 0,7 sn içinde bir kez çalışır
  const last = new Map();
  const again = (k) => {
    const now = performance.now(), dup = now - (last.get(k) ?? -1e9) < 700;
    if (!dup) last.set(k, now);
    return dup;
  };
  const ONCE = ["data-addcard", "data-meal-add", "data-qmy", "data-qmeal", "data-again"];
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.(`#aiSave, ${ONCE.map((a) => `[${a}]`).join(", ")}`);
    if (!b) {
      if (!ev.target.closest?.('[type="submit"]')) last.clear(); // arada başka bir şeye dokunuldu: çift dokunuş değil
      return;
    }
    const a = ONCE.find((x) => b.hasAttribute(x));
    if (again(a ? `${a}=${b.getAttribute(a)}` : b.id)) {
      ev.stopPropagation();
      ev.preventDefault();
    }
  }, true);
  document.addEventListener("submit", (ev) => {
    if (again(`form ${ev.target.id}`)) {
      ev.stopPropagation();
      ev.preventDefault();
    }
  }, true);

  // iPhone: iki parmakla büyütme kapalı; klavye kapanınca kaymış kalan ekran yerine otursun
  document.addEventListener("gesturestart", (ev) => ev.preventDefault());
  document.addEventListener("focusout", () => setTimeout(() => {
    if (!document.activeElement?.matches?.("input, textarea, select")) window.scrollTo(0, 0);
  }, 50));
}

/** Bir pencere açık ya da yarım kalmış yazı var mı? (kendiliğinden yenilenmesin) */
const isBusy = () => !!(state.flow || state.modal || state.sheet || document.querySelector(".oz-pop, form[data-dirty]"));

/**
 * Yeni sürüm: service worker bütün dosyaları birlikte indirip hazır olunca devreye girer; sayfa uygun bir anda
 * (yeni açılmışken ya da arka plandayken, pencere açık değilken) bir kez yenilenir.
 */
function registerSW() {
  const sw = navigator.serviceWorker;
  const had = !!sw.controller, t0 = performance.now();
  let ready = false;
  const reload = () => {
    if (!ready || isBusy()) return;
    ready = false;
    location.reload();
  };
  sw.addEventListener("controllerchange", () => {
    if (!had) return; // ilk kurulum
    ready = true;
    if (performance.now() - t0 < 15000 || document.visibilityState === "hidden") reload();
  });
  sw.register("sw.js").then((reg) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") reload();
      else reg.update().catch(() => {});
    });
  }).catch((err) => console.warn("SW kaydı başarısız", err));
}

/** Ayarlar → Bildirimler kartı */
async function renderPush() {
  const status = $("#pushStatus"), btn = $("#pushBtn"), test = $("#pushTest");
  if (!push.pushSupported()) {
    status.textContent = push.isStandalone() ? "Bu cihaz bildirimleri desteklemiyor (iOS 16.4 ve sonrası gerekir)." : "Önce uygulamayı Ana Ekrana ekle ve oradan aç; iPhone bildirimleri yalnızca öyle izin veriyor.";
    btn.hidden = test.hidden = true;
    return;
  }
  const sub = await push.currentSubscription().catch(() => null);
  const paint = (text, on) => {
    status.textContent = text;
    btn.hidden = false;
    btn.textContent = on ? "Bildirimleri kapat" : "Bildirimleri aç";
    btn.classList.toggle("primary", !on);
    test.hidden = !on;
  };
  if (!sub) return paint("Kapalı.", false);
  paint("Açık.", true);
  // Sunucuyu bekleme: Ayarlar internet yavaşken de hemen dolsun
  push.syncPush().then((r) => {
    if (r === "kapali") paint("Kapalı. Yeniden açman gerekiyor.", false);
    else if (r === "hata") paint("Açık ama sunucuya ulaşılamadı; internet gelince kendiliğinden yeniden denenir.", true);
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
  document.body.dataset.view = state.view;
  bindEvents();
  bindAdd({ openSheet, afterAdd });
  bindWeight();
  bindSport();
  bindRegl();
  bindOzel();
  bindMedCard($("#medCard"), () => state.date);
  bindMedSettings($("#medsList"));
  registerView("sport", renderSport);
  registerView("regl", renderRegl);
  await loadProfile();
  render();
  await loadMenu(true);
  loadFoodsLite();
  render();

  // ilaç bildirimine dokunulunca: Yemek'te bugün, ilgili saat vurgulu
  const openMed = (time) => {
    focusMed(time);
    state.date = todayISO();
    setView("today");
  };
  const q = new URLSearchParams(location.search).get("ilac");
  if (q != null) {
    history.replaceState(null, "", location.pathname);
    openMed(q);
  }
  navigator.serviceWorker?.addEventListener("message", (ev) => {
    if (ev.data?.type === "open-med") openMed(ev.data.time);
  });

  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && location.protocol !== "file:") registerSW();
  push.syncPush(); // ilaç saatleri sunucuda güncel mi
  document.addEventListener("visibilitychange", () => !document.hidden && push.syncPush());
}

init();
