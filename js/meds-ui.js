// İlaç hatırlatması arayüzü: Yemek'teki "İlaçlar" kartı, ilaç ekle/düzenle penceresi, Ayarlar → İlaçlarım.
// Hesaplar js/meds.js'de; bildirim sw.js (showMed) ve .github/workflows/med-push.yml'de.
import * as db from "./db.js";
import * as push from "./push.js";
import { $, esc, state, todayISO, fmtShort, toast, render, openModal, closeModal } from "./core.js";
import { DEFAULT_TIMES, dosesFor, slotLog, slotState, notifyTimes, joinNames, medSummary, validTime, toMin } from "./meds.js";

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const hhmm = (ms) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
/** "09:12'de", "10:30'da", "09:40'ta": son okunan sayıya göre ek */
export function timeSuffix(t) {
  const [h, m] = t.split(":").map(Number);
  const n = m || h;
  if (n === 0) return "da";
  const ones = { 1: "de", 2: "de", 3: "te", 4: "te", 5: "te", 6: "da", 7: "de", 8: "de", 9: "da" };
  const tens = { 1: "da", 2: "de", 3: "da", 4: "ta", 5: "de" };
  return n % 10 ? ones[n % 10] : tens[n / 10];
}
const dayLong = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

/** Bildirimden açılınca vurgulanacak saat ("21:00") */
let focusTime = null, focusUntil = 0;
export function focusMed(time) {
  focusTime = time || "*";
  focusUntil = Date.now() + 20000; // birkaç yeniden çizimde de vurgulu kalsın
}

// ---------- Yemek: İlaçlar kartı ----------

export async function medCardHtml(date) {
  const meds = await db.allMeds();
  const slots = dosesFor(meds, date);
  if (!slots.length) return "";
  const log = await db.medLogFor(date);
  const today = todayISO(), now = nowMin();
  let done = 0, total = 0;
  const rows = slots.map((s) => {
    const st = slotState(s, log, date, today, now);
    const { taken, takenAt } = slotLog(s, log);
    total += s.meds.length;
    done += taken.size;
    const names = s.meds.map((m) => m.name);
    let sub = "";
    if (st === "done") sub = takenAt ? `${hhmm(takenAt)}'${timeSuffix(hhmm(takenAt))} içildi` : "içildi";
    else if (taken.size) sub = `${taken.size}/${s.meds.length} içildi`;
    else if (st === "missed") sub = "işaretlenmedi";
    else if (st === "due") sub = "saati geldi";
    let act;
    if (st === "done") act = `<button class="md-ok" data-med-undo="${s.time}" aria-label="${esc(s.time)} işaretini kaldır">${CHECK}</button>`;
    else if (date > today) act = "";
    else if (st === "later") act = `<button class="md-ring" data-med-take="${s.time}" aria-label="${esc(s.time)} içtim olarak işaretle"></button>`;
    else act = `<button class="btn md-take" data-med-take="${s.time}">İçtim</button>`;
    const focus = focusTime && Date.now() < focusUntil && date === today && (focusTime === s.time || (focusTime === "*" && st === "due"));
    return `<div class="md-r ${st} ${focus ? "focus" : ""}" data-med-row="${s.time}">
      <span class="md-tm">${esc(s.time)}</span>
      <button class="md-g" data-med-slot="${s.time}"><b>${esc(joinNames(names))}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</button>${act}</div>`;
  }).join("");
  return `<div class="card md-card">
    <div class="md-h"><b>İlaçlar</b><span>${date === today ? "bugün" : esc(fmtShort(date))} ${done}/${total}</span>
      <button class="md-add" data-med-add="1" aria-label="İlaç ekle">＋</button></div>
    ${rows}</div>`;
}

async function slotOf(date, time) {
  return dosesFor(await db.allMeds(), date).find((s) => s.time === time);
}

async function take(date, time) {
  const s = await slotOf(date, time);
  if (!s) return;
  const { taken } = slotLog(s, await db.medLogFor(date));
  const ids = s.meds.filter((m) => !taken.has(m.id)).map((m) => m.id);
  for (const id of ids) await db.setTaken(date, id, time, true);
  await render();
  toast(`${time}: ${joinNames(s.meds.filter((m) => ids.includes(m.id)).map((m) => m.name))} içildi`, 5000, {
    label: "Geri al",
    fn: async () => {
      for (const id of ids) await db.setTaken(date, id, time, false);
      render();
    },
  });
}

async function undo(date, time) {
  const s = await slotOf(date, time);
  if (!s) return;
  const prev = (await db.medLogFor(date)).filter((l) => l.time === time && s.meds.some((m) => m.id === l.medId));
  for (const l of prev) await db.setTaken(date, l.medId, time, false);
  await render();
  toast(`${time} işareti kaldırıldı`, 5000, {
    label: "Geri al",
    fn: async () => {
      for (const l of prev) await db.setTaken(date, l.medId, time, true, l.takenAt);
      render();
    },
  });
}

/** Bir saatteki ilaçlar tek tek: işaretle / kaldır / düzenle */
async function openSlot(date, time) {
  const s = await slotOf(date, time);
  if (!s) return;
  const future = date > todayISO();
  const paint = async (root) => {
    const { taken } = slotLog(s, await db.medLogFor(date));
    root.innerHTML = `<ul class="mlist md-sl">${s.meds.map((m) => `<li><div class="md-si">
        ${future ? "" : `<button class="${taken.has(m.id) ? "md-ok" : "md-ring"}" data-one="${m.id}" aria-label="${esc(m.name)}: ${taken.has(m.id) ? "işareti kaldır" : "içtim"}">${taken.has(m.id) ? CHECK : ""}</button>`}
        <span class="name">${esc(m.name)}<span class="sub">${esc(medSummary(m))}</span></span>
        <button class="linkbtn" data-edit="${m.id}">Düzenle</button></div></li>`).join("")}</ul>
      <p class="small muted">${future ? "İleri tarihte işaret konmaz." : "Daireye dokununca o ilaç içildi olarak işaretlenir."}</p>`;
  };
  openModal({
    title: `${time} · ${date === todayISO() ? "bugün" : dayLong(date)}`,
    html: `<div id="mdSlot"></div>`,
    onMount: async (root) => {
      const box = root.querySelector("#mdSlot");
      await paint(box);
      box.addEventListener("click", async (ev) => {
        const one = ev.target.closest("[data-one]");
        if (one) {
          const on = !one.classList.contains("md-ok");
          await db.setTaken(date, one.dataset.one, time, on);
          await paint(box);
          return render();
        }
        const ed = ev.target.closest("[data-edit]");
        if (ed) openMedEditor(s.meds.find((m) => m.id === ed.dataset.edit));
      });
    },
  });
}

export function bindMedCard(container, getDate) {
  container.addEventListener("click", (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    const date = getDate();
    if (t.dataset.medAdd) return openMedEditor();
    if (t.dataset.medTake) return take(date, t.dataset.medTake);
    if (t.dataset.medUndo) return undo(date, t.dataset.medUndo);
    if (t.dataset.medSlot) return openSlot(date, t.dataset.medSlot);
  });
}

// ---------- ekle / düzenle ----------

export function openMedEditor(med = null) {
  const today = todayISO();
  const m = med ?? { name: "", times: [...DEFAULT_TIMES[1]], days: null, notify: true };
  const sel = {
    times: [...m.times].sort((a, b) => toMin(a) - toMin(b)),
    days: Array.isArray(m.days) && m.days.length && m.days.length < 7 ? new Set(m.days) : null,
    end: m.end ?? null,
  };
  const WD = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];
  const seg = (name, opts, cur) => `<div class="md-seg n${opts.length}" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const paint = (root) => {
    root.querySelector("#mdCount").innerHTML = seg("count", [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], sel.times.length);
    root.querySelector("#mdTimes").innerHTML = sel.times.map((t, i) => `<input class="inp md-time" type="time" value="${esc(t)}" aria-label="${i + 1}. saat" />`).join("");
    root.querySelector("#mdDays").innerHTML = seg("days", [["all", "Her gün"], ["some", "Seçili günler"]], sel.days ? "some" : "all")
      + (sel.days ? `<div class="sp-wd md-wd">${WD.map((w, i) => `<button type="button" data-mwd="${i}" class="${sel.days.has(i) ? "on" : ""}">${w}</button>`).join("")}</div>` : "");
    root.querySelector("#mdEnd").innerHTML = seg("end", [["none", "Sürekli"], ["date", "Şu tarihte"]], sel.end ? "date" : "none")
      + (sel.end ? `<input class="inp md-endd" type="date" name="end" min="${today}" value="${esc(sel.end)}" />` : "");
  };
  openModal({
    title: med ? "İlacı düzenle" : "İlaç ekle",
    full: true,
    html: `<form class="form md-form" autocomplete="off">
      <label>Adı<input class="inp" name="name" maxlength="60" placeholder="ör. Demir hapı 1 tablet" value="${esc(m.name)}" /></label>
      <div class="md-f"><span class="md-lbl">Günde kaç kez</span><div id="mdCount"></div></div>
      <div class="md-f"><span class="md-lbl">Saatler</span><div class="md-times" id="mdTimes"></div></div>
      <div class="md-f"><span class="md-lbl">Günler</span><div id="mdDays"></div></div>
      <div class="md-f"><span class="md-lbl">Bitiş</span><div id="mdEnd"></div><p class="small muted" style="margin:6px 0 0">Antibiyotik gibi kısa süreli ilaçlarda son günü seç.</p></div>
      <label class="chk-row sw-row"><input class="sw" type="checkbox" name="notify" ${m.notify !== false ? "checked" : ""} /> Saatinde bildirimle "içtin mi?" diye sor</label>
      <button class="btn primary" type="submit">Kaydet</button>
      ${med ? `<button class="btn danger" type="button" data-del="1">İlacı sil</button>` : ""}
      <p class="small muted" style="margin:0">Aynı saatteki ilaçlar tek bildirimde sorulur. İlaç adları yalnızca bu telefonda kalır.</p>
    </form>`,
    onMount: (root) => {
      paint(root);
      const f = root.querySelector("form");
      if (!med) setTimeout(() => f.name.focus(), 50);
      root.addEventListener("input", (ev) => {
        if (ev.target.matches(".md-time")) sel.times = [...f.querySelectorAll(".md-time")].map((i) => i.value);
        if (ev.target.matches(".md-endd")) sel.end = ev.target.value || sel.end;
      });
      root.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button");
        if (!b) return;
        const sg = b.closest("[data-seg]")?.dataset.seg;
        if (sg === "count") {
          const n = Number(b.dataset.v);
          sel.times = [...f.querySelectorAll(".md-time")].map((i) => i.value);
          sel.times = n <= sel.times.length ? sel.times.slice(0, n) : [...sel.times, ...DEFAULT_TIMES[n].slice(sel.times.length)];
        } else if (sg === "days") {
          sel.days = b.dataset.v === "some" ? (sel.days ?? new Set([0, 1, 2, 3, 4, 5, 6])) : null;
        } else if (sg === "end") {
          sel.end = b.dataset.v === "date" ? (sel.end ?? today) : null;
        } else if (b.dataset.mwd != null) {
          const i = Number(b.dataset.mwd);
          if (sel.days.has(i)) {
            if (sel.days.size === 1) return toast("En az bir gün kalmalı");
            sel.days.delete(i);
          } else sel.days.add(i);
        } else if (b.dataset.del) {
          if (!confirm(`${med.name} silinsin mi? Geçmiş işaretler kalır.`)) return;
          await db.deleteMed(med.id);
          closeModal();
          toast("İlaç silindi");
          return afterSave(med ? [med] : []);
        } else return;
        paint(root);
      });
      f.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const name = f.name.value.trim();
        const times = [...f.querySelectorAll(".md-time")].map((i) => i.value);
        if (!name) return toast("İlacın adını yaz");
        if (times.some((t) => !validTime(t))) return toast("Saatlerin hepsini seç");
        if (new Set(times).size !== times.length) return toast("Aynı saat iki kez seçilmiş");
        const end = sel.end ? f.querySelector(".md-endd")?.value || sel.end : null;
        const start = med?.start && med.start <= today ? med.start : today;
        if (end && end < start) return toast("Bitiş tarihi bugünden önce olamaz");
        const before = await db.allMeds();
        const rec = {
          ...(med ?? {}), name, times: times.sort((a, b) => toMin(a) - toMin(b)),
          days: sel.days ? [...sel.days].sort((a, b) => a - b) : null, start, notify: f.notify.checked,
        };
        if (end) rec.end = end;
        else delete rec.end;
        await db.saveMed(rec);
        closeModal();
        toast(med ? "İlaç güncellendi" : `${name} eklendi`);
        return afterSave(before);
      });
    },
  });
}

/** Kaydet/sil sonrası: ekranı yenile; bildirim saatleri değiştiyse GitHub'daki değişkeni güncellemeyi hatırlat */
async function afterSave(before) {
  const today = todayISO();
  const a = notifyTimes(before, today).join(","), b = notifyTimes(await db.allMeds(), today).join(",");
  await render();
  if (a !== b && (await push.currentSubscription().catch(() => null))) {
    setTimeout(() => toast("Bildirim saatleri değişti: Ayarlar → İlaçlarım'daki metni GitHub'a kopyala", 6000), 2600);
  }
}

// ---------- Ayarlar → İlaçlarım ----------

export async function renderMedSettings(box) {
  const today = todayISO();
  const meds = await db.allMeds();
  const times = notifyTimes(meds, today).join(",");
  box.innerHTML = `${meds.length ? `<ul class="mlist">${meds.map((m) => `<li><button class="pick" data-med-edit="${m.id}">
      <span class="name">${esc(m.name)}<span class="sub">${esc(medSummary(m))}${m.end ? ` · ${m.end < today ? "bitti" : `${esc(fmtShort(m.end))} son gün`}` : ""}${m.notify === false ? " · bildirimsiz" : ""}</span></span>
      <span class="sp-chev" aria-hidden="true">›</span></button></li>`).join("")}</ul>`
    : `<p class="small muted" style="margin:0">İlacını unutmamak için ekle: günde kaç kez, hangi saatlerde. Yemek ekranında işaretlersin, saatinde bildirim gelir.</p>`}
    <button class="btn" type="button" data-med-new="1">＋ İlaç ekle</button>
    ${times ? `<div class="md-gh"><b>Bildirim saatleri</b>
      <div class="md-ghr"><input class="inp" id="medTimesText" readonly value="${esc(times)}" /><button class="btn" type="button" data-med-copy="1">Kopyala</button></div>
      <p class="small muted" style="margin:0">Bildirimin gelmesi için bu metni GitHub'da <b>ILAC_SAATLERI</b> adlı sırra yapıştır (Settings → Secrets and variables → Actions → New repository secret). Saat değişince yeniden yapıştır. GitHub'a yalnızca saatler gider, ilaç adları bu telefonda kalır; bildirim birkaç dakika gecikebilir.</p></div>` : ""}`;
}

export function bindMedSettings(box) {
  box.addEventListener("click", async (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    if (t.dataset.medNew) return openMedEditor();
    if (t.dataset.medEdit) {
      const m = (await db.allMeds()).find((x) => x.id === t.dataset.medEdit);
      if (m) openMedEditor(m);
      return;
    }
    if (t.dataset.medCopy) {
      const i = $("#medTimesText");
      try {
        await navigator.clipboard.writeText(i.value);
        toast("Kopyalandı");
      } catch {
        i.select();
        toast("Seçildi: kopyala");
      }
    }
  });
}
