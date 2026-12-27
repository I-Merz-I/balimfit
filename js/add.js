// Ekle penceresinin "Başka yerden" adımı: birleşik arama, barkod, yazı/foto (Gemini), elle giriş, kayıtlı öğünler,
// benim yiyeceklerim. Öğün, pencerenin ilk adımında seçilir (state.addMeal).
// Ayrıca menüde "değiştir" / "menüde olmayan" için ortak yemek seçici (openFoodPicker).
import * as db from "./db.js";
import { $, esc, state, mealLabel, fmtNum, fmtMacros, parseNum, toast, render, openModal, closeModal } from "./core.js";
import { searchAll, ORIGIN_LABEL } from "./search.js";
import { estimateFood, getKey, isGenericFood, isHomeMeal } from "./gemini.js";
import { findProducts, splitItems } from "./products.js";
import { startScanner, lookupBarcode } from "./barcode.js";

let openSheet = () => {};
let afterAdd = () => {};
let searchSeq = 0;
let lastResults = [];
let myCache = [];
let mealsCache = [];

const r1 = (n) => Math.round(n * 10) / 10;

// ---------- görünüm ----------

export async function renderAdd() {
  [myCache, mealsCache] = await Promise.all([db.rankedMyFoods(40), db.allMeals()]);
  const q = $("#searchInput").value.trim();
  $("#addLists").hidden = !!q;
  if (q) await runSearch();
  else $("#searchResults").innerHTML = "";

  $("#savedMealsTitle").hidden = !mealsCache.length;
  $("#savedMeals").innerHTML = mealsCache
    .map((m, i) => {
      const k = m.items.reduce((t, it) => t + (it.kcalPer || 0) * (it.qty || 1), 0);
      return `<li><button data-meal-add="${i}"><span class="name">${esc(m.name)}<span class="portion">${m.items.length} kalem: ${esc(m.items.map((it) => it.name).join(", "))}</span></span>
        <span class="kcal">${fmtNum(k)}<small> kcal</small></span><span class="plus" aria-hidden="true">＋</span></button></li>`;
    })
    .join("");

  $("#myFoodsTitle").hidden = !myCache.length;
  $("#myFoodsList").innerHTML = myCache.map((f, i) => rowHtml(myItem(f), `data-my="${i}"`)).join("");
  $("#addEmptyHint").hidden = !!(myCache.length || mealsCache.length);
}

const ICO_AI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z"/><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/></svg>';
const ICO_PK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>';
const ICO_MN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';

export const myItem = (f) => ({ name: f.name, place: f.place, kcal: f.kcal, p: f.p, c: f.c, f: f.f, portion: f.portion, origin: "my", myId: f.id, per100: f.per100, servingG: f.servingG, packageG: f.packageG, barcode: f.barcode });

function rowHtml(it, attr) {
  const sub = [it.place, it.portion, it.per100 ? `100 g: ${fmtNum(it.per100.kcal)} kcal` : ""].filter(Boolean).join(" · ");
  return `<li><button ${attr}><span class="name">${esc(it.name)}${it.origin !== "my" ? ` <span class="badge">${esc(ORIGIN_LABEL[it.origin] ?? "")}</span>` : ""}
    ${sub ? `<span class="portion">${esc(sub)}</span>` : ""}</span>
    <span class="kcal">${it.per100 && !it.kcal ? "" : `${fmtNum(it.kcal)}<small> kcal</small>`}</span><span class="plus" aria-hidden="true">＋</span></button></li>`;
}

async function runSearch() {
  const q = $("#searchInput").value.trim();
  const seq = ++searchSeq;
  if (!q) {
    lastResults = [];
    $("#searchResults").innerHTML = "";
    $("#addLists").hidden = false;
    return;
  }
  const res = await searchAll(q, { limit: 30 });
  if (seq !== searchSeq) return;
  lastResults = res;
  $("#addLists").hidden = true;
  $("#searchResults").innerHTML =
    res.map((it, i) => rowHtml(it, `data-res="${i}"`)).join("") +
    `<li><button data-pkg-q="1"><span class="lico pk">${ICO_PK}</span><span class="name">"${esc(q)}" ambalajlı ürün<span class="portion">Market ve kalori sitelerindeki etiket değerleri</span></span><span class="chev">›</span></button></li>` +
    `<li><button data-ai-q="1"><span class="lico ai">${ICO_AI}</span><span class="name">"${esc(q)}" için yapay zekâya sor<span class="portion">Bulamadıysan kalori ve makroları tahmin eder</span></span><span class="chev">›</span></button></li>` +
    `<li><button data-manual-q="1"><span class="lico mn">${ICO_MN}</span><span class="name">"${esc(q)}" elle gir<span class="portion">Kaloriyi sen yazarsın</span></span><span class="chev">›</span></button></li>`;
}

/** Bir arama sonucunu / kişisel yiyeceği eklemeye başla */
export function startAdd(it) {
  if (it.per100) {
    return openAmountModal(it, (g, label) => addPer100(it, g, label));
  }
  const outside = it.origin === "my" || it.origin === "dis" || it.origin === "liste";
  openSheet({
    mode: "add", name: it.name, kcalPer: it.kcal, qty: 1, meal: state.addMeal,
    proteinPer: it.p, carbPer: it.c, fatPer: it.f,
    source: it.origin === "my" ? "my" : it.origin === "menu" ? "db" : it.origin,
    place: outside ? "disarida" : undefined, placeName: it.place, portion: it.portion,
  });
}

/** 100 g değerli yiyecek (barkod/etiket): gram kadar ekle ve hatırla */
async function addPer100(food, grams, label) {
  const k = (food.per100.kcal * grams) / 100;
  const m = (v) => r1(((v ?? 0) * grams) / 100);
  const portion = label || `${fmtNum(grams)} g`;
  const ids = await db.addEntries([{
    date: state.date, meal: state.addMeal, name: food.name, kcalPer: Math.round(k), qty: 1, source: "barkod", place: "disarida",
    proteinPer: m(food.per100.p), carbPer: m(food.per100.c), fatPer: m(food.per100.f), portion,
  }]);
  await db.saveMyFood({
    name: food.name, place: food.place, kcal: Math.round(k), p: m(food.per100.p), c: m(food.per100.c), f: m(food.per100.f),
    portion, per100: food.per100, servingG: food.servingG ?? undefined, packageG: food.packageG ?? undefined,
    barcode: food.barcode, lastGrams: grams, source: "barkod",
  });
  $("#searchInput").value = "";
  afterAdd(ids, `${mealLabel(state.addMeal)}: ${food.name} (${portion}) +${fmtNum(k)} kcal`);
}

// ---------- miktar (gram / adet) ----------

function openAmountModal(food, onDone) {
  const p = food.per100;
  const opts = [];
  if (food.servingG) opts.push([food.servingG, `1 porsiyon/adet (${fmtNum(food.servingG)} g)`]);
  if (food.packageG && food.packageG !== food.servingG) opts.push([food.packageG, `Paketin tamamı (${fmtNum(food.packageG)} g)`]);
  const start = food.lastGrams || food.servingG || 100;
  openModal({
    title: food.name,
    html: `
      <p class="small muted" style="margin-top:0">100 g: ${fmtNum(p.kcal)} kcal · ${fmtMacros(p)}</p>
      ${opts.length ? `<div class="chips">${opts.map(([g, l]) => `<button type="button" class="chip" data-g="${g}">${esc(l)}</button>`).join("")}</div>` : ""}
      <form class="form" id="amtForm">
        <div class="row">
          <label>Kaç gram?<input class="inp" name="g" inputmode="decimal" value="${start}" required /></label>
          ${food.servingG ? `<label>veya kaç adet?<input class="inp" name="n" inputmode="decimal" placeholder="1" /></label>` : ""}
        </div>
        <p class="sheet-total" id="amtTotal"></p>
        <button class="btn primary" type="submit">${esc(mealLabel(state.addMeal))} ekle</button>
      </form>`,
    onMount: (root) => {
      const f = root.querySelector("#amtForm");
      const upd = () => {
        const g = parseNum(f.g.value) || 0;
        root.querySelector("#amtTotal").textContent = `${fmtNum((p.kcal * g) / 100)} kcal · P ${fmtNum((p.p * g) / 100)} g`;
      };
      f.addEventListener("input", (ev) => {
        if (ev.target.name === "n" && food.servingG) f.g.value = Math.round((parseNum(f.n.value) || 0) * food.servingG);
        upd();
      });
      root.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => {
        f.g.value = b.dataset.g;
        if (f.n) f.n.value = "";
        upd();
      }));
      f.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const g = parseNum(f.g.value);
        if (!(g > 0 && g < 5000)) return toast("Gramı yaz");
        const n = f.n ? parseNum(f.n.value) : NaN;
        closeModal();
        onDone(g, n > 0 ? `${String(n).replace(".", ",")} adet (${fmtNum(g)} g)` : `${fmtNum(g)} g`);
      });
      upd();
    },
  });
}

// ---------- barkod ----------

export function openBarcode() {
  let stop = null;
  openModal({
    title: "Barkod okut",
    full: true,
    html: `
      <div class="scanner"><video playsinline muted></video></div>
      <p class="small muted" id="scanMsg">Barkodu kırmızı çizginin üstüne getir.</p>
      <form class="row" id="codeForm"><label>veya numarayı yaz<input class="inp" name="code" inputmode="numeric" pattern="[0-9]*" placeholder="8690…" /></label>
        <button class="btn" type="submit">Ara</button></form>`,
    onMount: async (root) => {
      const msg = root.querySelector("#scanMsg");
      root.querySelector("#codeForm").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const code = ev.target.code.value.trim();
        if (!/^\d{8,14}$/.test(code)) return toast("8–14 haneli numara yaz");
        stop?.();
        handleCode(code);
      });
      try {
        stop = await startScanner(root.querySelector("video"), (code) => handleCode(code), (err) => (msg.textContent = err.message));
      } catch (err) {
        msg.textContent = err.message || "Kamera açılamadı; numarayı elle yaz.";
      }
    },
    onClose: () => stop?.(),
  });
}

async function handleCode(code) {
  const body = $("#modalBody");
  if (body) body.innerHTML = `<p><span class="spinner"></span> ${esc(code)} aranıyor…</p>`;
  let r = null;
  try {
    r = await lookupBarcode(code);
  } catch (err) {
    if (!navigator.onLine) return openLabelForm(code, null, "İnternet yok. Etiketteki değerleri gir; bu ürün telefonda hatırlanır.");
    return openLabelForm(code, null, `Sorgu başarısız (${err.message}). Etiketteki değerleri gir.`);
  }
  if (r?.per100) {
    return openAmountModal({ ...r, barcode: code, lastGrams: r.servingG || null }, (g, label) => addPer100({ ...r, barcode: code }, g, label));
  }
  openLabelForm(code, r, r ? "Ürün bulundu ama besin değeri yok. Etiketten 100 g değerlerini gir." : "Ürün veritabanında yok. Etiketten 100 g değerlerini gir; bir dahakine okutunca hatırlanır.");
}

function openLabelForm(code, found, note) {
  openModal({
    title: "Etiketten gir",
    html: `
      <p class="small muted" style="margin-top:0">${esc(note)}</p>
      <form class="form" id="lblForm">
        <label>Ürün adı<input class="inp" name="name" required value="${esc(found?.name ?? "")}" placeholder="ör. Eti Lifalif" /></label>
        <div class="row">
          <label>kcal / 100 g<input class="inp" name="kcal" inputmode="decimal" required /></label>
          <label>Protein<input class="inp" name="p" inputmode="decimal" placeholder="g" /></label>
        </div>
        <div class="row">
          <label>Karbonhidrat<input class="inp" name="c" inputmode="decimal" placeholder="g" /></label>
          <label>Yağ<input class="inp" name="f" inputmode="decimal" placeholder="g" /></label>
        </div>
        <label>1 adet/porsiyon kaç gram? (isteğe bağlı)<input class="inp" name="serving" inputmode="decimal" /></label>
        <button class="btn primary" type="submit">Devam</button>
      </form>`,
    onMount: (root) => {
      root.querySelector("#lblForm").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const f = ev.target;
        const kcal = parseNum(f.kcal.value);
        if (!(kcal >= 0 && kcal <= 950)) return toast("100 g kalorisi 0–950 arası olmalı");
        const v = (x) => (parseNum(x) >= 0 ? r1(parseNum(x)) : 0);
        const food = {
          name: f.name.value.trim(), barcode: code || undefined, per100: { kcal, p: v(f.p.value), c: v(f.c.value), f: v(f.f.value) },
          servingG: parseNum(f.serving.value) > 0 ? parseNum(f.serving.value) : null,
        };
        openAmountModal(food, (g, label) => addPer100(food, g, label));
      });
    },
  });
}

// ---------- ambalajlı ürün (kalori yazan siteler) ----------

const productRow = (x, i) => `<li><button type="button" class="pick" data-prod="${i}"><span class="name">${esc(x.name)}
  <span class="sub">${esc([x.site, `100 g: ${fmtNum(x.per100.kcal)} kcal`, x.noMacros ? "makrolar yok" : ""].filter(Boolean).join(" · "))}</span></span>
  <span class="kcal">${x.servingG ? `${fmtNum((x.per100.kcal * x.servingG) / 100)}<small> kcal<br>${fmtNum(x.servingG)} g</small>` : ""}</span><span class="chev" aria-hidden="true">›</span></button></li>`;

const PROBLEM = {
  anahtaryok: "Market siteleri için Ayarlar'a Tavily anahtarı gerekiyor; yalnızca Open Food Facts'e bakıldı.",
};

/** Bulunan ürünleri kutuya yaz; dokununca kaç gram yendiği sorulur */
function showProducts(box, text, items, { problem, waiting, onAI }) {
  box.innerHTML = `
    ${items.length ? `<p class="small muted">Hangisi? Dokun, sonra ne kadar yediğini yaz.</p><ul class="mlist prods">${items.map(productRow).join("")}</ul>` : ""}
    ${waiting ? `<p class="small muted"><span class="spinner"></span> Market sitelerine de bakılıyor…</p>` : ""}
    ${!items.length && !waiting ? `<p>"${esc(text)}" kalori sitelerinde bulunamadı. Marka adını da yazmayı dene (ör. "Eti Karam").</p>` : ""}
    ${problem && !waiting ? `<p class="small muted">${esc(PROBLEM[problem] ?? problem)}</p>` : ""}
    ${waiting ? "" : `<button type="button" class="btn prod-ai">${items.length ? "Hiçbiri değil, yapay zekâ hesaplasın" : "Yapay zekâ hesaplasın"}</button>`}`;
  box.querySelectorAll("[data-prod]").forEach((b) => (b.onclick = () => {
    const x = items[Number(b.dataset.prod)];
    const food = { name: x.name, per100: x.per100, servingG: x.servingG, packageG: x.packageG };
    openAmountModal(food, (g, label) => addPer100(food, g, label));
  }));
  box.querySelector(".prod-ai")?.addEventListener("click", onAI);
}

/** Arama kutusundaki yazıyı ambalajlı ürün olarak ara */
function openProducts(q) {
  openModal({
    title: "Ambalajlı ürün",
    full: true,
    html: `
      <form class="prod-form" id="prodForm"><input type="search" class="inp" name="q" value="${esc(q)}" placeholder="Marka ve ürün: Eti Karam" autocomplete="off" enterkeyhint="search" />
        <button class="btn primary" type="submit">Ara</button></form>
      <div id="prodOut"></div>`,
    onMount: (root) => {
      const f = root.querySelector("#prodForm");
      const out = root.querySelector("#prodOut");
      let seq = 0;
      const run = async () => {
        const text = f.q.value.trim();
        if (!text) return toast("Ürünün adını yaz");
        const s = ++seq;
        const opts = { onAI: () => openAI(text, { skipProducts: true }) };
        out.innerHTML = `<p><span class="spinner"></span> Kalori yazan sitelere bakılıyor…</p>`;
        const r = await findProducts(text, { onPartial: (items) => s === seq && items.length && showProducts(out, text, items, { ...opts, waiting: true }) });
        if (s === seq && out.isConnected) showProducts(out, text, r.items, { ...opts, problem: r.problem });
      };
      f.addEventListener("submit", (ev) => {
        ev.preventDefault();
        f.q.blur();
        run();
      });
      run();
    },
  });
}

// ---------- yazı + foto (Gemini) ----------

export function openAI(prefill = "", { pickOne = null, photo = false, skipProducts = false } = {}) {
  openModal({
    title: pickOne ? "Yapay zekâ ile bul" : "Yaz / fotoğraf çek",
    full: true,
    html: `
      <form class="form" id="aiForm">
        <label>Ne yedin?<textarea class="inp" name="text" placeholder="ör. Hot Döner'den 1 tavuk dürüm ve ayran">${esc(prefill)}</textarea></label>
        ${pickOne ? "" : `<label>Nereden? (isteğe bağlı)<input class="inp" name="place" placeholder="ör. Hot Döner ya da Ev" /></label>
        <div class="chips ai-place"><button type="button" class="chip" data-home>🏠 Ev yemeği</button></div>`}
        <label>Fotoğraf (isteğe bağlı)<input type="file" name="photo" accept="image/*" /></label>
        <img class="photo-prev" id="aiPrev" hidden alt="" />
        <button class="btn primary" type="submit">Hesapla</button>
      </form>
      <div id="aiOut"></div>`,
    onMount: async (root) => {
      const f = root.querySelector("#aiForm");
      // + düğmesinin "Fotoğraf çek"i: seçici aynı dokunuşta açılmalı (await'ten önce)
      if (photo) f.photo.click();
      if (!(await getKey())) {
        root.querySelector("#aiOut").innerHTML = `<div class="note warn-note"><span class="ico">🔑</span><div class="note-body">Bunun için Ayarlar'a ücretsiz Gemini anahtarı girmen gerekiyor.</div></div>`;
      }
      // "Ev yemeği": Nereden = Ev → internet araması atlanır, ev porsiyonuyla tahmin edilir
      const homeBtn = root.querySelector("[data-home]");
      if (homeBtn) {
        const sync = () => homeBtn.classList.toggle("on", isHomeMeal("", f.place.value));
        homeBtn.addEventListener("click", () => {
          f.place.value = homeBtn.classList.contains("on") ? "" : "Ev";
          sync();
        });
        f.place.addEventListener("input", sync);
      }
      f.photo.addEventListener("change", () => {
        const file = f.photo.files?.[0];
        const img = root.querySelector("#aiPrev");
        if (img.src) URL.revokeObjectURL(img.src);
        img.hidden = !file;
        if (file) img.src = URL.createObjectURL(file);
      });
      f.text.addEventListener("input", () => (skipProducts = false)); // yazı değişti: siteler yeniden denensin
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const text = f.text.value.trim();
        const imageFile = f.photo.files?.[0] ?? null;
        if (!text && !imageFile) return toast("Bir şey yaz ya da fotoğraf seç");
        const out = root.querySelector("#aiOut");
        const btn = f.querySelector('button[type="submit"]');
        btn.disabled = true;
        // Adım + geçen süre (donmadığı görünsün)
        const t0 = Date.now();
        let cur = "Tahmin ediliyor…";
        const paint = () => (out.innerHTML = `<p><span class="spinner"></span> ${esc(cur)} <span class="muted">${Math.round((Date.now() - t0) / 1000)} sn</span></p>`);
        paint();
        const timer = setInterval(paint, 1000);
        try {
          const place = f.place?.value.trim() || "";
          // Tek bir ambalajlı ürün yazıldıysa yapay zekâya gerek yok: etiket değerini listeden seçtir
          const tryProducts = !skipProducts && !pickOne && !imageFile && !place && !isHomeMeal(text, place);
          if (tryProducts && splitItems(text).length === 1 && !(await isGenericFood(text))) {
            cur = "Kalori yazan sitelere bakılıyor…";
            paint();
            const found = await findProducts(text);
            if (!out.isConnected) return;
            if (found.items.some((x) => x.strong)) {
              clearInterval(timer);
              return showProducts(out, text, found.items, { onAI: () => { skipProducts = true; btn.click(); } });
            }
          }
          const r = await estimateFood({ text, place, imageFile, skipProducts, onStep: (msg) => { cur = msg; paint(); } });
          clearInterval(timer);
          showAIResult(out, r, place, pickOne);
        } catch (err) {
          clearInterval(timer);
          out.innerHTML = `<div class="note warn-note"><span class="ico">⚠️</span><div class="note-body">${esc(err.message || String(err))}</div></div>`;
        } finally {
          clearInterval(timer);
          btn.disabled = false;
        }
      });
    },
  });
}

function searchLine(r) {
  const src = r.sources?.length ? r.sources.join(", ") : "";
  if (r.search === "ok") return `🔎 İnternette arandı${src ? `: ${src}` : ""}.`;
  if (r.search === "bulunamadi") return `🔎 İnternette arandı ama resmi değer bulunamadı${src ? ` (bakılan: ${src})` : ""}; değerler tahmin.`;
  if (r.search === "sonucyok") return "🔎 İnternette sonuç çıkmadı; değerler tahmin.";
  if (r.search === "ev") return "🏠 Ev yemeği: internette aranmadı; değerler ev porsiyonuna göre tahmin.";
  if (r.search === "anahtaryok") return "İnternet araması kapalı (Ayarlar'a Tavily anahtarı ekleyebilirsin); değerler tahmin.";
  if (r.search?.startsWith("hata")) return `İnternet araması çalışmadı (${r.search.replace(/^hata:\s*/, "")}); değerler tahmin.`;
  return "Değerler tahmin.";
}

function showAIResult(out, r, place, pickOne) {
  out.innerHTML = `
    <p class="small muted">${esc(searchLine(r))} Kontrol et, gerekirse düzelt. ${r.note ? esc(r.note) : ""}</p>
    ${r.searchLog?.length ? `<details class="sub-details small"><summary>Arama ayrıntısı</summary><pre style="white-space:pre-wrap;font-size:11px;margin:4px 0">${esc(r.searchLog.join("\n"))}</pre></details>` : ""}
    <div id="aiItems">${r.items.map((it, i) => `
      <div class="ai-item" data-i="${i}">
        <input type="${pickOne ? "radio" : "checkbox"}" name="aisel" ${pickOne ? (i === 0 ? "checked" : "") : "checked"} />
        <input class="inp" name="name" value="${esc(it.name)}" />
        <div class="ai-fields">
          <label>kcal<input class="inp" name="kcal" inputmode="decimal" value="${it.kcal}" /></label>
          <label>Protein<input class="inp" name="p" inputmode="decimal" value="${it.protein}" /></label>
          <label>Karb.<input class="inp" name="c" inputmode="decimal" value="${it.carb}" /></label>
          <label>Yağ<input class="inp" name="f" inputmode="decimal" value="${it.fat}" /></label>
        </div>
        ${it.portion || it.grams || it.source ? `<span></span><span class="small muted">${esc([it.portion, it.grams ? `~${it.grams} g` : "", it.source ? `kaynak: ${it.source}` : ""].filter(Boolean).join(" · "))}</span>` : ""}
      </div>`).join("")}</div>
    <p class="sheet-total" id="aiTotal"></p>
    <button class="btn primary" id="aiSave" style="width:100%">${pickOne ? "Bunu seç" : `${esc(mealLabel(state.addMeal))} ekle`}</button>
    <p class="small muted center">Tahmin: ${esc(r.model)}. Kaydedilenler "Benim yiyeceklerim"e eklenir.</p>`;
  const read = () =>
    [...out.querySelectorAll(".ai-item")].map((row) => {
      const q = (n) => row.querySelector(`[name="${n}"]`);
      return {
        on: q("aisel").checked, name: q("name").value.trim(), kcal: Math.round(parseNum(q("kcal").value) || 0),
        p: r1(parseNum(q("p").value) || 0), c: r1(parseNum(q("c").value) || 0), f: r1(parseNum(q("f").value) || 0),
        portion: r.items[Number(row.dataset.i)].portion,
      };
    });
  const upd = () => {
    const sel = read().filter((x) => x.on && x.name);
    out.querySelector("#aiTotal").textContent = `${fmtNum(sel.reduce((t, x) => t + x.kcal, 0))} kcal · P ${fmtNum(sel.reduce((t, x) => t + x.p, 0))} g`;
  };
  out.addEventListener("input", upd);
  out.addEventListener("change", upd);
  upd();
  out.querySelector("#aiSave").onclick = async () => {
    const sel = read().filter((x) => x.on && x.name);
    if (!sel.length) return toast("En az birini seç");
    if (pickOne) {
      closeModal();
      const x = sel[0];
      return pickOne({ name: x.name, kcal: x.kcal, p: x.p, c: x.c, f: x.f });
    }
    const ids = await db.addEntries(sel.map((x) => ({
      date: state.date, meal: state.addMeal, name: x.name, kcalPer: x.kcal, qty: 1, source: "ai", place: "disarida",
      proteinPer: x.p, carbPer: x.c, fatPer: x.f, portion: x.portion,
    })));
    for (const x of sel) await db.saveMyFood({ name: x.name, place: place || undefined, kcal: x.kcal, p: x.p, c: x.c, f: x.f, portion: x.portion, source: "ai" });
    closeModal();
    $("#searchInput").value = "";
    afterAdd(ids, `${mealLabel(state.addMeal)}: +${fmtNum(sel.reduce((t, x) => t + x.kcal, 0))} kcal eklendi`);
  };
}

// ---------- ortak yemek seçici (menüde değiştir / ekle) ----------

/**
 * openFoodPicker({ title, hint, prefGroup, prefSrc, onPick(food) })
 * food: { name, kcal, p?, c?, f?, g? }
 */
export function openFoodPicker({ title, hint, prefGroup, prefSrc, onPick }) {
  let results = [];
  let seq = 0;
  const pick = (food) => {
    closeModal();
    onPick(food);
  };
  openModal({
    title,
    full: true,
    html: `
      <p class="small muted" style="margin-top:0">${esc(hint ?? "")}</p>
      <input type="search" class="inp" id="pickQ" placeholder="Ara…" autocomplete="off" enterkeyhint="search" />
      <ul class="mlist" id="pickList"></ul>`,
    onMount: (root) => {
      const input = root.querySelector("#pickQ");
      const list = root.querySelector("#pickList");
      const show = async () => {
        const q = input.value.trim();
        const s = ++seq;
        results = await searchAll(q, { prefGroup, prefSrc, limit: 30 });
        if (s !== seq) return;
        list.innerHTML =
          results.map((it, i) => `<li><button class="pick" data-i="${i}"><span class="name">${esc(it.name)} <span class="badge">${esc(ORIGIN_LABEL[it.origin] ?? "")}</span>
            ${it.portion || it.place ? `<span class="sub">${esc([it.place, it.portion].filter(Boolean).join(" · "))}</span>` : ""}</span>
            <span class="kcal">${fmtNum(it.kcal)}<small> kcal</small></span></button></li>`).join("") +
          (q ? `<li><button class="pick" data-ai="1"><span class="lico ai">${ICO_AI}</span><span class="name">Yapay zekâya sor: "${esc(q)}"</span><span class="chev">›</span></button></li>
                <li><button class="pick" data-manual="1"><span class="lico mn">${ICO_MN}</span><span class="name">"${esc(q)}" kalorisini ben yazayım</span><span class="chev">›</span></button></li>` : "");
      };
      input.addEventListener("input", show);
      list.addEventListener("click", (ev) => {
        const b = ev.target.closest("button.pick");
        if (!b) return;
        const q = input.value.trim();
        if (b.dataset.ai) return openAI(q, { pickOne: onPick });
        if (b.dataset.manual) {
          const k = parseNum(prompt(`${q}: 1 porsiyon kaç kcal?`, ""));
          if (k >= 0) pick({ name: q, kcal: Math.round(k) });
          return;
        }
        const it = results[Number(b.dataset.i)];
        if (it.origin === "my" && it.myId) db.useMyFood(it.myId);
        pick({ name: it.name, kcal: it.kcal, p: it.p, c: it.c, f: it.f, g: it.g });
      });
      show();
      setTimeout(() => input.focus(), 200);
    },
  });
}

// ---------- olaylar ----------

export function bindAdd(deps) {
  openSheet = deps.openSheet;
  afterAdd = deps.afterAdd;
  let timer;
  $("#searchInput").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 120);
  });
  $("#barcodeBtn").onclick = openBarcode;
  $("#aiBtn").onclick = () => openAI($("#searchInput").value.trim());
  $("#manualBtn").onclick = () =>
    openSheet({ mode: "add", name: $("#searchInput").value.trim(), kcalPer: null, qty: 1, meal: state.addMeal, source: "elle", place: "disarida" });

  $("#searchResults").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const q = $("#searchInput").value.trim();
    if (b.dataset.pkgQ) return openProducts(q);
    if (b.dataset.aiQ) return openAI(q);
    if (b.dataset.manualQ) return openSheet({ mode: "add", name: q, kcalPer: null, qty: 1, meal: state.addMeal, source: "elle", place: "disarida" });
    const it = lastResults[Number(b.dataset.res)];
    if (it) startAdd(it);
  });
  $("#myFoodsList").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-my]");
    if (b) startAdd(myItem(myCache[Number(b.dataset.my)]));
  });
  // Uzun bas: kişisel yiyeceği / kayıtlı öğünü sil
  const longPress = (el, fn) => {
    let t;
    el.addEventListener("touchstart", (ev) => (t = setTimeout(() => fn(ev), 650)), { passive: true });
    for (const e of ["touchend", "touchmove", "touchcancel"]) el.addEventListener(e, () => clearTimeout(t), { passive: true });
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      fn(ev);
    });
  };
  longPress($("#myFoodsList"), async (ev) => {
    const b = ev.target.closest("[data-my]");
    const f = b && myCache[Number(b.dataset.my)];
    if (f && confirm(`"${f.name}" listenden silinsin mi?`)) {
      await db.deleteMyFood(f.id);
      render();
    }
  });
  longPress($("#savedMeals"), async (ev) => {
    const b = ev.target.closest("[data-meal-add]");
    const m = b && mealsCache[Number(b.dataset.mealAdd)];
    if (m && confirm(`"${m.name}" kayıtlı öğünü silinsin mi?`)) {
      await db.deleteMeal(m.id);
      render();
    }
  });
  $("#savedMeals").addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-meal-add]");
    const m = b && mealsCache[Number(b.dataset.mealAdd)];
    if (!m) return;
    const ids = await db.addEntries(m.items.map((it) => ({ ...it, date: state.date, meal: state.addMeal })));
    afterAdd(ids, `${mealLabel(state.addMeal)}: ${m.name} eklendi`);
  });
}
