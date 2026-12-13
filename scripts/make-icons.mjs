// Uygulama ikonlarını (PNG) icons/icon.svg'den (dambıl kaldıran arı) üretir.
// Gerekenler: Edge ya da Chrome ve puppeteer-core (npm i --no-save puppeteer-core).
// Çalıştırma: node scripts/make-icons.mjs ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"]

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "icons");
const BROWSER = process.argv[2] || process.env.BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const svg = readFileSync(resolve(DIR, "icon.svg"), "utf8");
// normal simge: arı hafif küçük (dambıl kenara değmesin); maskelenebilir: güvenli alan için %78
const norm = svg.replace('<g id="bee">', '<g id="bee" transform="translate(128 136) scale(.9) translate(-128 -138)">');
const mask = svg.replace('<g id="bee">', '<g id="bee" transform="translate(128 132) scale(.78) translate(-128 -132)">');

const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true });
const page = await browser.newPage();
for (const [name, size, src] of [["apple-touch-icon.png", 180, norm], ["icon-192.png", 192, norm], ["icon-512.png", 512, norm], ["icon-512-maskable.png", 512, mask]]) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0">${src.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: resolve(DIR, name), clip: { x: 0, y: 0, width: size, height: size } });
  console.log("✓", name);
}
await browser.close();
