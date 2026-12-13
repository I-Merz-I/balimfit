// Ona özel küçük şeyler için saf hesaplar (DOM yok, test edilebilir).
// Kişisel içerik (notlar, tarihler, hitaplar) kodda değil, telefonda "ozel" ayarında durur.

export const DEFAULT_HITAP = ["balım", "tatlım", "canım", "hayatım", "güzelim", "bitanem", "hayatımın anlamı", "aşkım", "meleğim", "prensesim"];
export const DEFAULT_LOVE = "Seni seviyorum 💛";

/** Not havuzları: anahtar → başlık ve ne zaman çıktığı */
export const NOTE_KINDS = [
  { id: "gunluk", label: "Günün notu", help: "Her gün Yemek ekranında bir tanesi çıkar, sırayla döner." },
  { id: "regl", label: "Regl günlerinde", help: "Regl sürerken günün notu yerine bunlardan biri çıkar." },
  { id: "hedef", label: "Hedefini tuttuğunda", help: "Günlük hedefini tuttuğu akşam (ya da ertesi sabah) kutlamada çıkar." },
  { id: "kilo", label: "Kilo verdiğinde", help: "Her 1 kg'da bir kutlamada çıkar." },
  { id: "zor", label: "Zor günlerde", help: "Hedefi epey aştığı günün ertesi sabahı, günün notu yerine çıkar." },
];

export const REPEATS = [
  { id: "yil", label: "Her yıl" },
  { id: "ay", label: "Her ay" },
  { id: "bir", label: "Bir kez" },
];

/** Başlangıç özel günleri; tarihleri telefonda gizli bölümden girilir */
export const DEFAULT_DAYS = [
  { id: "dogum", kind: "dogum", name: "Doğum günü", date: "", repeat: "yil", free: true, msg: "" },
  { id: "sevgili", kind: "sevgili", name: "Sevgili olduğumuz gün", date: "", repeat: "ay", free: true, msg: "" },
  { id: "tanisma", kind: "tanisma", name: "Tanıştığımız gün", date: "", repeat: "yil", free: false, msg: "" },
  { id: "sevgililer", kind: "sabit", name: "Sevgililer Günü", date: "2000-02-14", repeat: "yil", free: true, msg: "" },
];

export function defaultOzel() {
  return {
    hitap: [...DEFAULT_HITAP],
    love: DEFAULT_LOVE,
    notes: Object.fromEntries(NOTE_KINDS.map((k) => [k.id, []])),
    days: DEFAULT_DAYS.map((d) => ({ ...d })),
  };
}

/** Kayıtlı ayarı eksiksiz hâle getirir (eski/yarım kayıtlar için) */
export function normalizeOzel(o) {
  const d = defaultOzel();
  if (!o || typeof o !== "object") return d;
  const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
  return {
    hitap: Array.isArray(o.hitap) ? list(o.hitap) : d.hitap,
    love: typeof o.love === "string" && o.love.trim() ? o.love.trim() : d.love,
    notes: Object.fromEntries(NOTE_KINDS.map((k) => [k.id, list(o.notes?.[k.id])])),
    days: Array.isArray(o.days) ? o.days.filter((x) => x && x.id).map((x) => ({ ...x })) : d.days,
  };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Özel gün bugüne denk geliyor mu?
 * → null ya da { years, months, yearly } (kaçıncı yıl/ay; "Bir kez" için 0)
 * 31'inde başlayan aylık gün kısa aylarda ayın son günü kutlanır; 29 Şubat da 28 Şubat'ta.
 */
export function dayMatch(day, iso) {
  if (!day?.date || !ISO.test(day.date) || !ISO.test(iso)) return null;
  if (day.repeat === "bir") return iso === day.date ? { years: 0, months: 0, yearly: true } : null;
  const [y, m, d] = day.date.split("-").map(Number);
  const [Y, M, D] = iso.split("-").map(Number);
  const last = new Date(Y, M, 0).getDate();
  if (D !== Math.min(d, last)) return null;
  const months = (Y - y) * 12 + (M - m);
  if (day.repeat === "ay") {
    if (months < 1) return null;
    const yearly = months % 12 === 0;
    return { months, years: yearly ? months / 12 : 0, yearly };
  }
  if (M !== m || Y - y < 1) return null; // her yıl
  return { years: Y - y, months, yearly: true };
}

/** Bugüne denk gelen günler: [{ day, m }] */
export const daysOn = (days, iso) => (days || []).map((day) => ({ day, m: dayMatch(day, iso) })).filter((x) => x.m);

/** O gün "bugün sayılmaz" mı? (aylık günlerde yalnız yıl dönümünde) */
export const isFreeDay = (days, iso) => daysOn(days, iso).some(({ day, m }) => day.free && m.yearly);

/** Kutlama başlığı ve sayaç satırı */
export function dayTitle(day, m) {
  switch (day.kind) {
    case "dogum":
      return { emoji: "🎂", title: "İyi ki doğdun!", sub: m.years ? `${m.years} yaşına girdin` : "" };
    case "sevgili":
      return m.yearly && m.years
        ? { emoji: "💛", title: "Mutlu yıl dönümü!", sub: `${m.years}. yılımız` }
        : { emoji: "💛", title: "Mutlu ay dönümü!", sub: m.months ? `${m.months}. ayımız` : "" };
    case "tanisma":
      return { emoji: "✨", title: "Bugün tanıştığımız gün", sub: m.years ? `tanışalı ${m.years} yıl oldu` : "" };
    case "sabit":
      return { emoji: "💝", title: `${day.name} kutlu olsun!`, sub: "" };
    default:
      return { emoji: "🌸", title: day.name || "Bugün özel bir gün", sub: day.repeat === "yil" && m.years ? `${m.years}. yıl` : day.repeat === "ay" && m.months ? `${m.months}. ay` : "" };
  }
}

/** Saate göre selam */
export function greetWord(hour) {
  if (hour >= 5 && hour < 11) return { word: "Günaydın", emoji: "☀️" };
  if (hour >= 11 && hour < 14) return { word: "Afiyet olsun", emoji: "🍯" };
  if (hour >= 14 && hour < 18) return { word: "Kolay gelsin", emoji: "🌼" };
  if (hour >= 18 && hour < 22) return { word: "İyi akşamlar", emoji: "🌆" };
  return { word: "İyi geceler", emoji: "🌙" };
}

/** Günün sayısı (1970'ten beri), notları sırayla döndürmek için */
export const dayIndex = (iso) => Math.round(Date.UTC(...iso.split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0))) / 86400000);

/** Havuzdan o güne düşen not (her gün bir sonraki; havuz boşsa null) */
export const noteFor = (pool, iso, salt = 0) => (pool?.length ? pool[(((dayIndex(iso) + salt) % pool.length) + pool.length) % pool.length] : null);

/** Hedef tutuldu mu: en az 2 öğün kaydı, hedefin %75'i ile %103'ü arası */
export const goalMet = (stat, goal) => !!stat && goal > 0 && stat.meals >= 2 && stat.kcal >= goal * 0.75 && stat.kcal <= goal * 1.03;

/** Zor gün: hedefin %115'inden fazla */
export const hardDay = (stat, goal) => !!stat && goal > 0 && stat.meals >= 1 && stat.kcal > goal * 1.15;

/** Verilen kilo (tam kg): başlangıçtan en son tartıya */
export function kgLost(weights, startWeight) {
  const list = (weights || []).filter((w) => w && w.kg > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!list.length) return 0;
  const start = Number(startWeight) > 0 ? Number(startWeight) : list[0].kg;
  if (!(Number(startWeight) > 0) && list.length < 2) return 0;
  return Math.max(0, Math.floor(start - list[list.length - 1].kg + 1e-9));
}
