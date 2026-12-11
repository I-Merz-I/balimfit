// Uygulama ikonlarını (PNG) harici kütüphane olmadan üretir.
// Tasarım: turuncu zemin üzerinde %75'i dolu beyaz kalori halkası.
// Çalıştırma: node scripts/make-icons.mjs

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "icons");
mkdirSync(OUT, { recursive: true });

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const TOP = [255, 138, 61];
const BOTTOM = [224, 77, 8];
const WHITE = [255, 255, 255];

/** scale: halkanın ikona göre boyutu (maskable için daha küçük) */
function icon(size, scale = 1) {
  const SS = 4; // kenar yumuşatma için alt örnekleme
  const cx = size / 2, cy = size / 2;
  const R = size * 0.3 * scale;          // halka yarıçapı
  const W = size * 0.095 * scale;        // halka kalınlığı
  const dotR = size * 0.075 * scale;     // ortadaki nokta
  const start = -Math.PI / 2;            // tepeden başla
  const sweep = Math.PI * 2 * 0.75;      // %75 dolu
  const capA = [cx + R * Math.cos(start), cy + R * Math.sin(start)];
  const capB = [cx + R * Math.cos(start + sweep), cy + R * Math.sin(start + sweep)];

  const inside = (x, y) => {
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d <= dotR) return true;
    if (Math.abs(d - R) <= W / 2) {
      let a = Math.atan2(dy, dx) - start;
      while (a < 0) a += Math.PI * 2;
      if (a <= sweep) return true;
    }
    return Math.hypot(x - capA[0], y - capA[1]) <= W / 2 || Math.hypot(x - capB[0], y - capB[1]) <= W / 2;
  };

  return png(size, (x, y) => {
    let hits = 0;
    for (let i = 0; i < SS; i++)
      for (let j = 0; j < SS; j++) if (inside(x + (i + 0.5) / SS, y + (j + 0.5) / SS)) hits++;
    const bg = mix(TOP, BOTTOM, (x + y) / (2 * size));
    return mix(bg, WHITE, hits / (SS * SS));
  });
}

const files = {
  "apple-touch-icon.png": icon(180),
  "icon-192.png": icon(192),
  "icon-512.png": icon(512),
  "icon-512-maskable.png": icon(512, 0.8),
};
for (const [name, buf] of Object.entries(files)) {
  writeFileSync(resolve(OUT, name), buf);
  console.log(`icons/${name}  ${buf.length} bayt`);
}
