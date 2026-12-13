// İlaç bildirimi: şu an gönderilmesi gereken saatleri bulur (GitHub Actions, .github/workflows/med-push.yml).
// Bağımlılığı yok; gönderilecek saat yoksa iş npm kurmadan biter.
//   ILAC_SAATLERI: "09:00,21:00" (GitHub sırrı; uygulamada Ayarlar → İlaçlarım'daki metin). İlaç adları burada yok.
//   MED_STATE: son gönderim zamanının tutulduğu dosya (actions/cache ile saklanır)
// Çıktı: gönderilecek saatler MED_STATE ile aynı klasördeki "due" dosyasına; GITHUB_OUTPUT'a yalnızca send=1/0.
// Saatler loga ve adım çıktısına yazılmaz: repo açık olduğu için Actions logları da herkese açık.
import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export const WINDOW_MIN = 60; // GitHub gecikse de bu kadar geç kalmış saat yine gönderilir
const TR_OFFSET_MIN = 180; // Türkiye UTC+3 (yaz saati yok)

const pad = (n) => String(n).padStart(2, "0");

/**
 * (son gönderim, şimdi] aralığına ve son WINDOW_MIN dakikaya düşen saatler.
 * times: ["09:00", ...], lastSent / now: ms
 */
export function dueTimes(times, lastSent, now) {
  const from = Math.max(lastSent || 0, now - WINDOW_MIN * 60000);
  const out = new Set();
  const local = new Date(now + TR_OFFSET_MIN * 60000); // UTC alanları Türkiye saatini gösterir
  for (const back of [0, 1]) {
    const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - back);
    for (const t of times) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
      if (!m) continue;
      const at = day + (Number(m[1]) * 60 + Number(m[2]) - TR_OFFSET_MIN) * 60000;
      if (at > from && at <= now) out.add(`${pad(Number(m[1]))}:${m[2]}`);
    }
  }
  return [...out].sort();
}

async function main() {
  const times = String(process.env.ILAC_SAATLERI ?? "").split(/[,\s]+/).filter(Boolean);
  const file = process.env.MED_STATE || ".med-push/last-sent";
  const now = Date.now();
  let last = 0;
  try {
    last = Number(await readFile(file, "utf8")) || 0;
  } catch {}
  const due = times.length ? dueTimes(times, last, now) : [];
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${dirname(file)}/due`, due.join(","));
  if (due.length) await writeFile(file, String(now));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `send=${due.length ? 1 : 0}\n`);
  console.log(!times.length ? "ILAC_SAATLERI sırrı boş." : due.length ? "Gönderilecek ilaç bildirimi var." : "Şu an gönderilecek bildirim yok.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
