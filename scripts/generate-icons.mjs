import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const markSvg = await readFile(join(root, "public/brand/V5-mark-white.svg"), "utf8");
const icons = join(root, "public/icons");

await mkdir(icons, { recursive: true });

async function renderIcon(page, size, markScale, outPath) {
  const markSize = Math.round(size * markScale);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<!doctype html>
<html>
  <body style="margin:0;width:${size}px;height:${size}px;background:#051A30;display:grid;place-items:center;">
    <div style="width:${markSize}px;height:${markSize}px;">${markSvg.replace("<svg ", `<svg width="${markSize}" height="${markSize}" `)}</div>
  </body>
</html>`);
  await page.waitForTimeout(80);
  await page.screenshot({ path: outPath, type: "png" });
}

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ deviceScaleFactor: 1 });

await renderIcon(page, 192, 0.86, join(icons, "icon-192.png"));
await renderIcon(page, 512, 0.86, join(icons, "icon-512.png"));
await renderIcon(page, 512, 0.68, join(icons, "icon-512-maskable.png"));
await renderIcon(page, 180, 0.86, join(root, "public/apple-touch-icon.png"));

await browser.close();
console.log("icons written from V5-mark-white.svg");
