// Spor hareketleri veritabanı: free-exercise-db (Unlicense / kamu malı, github.com/yuhonas/free-exercise-db)
// Çıktı: data/exercises.json  (uygulamanın Spor sekmesi; görseller GitHub'dan, ilk kullanımda önbelleğe alınır)
//
// Çalıştırma:  node scripts/build-exercises.mjs
// Esneme, olimpik ve strongman hareketleri alınmaz. En sık kullanılan salon hareketlerine Türkçe ad + arama
// için takma adlar eklenir (TR); bunlar listede önce gelir.

import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";
export const IMG_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

const MUSCLE = {
  abdominals: "karın", hamstrings: "arka bacak", adductors: "iç bacak", quadriceps: "ön bacak", biceps: "ön kol (biceps)",
  shoulders: "omuz", chest: "göğüs", "middle back": "orta sırt", calves: "baldır", glutes: "kalça", "lower back": "bel",
  lats: "kanat (sırt)", triceps: "arka kol (triceps)", traps: "trapez", forearms: "önkol", neck: "boyun", abductors: "dış bacak",
};
const EQUIP = {
  "body only": "vücut ağırlığı", machine: "makine", other: "diğer", kettlebells: "kettlebell", dumbbell: "dambıl",
  cable: "kablo", barbell: "bar (halter)", bands: "lastik bant", "medicine ball": "sağlık topu",
  "exercise ball": "pilates topu", "e-z curl bar": "EZ bar",
};

// id -> [Türkçe ad, takma adlar (arama)]
const TR = {
  // bacak / kalça
  Barbell_Squat: ["Barlı Squat", "squat çömelme bacak"],
  Bodyweight_Squat: ["Squat (vücut ağırlığı)", "çömelme air squat"],
  Goblet_Squat: ["Goblet Squat", "kettlebell squat dambıl squat"],
  Dumbbell_Squat: ["Dambıl Squat", "squat"],
  Smith_Machine_Squat: ["Smith Makinesinde Squat", "smith squat"],
  Hack_Squat: ["Hack Squat", "makine squat"],
  Leg_Press: ["Leg Press", "bacak itme makinesi bacak pres"],
  Leg_Extensions: ["Leg Extension", "bacak açma ön bacak makinesi"],
  Lying_Leg_Curls: ["Yüzüstü Leg Curl", "arka bacak makinesi bacak bükme"],
  Seated_Leg_Curl: ["Oturarak Leg Curl", "arka bacak makinesi"],
  Romanian_Deadlift: ["Romanian Deadlift", "rdl ölü kaldırma arka bacak"],
  "Stiff-Legged_Dumbbell_Deadlift": ["Dambıl Stiff Deadlift", "rdl dambıl romanian"],
  "Stiff-Legged_Barbell_Deadlift": ["Stiff Leg Deadlift", "düz bacak ölü kaldırma"],
  Barbell_Deadlift: ["Deadlift", "ölü kaldırma"],
  Sumo_Deadlift: ["Sumo Deadlift", "ölü kaldırma"],
  Barbell_Hip_Thrust: ["Hip Thrust", "kalça itme glute"],
  Barbell_Glute_Bridge: ["Barlı Glute Bridge", "kalça köprü"],
  Butt_Lift_Bridge: ["Glute Bridge", "kalça köprüsü köprü"],
  Single_Leg_Glute_Bridge: ["Tek Bacak Glute Bridge", "kalça köprüsü"],
  Glute_Kickback: ["Glute Kickback", "kalça geri tekme donkey kick"],
  "One-Legged_Cable_Kickback": ["Kablo Kickback", "kalça kablo geri tekme"],
  Pull_Through: ["Kablo Pull Through", "kalça kablo"],
  Thigh_Abductor: ["Abductor Makinesi", "dış bacak kalça açma"],
  Thigh_Adductor: ["Adductor Makinesi", "iç bacak kapama"],
  Cable_Hip_Adduction: ["Kablo İç Bacak", "adduction"],
  Dumbbell_Lunges: ["Dambıl Lunge", "hamle"],
  Barbell_Lunge: ["Barlı Lunge", "hamle"],
  Bodyweight_Walking_Lunge: ["Yürüyerek Lunge", "walking lunge hamle"],
  Dumbbell_Rear_Lunge: ["Geri Lunge", "reverse lunge hamle"],
  Split_Squat_with_Dumbbells: ["Bulgarian / Split Squat", "bulgarian split squat"],
  "Step-up_with_Knee_Raise": ["Step-up", "basamak çıkma"],
  Good_Morning: ["Good Morning", "bel arka bacak"],
  Standing_Calf_Raises: ["Ayakta Calf Raise", "baldır kaldırma"],
  Seated_Calf_Raise: ["Oturarak Calf Raise", "baldır"],
  Calf_Press_On_The_Leg_Press_Machine: ["Leg Press'te Baldır", "calf baldır"],
  Smith_Machine_Calf_Raise: ["Smith'te Baldır", "calf baldır"],
  // göğüs
  "Barbell_Bench_Press_-_Medium_Grip": ["Bench Press", "göğüs pres düz bench"],
  Dumbbell_Bench_Press: ["Dambıl Bench Press", "göğüs pres"],
  Incline_Dumbbell_Press: ["Eğimli Dambıl Pres", "incline göğüs"],
  Smith_Machine_Incline_Bench_Press: ["Smith Eğimli Bench", "incline göğüs"],
  Smith_Machine_Bench_Press: ["Smith Bench Press", "göğüs"],
  Machine_Bench_Press: ["Göğüs Pres Makinesi", "chest press"],
  Incline_Cable_Chest_Press: ["Kablo Eğimli Göğüs Pres", "chest press"],
  Decline_Dumbbell_Bench_Press: ["Decline Dambıl Pres", "göğüs alt"],
  Dumbbell_Flyes: ["Dambıl Fly", "göğüs açma"],
  Incline_Dumbbell_Flyes: ["Eğimli Dambıl Fly", "incline fly göğüs"],
  Cable_Crossover: ["Kablo Crossover", "göğüs kablo fly"],
  Incline_Cable_Flye: ["Eğimli Kablo Fly", "göğüs"],
  Butterfly: ["Pec Deck (Butterfly)", "kelebek göğüs makinesi"],
  Pushups: ["Şınav", "push up"],
  "Incline_Push-Up": ["Eğimli Şınav", "push up kolay şınav"],
  "Push-Up_Wide": ["Geniş Şınav", "push up"],
  "Push-Ups_-_Close_Triceps_Position": ["Dar Şınav", "triceps push up"],
  "Dips_-_Chest_Version": ["Dips (göğüs)", "paralel bar"],
  "Bent-Arm_Dumbbell_Pullover": ["Dambıl Pullover", "göğüs sırt"],
  // sırt
  "Wide-Grip_Lat_Pulldown": ["Lat Pulldown", "sırt çekiş önden çekiş"],
  "Close-Grip_Front_Lat_Pulldown": ["Dar Tutuş Lat Pulldown", "sırt çekiş"],
  "V-Bar_Pulldown": ["V-Bar Pulldown", "sırt çekiş dar"],
  One_Arm_Lat_Pulldown: ["Tek Kol Lat Pulldown", "sırt"],
  "Straight-Arm_Pulldown": ["Straight-Arm Pulldown", "düz kol kablo sırt"],
  "Rope_Straight-Arm_Pulldown": ["Halatla Straight-Arm Pulldown", "sırt"],
  Seated_Cable_Rows: ["Oturarak Kablo Row", "sırt çekiş kürek seated row"],
  "One-Arm_Dumbbell_Row": ["Tek Kol Dambıl Row", "sırt kürek"],
  Bent_Over_Barbell_Row: ["Barlı Row", "eğilerek kürek sırt"],
  "Bent_Over_Two-Dumbbell_Row": ["Dambıl Row", "eğilerek kürek sırt"],
  "T-Bar_Row_with_Handle": ["T-Bar Row", "sırt"],
  Smith_Machine_Bent_Over_Row: ["Smith Row", "sırt"],
  Kneeling_High_Pulley_Row: ["Diz Çökerek Kablo Row", "sırt"],
  Pullups: ["Barfiks", "pull up"],
  "Chin-Up": ["Ters Tutuş Barfiks", "chin up"],
  Hyperextensions_Back_Extensions: ["Hiperekstansiyon", "bel sırt ekstansiyon"],
  Barbell_Shrug: ["Barlı Shrug", "trapez omuz silkme"],
  Dumbbell_Shrug: ["Dambıl Shrug", "trapez omuz silkme"],
  // omuz
  Dumbbell_Shoulder_Press: ["Dambıl Omuz Pres", "shoulder press"],
  Seated_Dumbbell_Press: ["Oturarak Dambıl Omuz Pres", "shoulder press"],
  Machine_Shoulder_Military_Press: ["Omuz Pres Makinesi", "shoulder press"],
  Smith_Machine_Overhead_Shoulder_Press: ["Smith Omuz Pres", "shoulder press"],
  Standing_Military_Press: ["Military Press", "ayakta omuz pres"],
  Arnold_Dumbbell_Press: ["Arnold Press", "omuz"],
  Side_Lateral_Raise: ["Yana Açış (Lateral Raise)", "omuz yan"],
  Cable_Seated_Lateral_Raise: ["Kablo Yana Açış", "omuz lateral"],
  Front_Dumbbell_Raise: ["Öne Kaldırış", "front raise omuz ön"],
  Front_Plate_Raise: ["Plaka ile Öne Kaldırış", "front raise"],
  Reverse_Flyes: ["Reverse Fly", "arka omuz"],
  "Seated_Bent-Over_Rear_Delt_Raise": ["Oturarak Arka Omuz", "rear delt"],
  Face_Pull: ["Face Pull", "arka omuz kablo"],
  Upright_Barbell_Row: ["Upright Row", "dik çekiş omuz"],
  Upright_Cable_Row: ["Kablo Upright Row", "dik çekiş"],
  // kol
  Barbell_Curl: ["Barlı Biceps Curl", "pazu"],
  Dumbbell_Bicep_Curl: ["Dambıl Biceps Curl", "pazu"],
  Hammer_Curls: ["Hammer Curl", "pazu çekiç"],
  Alternate_Hammer_Curl: ["Sıralı Hammer Curl", "pazu"],
  Incline_Dumbbell_Curl: ["Eğimli Dambıl Curl", "pazu"],
  Concentration_Curls: ["Konsantrasyon Curl", "pazu"],
  Preacher_Curl: ["Preacher Curl", "scott pazu"],
  Machine_Preacher_Curls: ["Makinede Preacher Curl", "pazu"],
  Machine_Bicep_Curl: ["Biceps Makinesi", "pazu"],
  Standing_Biceps_Cable_Curl: ["Kablo Biceps Curl", "pazu"],
  "Cable_Hammer_Curls_-_Rope_Attachment": ["Halatla Hammer Curl", "pazu kablo"],
  Triceps_Pushdown: ["Triceps Pushdown", "arka kol kablo itme"],
  "Triceps_Pushdown_-_Rope_Attachment": ["Halatla Triceps Pushdown", "arka kol"],
  "Triceps_Pushdown_-_V-Bar_Attachment": ["V-Bar Triceps Pushdown", "arka kol"],
  Triceps_Overhead_Extension_with_Rope: ["Halatla Baş Üstü Triceps", "arka kol"],
  "Dumbbell_One-Arm_Triceps_Extension": ["Tek Kol Baş Üstü Triceps", "arka kol"],
  "Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension": ["Oturarak Baş Üstü Triceps", "arka kol dambıl"],
  "EZ-Bar_Skullcrusher": ["Skull Crusher", "arka kol ez bar"],
  Lying_Triceps_Press: ["Yatarak Triceps Pres", "arka kol"],
  Tricep_Dumbbell_Kickback: ["Triceps Kickback", "arka kol"],
  Machine_Triceps_Extension: ["Triceps Makinesi", "arka kol"],
  Bench_Dips: ["Bench Dips", "arka kol sandalye"],
  "Dips_-_Triceps_Version": ["Dips (triceps)", "paralel bar arka kol"],
  // karın
  Plank: ["Plank", "karın"],
  Side_Bridge: ["Yan Plank", "side plank karın"],
  Crunches: ["Mekik (Crunch)", "karın"],
  "Sit-Up": ["Tam Mekik (Sit-up)", "karın"],
  Cable_Crunch: ["Kablo Crunch", "karın"],
  Decline_Crunch: ["Decline Crunch", "karın"],
  Flat_Bench_Lying_Leg_Raise: ["Bacak Kaldırma (bench)", "leg raise karın alt"],
  Knee_Hip_Raise_On_Parallel_Bars: ["Paralelde Diz Çekme", "leg raise karın alt"],
  "Bent-Knee_Hip_Raise": ["Diz Bükük Kalça Kaldırma", "karın alt reverse crunch"],
  Russian_Twist: ["Russian Twist", "karın yan"],
  Dead_Bug: ["Dead Bug", "karın"],
  Flutter_Kicks: ["Flutter Kicks", "makas karın"],
  Elbow_to_Knee: ["Dirsek Dize", "karın bisiklet crunch"],
  Mountain_Climbers: ["Mountain Climber", "dağcı karın kardiyo"],
  // kardiyo / tüm vücut
  Burpees: ["Burpee", "kardiyo"],
  Jumping_Jacks: ["Jumping Jack", "kardiyo zıplama"],
  Rope_Jumping: ["İp Atlama", "kardiyo"],
  "One-Arm_Kettlebell_Swings": ["Kettlebell Swing", "kalça kardiyo"],
  Walking_Treadmill: ["Koşu Bandında Yürüyüş", "treadmill kardiyo yürüme"],
  Jogging_Treadmill: ["Koşu Bandında Hafif Koşu", "treadmill kardiyo"],
  Running_Treadmill: ["Koşu Bandında Koşu", "treadmill kardiyo"],
  Bicycling_Stationary: ["Kondisyon Bisikleti", "bisiklet kardiyo"],
  Elliptical_Trainer: ["Eliptik Bisiklet", "kardiyo"],
  Stairmaster: ["Merdiven Makinesi", "stepper stairmaster kardiyo"],
  Rowing_Stationary: ["Kürek Makinesi", "rowing kardiyo"],
};

const KEEP_CATS = new Set(["strength", "cardio", "plyometrics", "powerlifting"]);

const res = await fetch(SRC, { headers: { "User-Agent": "KaloriTakibi/1.0 (kisisel kullanim)" } });
if (!res.ok) throw new Error(`İndirilemedi: HTTP ${res.status}`);
const all = await res.json();

const missing = Object.keys(TR).filter((id) => !all.some((x) => x.id === id));
if (missing.length) console.warn("Veritabanında olmayan Türkçe eşleşmeler (atlandı):", missing.join(", "));

const list = all
  .filter((x) => KEEP_CATS.has(x.category) && x.equipment !== "foam roll" && (TR[x.id] || x.level !== "expert"))
  .map((x) => ({
    i: x.id,
    n: x.name,
    ...(TR[x.id] ? { tr: TR[x.id][0], a: TR[x.id][1] } : {}),
    m: (x.primaryMuscles ?? []).map((m) => MUSCLE[m] ?? m),
    e: EQUIP[x.equipment] ?? (x.equipment || ""),
    c: x.category,
    img: (x.images ?? []).slice(0, 2),
  }))
  .sort((a, b) => (b.tr ? 1 : 0) - (a.tr ? 1 : 0) || (a.tr ?? a.n).localeCompare(b.tr ?? b.n, "tr"));

const out = {
  source: "free-exercise-db (Unlicense) — github.com/yuhonas/free-exercise-db",
  imgBase: IMG_BASE,
  updated: new Date().toISOString(),
  exercises: list,
};
await writeFile(resolve(ROOT, "data", "exercises.json"), JSON.stringify(out) + "\n", "utf8");
console.log(`Hareket: ${list.length} (Türkçe adlı ${list.filter((x) => x.tr).length})`);
