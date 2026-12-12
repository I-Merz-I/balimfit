// Kilo: Bugün ekranındaki kart, tartı girişi, trend grafiği, regl işaretleme, beklenen vs gerçek.
import * as db from "./db.js";
import { $, esc, state, todayISO, addDays, fmtShort, fmtKg, parseNum, toast, render, openModal, closeModal } from "./core.js";
import { weightTrend, expectedVsActual, periodDaySet, PERIOD_DEFAULT_DAYS, daysBetween } from "./goal.js";

/** Şu an süren regl (bitişi girilmemiş ve varsayılan süresi dolmamış) */
function activePeriod(periods, today) {
  return [...periods].reverse().find((p) => p.start <= today && !p.end && daysBetween(p.start, today) < PERIOD_DEFAULT_DAYS + 5);
}

async function loadAll() {
  const [weights, periods] = await Promise.all([db.allWeights(), db.allPeriods()]);
  return { weights, periods };
}

function sparkPath(points, w, h, pad = 3) {
  const ys = points.map((p) => p.y);
  const min = Math.min(...ys), max = Math.max(...ys);
  const span = max - min || 1;
  const n = points.length - 1 || 1;
  return points
    .map((p, i) => `${i ? "L" : "M"}${((i / n) * (w - 2 * pad) + pad).toFixed(1)},${(h - pad - ((p.y - min) / span) * (h - 2 * pad)).toFixed(1)}`)
    .join("");
}

export async function renderWeightCard(el) {
  const { weights, periods } = await loadAll();
  const today = todayISO();
  const pActive = state.profile?.sex !== "erkek" ? activePeriod(periods, today) : null;
  if (!weights.length) {
    el.innerHTML = `<button class="card weight-card" data-weight="1" style="width:100%;text-align:left;border:0">
      <div class="wmain"><div class="wbig">⚖️ Tartı</div><div class="wsub">Kilonu gir; ortalaman ve ne kadar verdiğin burada görünür.</div></div></button>`;
    return;
  }
  const tr = weightTrend(weights, periods, today);
  const last = tr[tr.length - 1];
  const first = (state.profile?.dietStart && tr.find((t) => t.date === state.profile.dietStart)) || tr[0];
  const change = last.trend - first.trend;
  const recent = tr.slice(-30).map((t) => ({ y: t.trend }));
  const lastW = weights[weights.length - 1];
  el.innerHTML = `<button class="card weight-card" data-weight="1" style="width:100%;text-align:left;border:0">
    <div class="wmain">
      <div class="wbig">${fmtKg(last.trend)} kg <span class="small muted" style="font-weight:500">ortalama</span></div>
      <div class="wsub">${change <= -0.05 ? `${fmtShort(first.date)}'den beri <b>${fmtKg(-change)} kg</b> verdin` : change >= 0.05 ? `${fmtShort(first.date)}'den beri +${fmtKg(change)} kg` : "Değişim yok"}
        · son tartı ${fmtKg(lastW.kg)} (${lastW.date === today ? "bugün" : fmtShort(lastW.date)})${pActive ? " · 🩸 regl" : ""}</div>
    </div>
    ${recent.length > 2 ? `<svg class="spark" viewBox="0 0 110 40" aria-hidden="true"><path d="${sparkPath(recent, 110, 40)}" /></svg>` : ""}
  </button>`;
}

function chartSvg(tr, pset) {
  const W = 340, H = 180, L = 30, R = 6, T = 8, B = 20;
  const vals = tr.flatMap((t) => [t.trend, t.kg].filter((v) => v != null));
  const min = Math.floor(Math.min(...vals) * 2) / 2 - 0.5;
  const max = Math.ceil(Math.max(...vals) * 2) / 2 + 0.5;
  const x = (i) => L + (i / Math.max(1, tr.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const step = max - min > 6 ? 2 : 1;
  let grid = "";
  for (let v = Math.ceil(min); v <= max; v += step) {
    grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" /><text x="2" y="${y(v) + 3}">${v}</text>`;
  }
  const bw = (W - L - R) / Math.max(1, tr.length - 1);
  const pdays = tr.map((t, i) => (pset.has(t.date) ? `<rect class="pday" x="${x(i) - bw / 2}" y="${T}" width="${bw}" height="${H - T - B}" />` : "")).join("");
  const dots = tr.map((t, i) => (t.kg != null ? `<circle class="dot" cx="${x(i)}" cy="${y(t.kg)}" r="2.6" />` : "")).join("");
  const line = tr.map((t, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(t.trend).toFixed(1)}`).join("");
  const labels = [0, Math.floor((tr.length - 1) / 2), tr.length - 1]
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((i) => `<text x="${Math.min(W - 40, Math.max(L, x(i) - 16))}" y="${H - 5}">${esc(fmtShort(tr[i].date))}</text>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kilo grafiği">${grid}${pdays}${dots}<path class="trend" d="${line}" />${labels}</svg>`;
}

async function openWeightModal() {
  const { weights, periods } = await loadAll();
  const today = todayISO();
  const date = state.date > today ? today : state.date;
  const existing = weights.find((w) => w.date === date);
  const female = state.profile?.sex !== "erkek";
  const pActive = female ? activePeriod(periods, today) : null;

  let chart = `<p class="small muted">Grafik için birkaç gün tartı gir.</p>`;
  let info = "";
  if (weights.length >= 2) {
    const tr = weightTrend(weights, periods, today).slice(-60);
    chart = chartSvg(tr, periodDaySet(periods, today)) +
      `<p class="small muted" style="margin:2px 0 0">Çizgi: ortalama (günlük su/tuz dalgalanması süzülür). Noktalar: tartılar.${female ? " Pembe: regl ve öncesi 2 gün (az etkiler)." : ""}</p>`;
    if (state.profile) {
      const stats = await db.dailyStats();
      const to = addDays(today, -1);
      let from = addDays(to, -27);
      if (weights[0].date > from) from = weights[0].date;
      const r = daysBetween(from, to) >= 6 ? expectedVsActual({ profile: state.profile, weights, periods, days: stats, from, to }) : null;
      if (r) {
        const fmt = (v) => (v <= 0 ? `−${fmtKg(-v)}` : `+${fmtKg(v)}`);
        info = `<div class="note"><span class="ico">⚖️</span><div class="note-body">Son ${r.days} gün: kayıtlarına göre <b>${fmt(r.expectedKg)} kg</b> beklenirdi · tartıya göre <b>${fmt(r.actualKg)} kg</b>.
          <br><span class="small muted">${r.loggedDays} gün kayıt sayıldı (en az 2 öğünlü günler). ${Math.abs(r.actualKg) > Math.abs(r.expectedKg) + 0.4 && r.actualKg < 0 ? "Beklenenden hızlı gidiyorsun; ilk haftaların su kaybı da etkiler." : r.actualKg > r.expectedKg + 0.4 ? "Tartı beklenenden yavaş; atlanan kayıtlar, soslar/içecekler ya da su tutulması olabilir." : "Kayıtların tartıyla uyumlu."}</span></div></div>`;
      }
    }
  }

  const list = [...weights].reverse().slice(0, 14).map((w) => `<div class="hist-row"><span>${esc(fmtShort(w.date))}</span><span>${fmtKg(w.kg)} kg <button class="linkbtn" data-wdel="${w.date}" style="color:var(--bad);margin-left:8px">sil</button></span></div>`).join("");
  const plist = [...periods].reverse().slice(0, 6).map((p) => `<div class="hist-row"><span>${esc(fmtShort(p.start))} – ${p.end ? esc(fmtShort(p.end)) : `(${PERIOD_DEFAULT_DAYS} gün varsayıldı)`}</span><button class="linkbtn" data-pdel="${p.id}" style="color:var(--bad)">sil</button></div>`).join("");

  openModal({
    title: "Tartı",
    full: true,
    html: `
      <form class="form" id="wForm">
        <div class="row">
          <label>Tarih<input class="inp" type="date" name="date" value="${date}" max="${today}" /></label>
          <label>Kilo (kg)<input class="inp" name="kg" inputmode="decimal" placeholder="ör. 70,4" value="${existing ? fmtKg(existing.kg) : ""}" /></label>
        </div>
        <button class="btn primary" type="submit">Kaydet</button>
        <p class="small muted" style="margin:0">En iyisi sabah, tuvaletten sonra, aç karnına. Her gün tartılmak şart değil; haftada 2–3 yeter.</p>
      </form>
      ${female ? `<div class="card" style="margin:12px 0;padding:12px 14px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span>🩸 Regl ${pActive ? `<b>${esc(fmtShort(pActive.start))}</b>'de başladı` : ""}</span>
          ${pActive ? `<button class="btn" data-pend="${pActive.id}">Bitti</button>` : `<button class="btn" data-pstart="1">Bugün başladı</button>`}
        </div>
        <p class="small muted" style="margin:6px 0 0">Regl öncesi ve sırasında su tutulur (~0,5 kg). Bu günler ortalamayı az etkiler; uyarlama önerisi beklemeye alınır. Bitişi girmezsen ${PERIOD_DEFAULT_DAYS} gün sayılır.</p>
        <details class="sub-details" style="margin-top:6px"><summary>Geçmiş tarih gir</summary>
          <div class="row" style="margin-top:6px"><input class="inp" type="date" id="pDate" max="${today}" /><button class="btn" data-pstart="past">Başladı</button></div>
        </details>
        ${plist ? `<div style="margin-top:6px">${plist}</div>` : ""}
      </div>` : ""}
      ${chart}
      ${info}
      ${list ? `<h3 class="section-title">Tartılar</h3><div class="card" style="padding:6px 14px">${list}</div>` : ""}`,
    onMount: (root) => {
      root.querySelector("#wForm").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const f = ev.target;
        const kg = parseNum(f.kg.value);
        if (!(kg >= 30 && kg <= 300)) return toast("Kiloyu yaz (30–300)");
        if (!f.date.value || f.date.value > today) return toast("Geçerli bir tarih seç");
        await db.saveWeight(f.date.value, kg);
        toast(`${fmtKg(kg)} kg kaydedildi`);
        closeModal();
        render();
      });
      root.addEventListener("click", async (ev) => {
        const t = ev.target;
        if (t.dataset.wdel) {
          if (!confirm(`${fmtShort(t.dataset.wdel)} tartısı silinsin mi?`)) return;
          await db.deleteWeight(t.dataset.wdel);
          return openWeightModal().then(render);
        }
        if (t.dataset.pdel) {
          await db.deletePeriod(t.dataset.pdel);
          return openWeightModal().then(render);
        }
        if (t.dataset.pstart) {
          const start = t.dataset.pstart === "past" ? root.querySelector("#pDate").value : today;
          if (!start) return toast("Tarih seç");
          if (periods.some((p) => p.start === start)) return toast("Bu tarih zaten kayıtlı");
          await db.savePeriod({ start });
          toast("Regl başlangıcı kaydedildi");
          return openWeightModal().then(render);
        }
        if (t.dataset.pend) {
          const p = periods.find((x) => x.id === t.dataset.pend);
          if (p) await db.savePeriod({ ...p, end: today });
          toast("Regl bitişi kaydedildi");
          return openWeightModal().then(render);
        }
      });
    },
  });
}

export function bindWeight() {
  $("#weightCard").addEventListener("click", (ev) => {
    if (ev.target.closest("[data-weight]")) openWeightModal();
  });
}

