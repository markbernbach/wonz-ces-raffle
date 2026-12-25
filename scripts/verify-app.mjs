import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const ORIGIN = process.env.ORIGIN || "http://127.0.0.1:4173";
const PREFIX = (process.env.PREFIX || "").replace(/\/$/, "");
const BASE = `${ORIGIN}${PREFIX}`;
const OUT = "/tmp/wonz-test";
const ARTIFACTS = "/opt/cursor/artifacts";
await mkdir(OUT, { recursive: true });
await mkdir(ARTIFACTS, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
  recordVideo: { dir: OUT, size: { width: 390, height: 844 } },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("response", (response) => {
  if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
});

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

async function enterPin() {
  await page.waitForSelector("#pin-overlay");
  const pinText = await page.locator("#pin-overlay").innerText();
  if (pinText.includes("8888")) throw new Error("Default PIN leaked on keypad");
  for (const digit of ["8", "8", "8", "8"]) {
    await page.click(`#pin-overlay [data-key="${digit}"]`);
  }
  await page.waitForSelector("#admin-overlay");
}

const MODEL_CODES = ["A5200", "A5230", "A5231", "A5220"];

async function assertNoModelCodes(label) {
  const snapshot = await page.evaluate(() => ({
    title: document.title,
    html: document.documentElement.outerHTML,
    text: document.body?.innerText ?? "",
  }));
  for (const code of MODEL_CODES) {
    if (snapshot.title.includes(code) || snapshot.html.includes(code) || snapshot.text.includes(code)) {
      throw new Error(`${label} still contains model code ${code}`);
    }
  }
}

async function assertBrandLogo(selector, label) {
  const logo = page.locator(selector);
  if ((await logo.count()) !== 1) throw new Error(`${label} brand logo missing`);
  const info = await logo.evaluate((img) => {
    const rect = img.getBoundingClientRect();
    const parent = img.closest(".shell, .launcher")?.getBoundingClientRect();
    return {
      src: img.getAttribute("src"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      width: rect.width,
      height: rect.height,
      left: rect.left,
      parentLeft: parent?.left ?? 0,
      clipped: img.scrollWidth > img.clientWidth + 1 || img.scrollHeight > img.clientHeight + 1,
    };
  });
  if (!String(info.src).endsWith("/brand/V4-icon-wordmark-white.svg") && info.src !== "./brand/V4-icon-wordmark-white.svg") {
    throw new Error(`${label} logo src ${info.src}`);
  }
  if (!info.complete || info.naturalWidth < 100 || info.naturalHeight < 40) {
    throw new Error(`${label} logo failed to load: ${JSON.stringify(info)}`);
  }
  if (info.width < 90 || info.height < 40) {
    throw new Error(`${label} logo too small: ${JSON.stringify(info)}`);
  }
  if (info.left - info.parentLeft > 28) {
    throw new Error(`${label} logo is not left-aligned: ${JSON.stringify(info)}`);
  }
  if (info.clipped) throw new Error(`${label} logo is clipped: ${JSON.stringify(info)}`);
  const headerText = await page.locator(selector === ".launcher-logo" ? "h1" : ".logo").innerText();
  if (headerText.includes("WONZ®") || headerText.includes("温致 WONZ")) {
    throw new Error(`${label} still shows the text wordmark`);
  }
}

async function assertHeaderSubtitle(expected, label) {
  const subtitle = (await page.locator(".logo span").innerText()).trim();
  if (subtitle !== expected) {
    throw new Error(`${label} header subtitle ${subtitle}`);
  }
  if (/INTERNATIONAL|国际|国内|China|Domestic/i.test(subtitle)) {
    throw new Error(`${label} header still shows a region suffix: ${subtitle}`);
  }
}

async function assertNoProductBanner(label) {
  if ((await page.locator(".banner, .banner-thumb").count()) !== 0) {
    throw new Error(`${label} still shows the product banner card`);
  }
}

await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
await page.waitForSelector(".launcher");
await assertBrandLogo(".launcher-logo", "Launcher");
await assertNoModelCodes("Launcher");
await shot("00-launcher");
await page.screenshot({ path: `${ARTIFACTS}/launcher_no_model_codes.png`, fullPage: false });
const launcherText = await page.locator(".launcher").innerText();
if (!launcherText.includes("International Edition")) throw new Error("Launcher missing International");
if (!launcherText.includes("温致 CES 抽奖")) throw new Error("Launcher missing Domestic");
if (!launcherText.includes("WONZ® ta-VNS Massage Device")) {
  throw new Error("Launcher missing International product name");
}
if (!launcherText.includes("温致安睡仪") || !launcherText.includes("温致解压仪")) {
  throw new Error("Launcher missing Domestic product names");
}

await page.goto(`${BASE}/intl/`, { waitUntil: "networkidle" });
await page.waitForSelector("#spin");
await assertBrandLogo(".logo-mark", "International");
await assertHeaderSubtitle("CES · Jan 6–9", "International");
await assertNoProductBanner("International home");
await assertNoModelCodes("International home");
await shot("01-intl-home");
await page.screenshot({ path: `${ARTIFACTS}/intl_home_no_model_codes.png`, fullPage: false });

const intlLang = await page.evaluate(() => document.documentElement.lang);
if (intlLang !== "en") throw new Error(`Expected en, got ${intlLang}`);
const intlManifest = await page.locator('link[rel="manifest"]').getAttribute("href");
if (!String(intlManifest).endsWith("manifest.webmanifest")) throw new Error(`intl manifest ${intlManifest}`);
const intlApple = await page.evaluate(() => ({
  capable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute("content"),
  status: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute("content"),
  title: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content"),
  icon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
}));
if (intlApple.capable !== "yes" || intlApple.status !== "black-translucent" || !intlApple.title || !String(intlApple.icon).endsWith("apple-touch-icon.png")) {
  throw new Error(`International Apple install tags missing: ${JSON.stringify(intlApple)}`);
}
if ((await page.locator("[data-pool]").count()) !== 0) throw new Error("International still has a pool switcher");

const theme = await page.locator('meta[name="theme-color"]').getAttribute("content");
if (theme !== "#051A30") throw new Error(`theme-color ${theme}`);

const eggCount = await page.locator(".egg").count();
if (eggCount !== 6) throw new Error(`Expected 6 golden eggs, got ${eggCount}`);
if ((await page.locator(".egg-gold").count()) !== 3 || (await page.locator(".egg-navy").count()) !== 3) {
  throw new Error("International eggs are not alternating gold and navy");
}
if ((await page.locator(".egg-stage-card .egg-sunburst").count()) !== 1) {
  throw new Error("International sunburst stage card missing");
}
const intlHome = await page.locator("body").innerText();
if (!intlHome.includes("SMASH A GOLDEN EGG") || !intlHome.includes("Pick any golden egg — every egg wins!")) {
  throw new Error("International golden egg copy missing");
}
if (intlHome.includes("SPIN") || intlHome.includes("Spin to reveal")) {
  throw new Error("International still shows spin-wheel copy");
}
const overflow = await page.evaluate(() => ({
  scroll: document.documentElement.scrollHeight,
  view: window.innerHeight,
}));
if (overflow.scroll > overflow.view + 8) {
  throw new Error(`International home overflows vertically: ${JSON.stringify(overflow)}`);
}

await page.evaluate(() => {
  window.__smashSeen = false;
  window.__warpSeen = false;
  const observer = new MutationObserver(() => {
    if (document.body.dataset.reveal === "smash") window.__smashSeen = true;
    if (["warp", "fireworks", "lightning", "cascade"].includes(document.body.dataset.reveal ?? "")) {
      window.__warpSeen = true;
    }
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["data-reveal"] });
});
await page.click("#spin");
await page.waitForFunction(() => window.__smashSeen === true, { timeout: 15000 });
await page.waitForSelector(".smash-charge-label", { timeout: 2000 });
const charging = await page.locator(".smash-charge-label").innerText();
if (charging.trim() !== "CHARGING LUCK...") throw new Error(`International charge copy ${charging}`);
await page.waitForTimeout(80);
await shot("02-intl-charge");
await page.screenshot({ path: `${ARTIFACTS}/intl_charging_luck.png`, fullPage: false });
await page.waitForSelector(".smash-callout", { timeout: 2000 });
await shot("02-intl-impact");
await page.screenshot({ path: `${ARTIFACTS}/intl_golden_egg_smash.png`, fullPage: false });
await page.waitForFunction(() => window.__warpSeen === true, { timeout: 8000 });
await page.waitForSelector(".reveal-teaser", { timeout: 2000 });
const teaser = await page.locator(".reveal-teaser").innerText();
if (teaser.trim() !== "MEGA DROP INCOMING!!") throw new Error(`International teaser ${teaser}`);
await page.waitForTimeout(180);
await page.screenshot({ path: `${ARTIFACTS}/intl_reveal_transition.png`, fullPage: false });
await page.waitForSelector("#result", { timeout: 10000 });
await page.waitForTimeout(180);
await shot("02b-intl-pop");
await page.waitForTimeout(700);
await shot("03-intl-win");
await page.screenshot({ path: `${ARTIFACTS}/intl_win_qr_modal.png`, fullPage: false });
await assertNoModelCodes("International win modal");

const winClasses = await page.evaluate(() => ({
  overlay: document.querySelector("#result")?.className ?? "",
  sheet: document.querySelector(".win-sheet")?.className ?? "",
  shockwave: document.querySelectorAll(".shockwave").length,
  shimmer: document.querySelectorAll(".shimmer").length,
  rays: document.querySelectorAll(".god-rays").length,
  hype: document.querySelector(".hype-banner")?.textContent ?? "",
  confettiParent: document.querySelector("#confetti")?.parentElement?.id ?? "",
}));
if (!winClasses.overlay.includes("win-overlay")) throw new Error("Win overlay class missing");
if (!winClasses.sheet.includes("win-sheet")) throw new Error("Win sheet class missing");
if (winClasses.shockwave < 2) throw new Error("Shockwave rings missing");
if (winClasses.shimmer < 1) throw new Error("Shimmer missing on win reveal");
if (winClasses.rays < 2) throw new Error("God rays missing");
if (!/JACKPOT LUCKY HIT|UNBELIEVABLE LUCK|INSANE LUCK|CES LEGEND/.test(winClasses.hype)) {
  throw new Error(`International hype banner missing: ${winClasses.hype}`);
}
if ((await page.locator(".lucky-stamp").count()) !== 1) throw new Error("Lucky stamp missing");
if ((await page.locator(".marquee-lights span").count()) < 12) throw new Error("Marquee lights missing");
if ((await page.locator(".prize-headline").count()) !== 1) throw new Error("Prize headline missing");
const revealStyle = await page.locator("#result").getAttribute("data-reveal-style");
if (!["warp", "fireworks", "lightning", "cascade"].includes(revealStyle ?? "")) {
  throw new Error(`Unknown reveal style ${revealStyle}`);
}
if (winClasses.confettiParent !== "result") throw new Error("Confetti is not behind the win card");
const stageHidden = await page.evaluate(() => {
  const stage = document.querySelector(".egg-stage");
  const overlay = document.querySelector("#result");
  if (!stage || !overlay) return null;
  const stageCs = getComputedStyle(stage);
  const overlayCs = getComputedStyle(overlay);
  return {
    visibility: stageCs.visibility,
    opacity: stageCs.opacity,
    pointerEvents: stageCs.pointerEvents,
    overlayZ: overlayCs.zIndex,
    overlayIsolation: overlayCs.isolation,
    overlayPointer: overlayCs.pointerEvents,
    overlayOpacity: overlayCs.opacity,
  };
});
if (
  !stageHidden ||
  stageHidden.visibility !== "hidden" ||
  stageHidden.opacity !== "0" ||
  stageHidden.pointerEvents !== "none" ||
  stageHidden.overlayZ !== "60" ||
  stageHidden.overlayIsolation !== "isolate" ||
  stageHidden.overlayPointer !== "auto" ||
  Number(stageHidden.overlayOpacity) < 0.99
) {
  throw new Error(`Win modal stacking failed: ${JSON.stringify(stageHidden)}`);
}

const resultText = await page.locator("#result").innerText();
if (resultText.includes("Optional contact") || resultText.includes("WeChat") || resultText.includes("Email")) {
  throw new Error("International win modal still shows a contact form");
}
if ((await page.locator("#contact-form").count()) !== 0) throw new Error("International contact form present");
if ((await page.locator('input[name="contact"]').count()) !== 0) throw new Error("International contact field present");

const intlCode = await page.locator("#discount-code").textContent().catch(() => null);
const qr = await page.locator("#qr").count();
console.log("intl code", intlCode, "qr", qr);
if (intlCode) {
  if (!["WONZCES40", "WONZCES50", "WONZCES70"].includes(intlCode.trim())) {
    throw new Error(`Unexpected intl code ${intlCode}`);
  }
  if (qr !== 1) throw new Error("QR canvas missing");
  if ((await page.locator("#save-qr").count()) !== 1) throw new Error("Save QR Image missing");
  if ((await page.locator("#copy-code").count()) !== 1) throw new Error("Copy Code missing");
  if (!resultText.includes("Scan now, or take a photo / save this QR code to redeem at checkout")) {
    throw new Error("International scan hint missing");
  }
  const qrPixels = await page.locator("#qr").evaluate((canvas) => {
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] < 80) dark += 1;
    }
    return dark;
  });
  if (qrPixels < 50) throw new Error("QR appears blank");
  const qrValue = await page.locator("#result a").getAttribute("href");
  if (!qrValue?.startsWith("https://shop.wonz.ai/discount/")) {
    throw new Error(`International QR link ${qrValue}`);
  }
  const layout = await page.evaluate(() => {
    const code = document.querySelector("#discount-code")?.getBoundingClientRect();
    const copy = document.querySelector("#copy-code")?.getBoundingClientRect();
    const link = document.querySelector("#result a");
    return {
      codeText: document.querySelector("#discount-code")?.textContent,
      codeWidth: code?.width ?? 0,
      codeScroll: document.querySelector("#discount-code")?.scrollWidth ?? 0,
      copyTop: copy?.top ?? 0,
      codeBottom: code?.bottom ?? 0,
      linkClipped: link ? link.scrollWidth > link.clientWidth + 1 : true,
      linkText: link?.textContent ?? "",
    };
  });
  if (layout.codeText?.trim() !== intlCode.trim()) throw new Error("Discount code text mismatch");
  if (layout.codeWidth < 140 || layout.codeScroll > layout.codeWidth + 2) {
    throw new Error(`Discount code clipped: ${JSON.stringify(layout)}`);
  }
  if (layout.linkClipped) throw new Error("International discount URL is clipped");
} else {
  if (!resultText.includes("Show this screen to WONZ staff to claim your device")) {
    throw new Error("Grand prize claim screen missing");
  }
  if ((await page.locator("#claim-btn").count()) !== 1) throw new Error("Mark Claimed missing");
}

await page.locator("#close-result").click();
await page.waitForSelector("#spin");
const intlStageRestored = await page.evaluate(() => {
  const stage = document.querySelector(".egg-stage");
  if (!stage) return null;
  const cs = getComputedStyle(stage);
  return { visibility: cs.visibility, opacity: cs.opacity, pointerEvents: cs.pointerEvents };
});
if (!intlStageRestored || intlStageRestored.visibility !== "visible" || intlStageRestored.opacity !== "1") {
  throw new Error(`Egg stage not restored after International modal: ${JSON.stringify(intlStageRestored)}`);
}

const afterIntl = await page.evaluate(() => JSON.parse(localStorage.getItem("wonz-ces-raffle-intl-v1")));
if (!afterIntl || afterIntl.pool.totalSpins !== 1) throw new Error("Intl spin count not persisted");
if (await page.evaluate(() => localStorage.getItem("wonz-ces-raffle-cn-v1"))) {
  throw new Error("International spin wrote Domestic storage");
}
const intl70 = afterIntl.pool.prizes.find((p) => p.id === "intl-70");
const intlFree = afterIntl.pool.prizes.find((p) => p.id === "intl-free");
console.log("intl remaining 70/free", intl70.remaining, intlFree.remaining);
if (afterIntl.pool.draws[0].prizeId === "intl-70" && intl70.remaining !== 19) {
  throw new Error("70% stock not decremented");
}
if (afterIntl.pool.draws[0].prizeId === "intl-free" && intlFree.remaining !== 0) {
  throw new Error("grand prize stock not decremented");
}

await page.click("#settings");
await enterPin();
await shot("04-admin-intl");
await page.screenshot({ path: `${ARTIFACTS}/staff_admin_dashboard.png`, fullPage: false });
const adminText = await page.locator("#admin-overlay").innerText();
if (adminText.includes("Webhook") || adminText.includes("Pending webhook")) {
  throw new Error("International admin still shows webhook clutter");
}
if ((await page.locator('#admin-overlay [data-pool]').count()) !== 0) {
  throw new Error("International admin still has pool switcher");
}
if (!adminText.includes("Reset Stock")) throw new Error("International admin missing Reset Stock");
await assertNoModelCodes("International admin");
await page.click("#close-admin");
await page.waitForSelector("#spin");

await page.goto(`${BASE}/cn/`, { waitUntil: "networkidle" });
await page.waitForSelector("#spin");
await assertBrandLogo(".logo-mark", "Domestic");
await assertHeaderSubtitle("CES · 1月6日–9日", "Domestic");
await assertNoProductBanner("Domestic home");
await assertNoModelCodes("Domestic home");
await shot("05-cn-home");
await page.screenshot({ path: `${ARTIFACTS}/cn_home.png`, fullPage: false });

const lang = await page.evaluate(() => document.documentElement.lang);
if (lang !== "zh-CN") throw new Error(`Expected zh-CN, got ${lang}`);
const cnManifest = await page.locator('link[rel="manifest"]').getAttribute("href");
if (!String(cnManifest).endsWith("manifest.webmanifest")) throw new Error(`cn manifest ${cnManifest}`);
const cnApple = await page.evaluate(() => ({
  capable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute("content"),
  status: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute("content"),
  title: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content"),
  icon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
}));
if (cnApple.capable !== "yes" || cnApple.status !== "black-translucent" || !cnApple.title || !String(cnApple.icon).endsWith("apple-touch-icon.png")) {
  throw new Error(`Domestic Apple install tags missing: ${JSON.stringify(cnApple)}`);
}
const cnHome = await page.locator("body").innerText();
if (!cnHome.includes("一键砸金蛋开盲盒") || !cnHome.includes("任选一颗盲盒金蛋 · 100% 中奖")) {
  throw new Error("Domestic golden egg copy missing");
}
if (cnHome.includes("SPIN") || cnHome.includes("International") || cnHome.includes("转盘") || cnHome.includes("开始抽奖")) {
  throw new Error("Domestic edition leaked English chrome or spin-wheel copy");
}
if ((await page.locator(".egg").count()) !== 6) throw new Error("Domestic golden eggs missing");
if ((await page.locator(".egg-gold").count()) !== 3 || (await page.locator(".egg-navy").count()) !== 3) {
  throw new Error("Domestic eggs are not alternating gold and navy");
}
if ((await page.locator(".egg-stage-card .egg-sunburst").count()) !== 1) {
  throw new Error("Domestic sunburst stage card missing");
}

await page.click("#spin");
await page.waitForSelector(".smash-charge-label", { timeout: 4000 });
const cnCharging = await page.locator(".smash-charge-label").innerText();
if (cnCharging.trim() !== "欧气聚能中...") throw new Error(`Domestic charge copy ${cnCharging}`);
await page.waitForSelector("#result", { timeout: 15000 });
await page.waitForTimeout(800);
await shot("06-cn-win");
await page.screenshot({ path: `${ARTIFACTS}/cn_win_modal.png`, fullPage: false });
await assertNoModelCodes("Domestic win modal");
const cnResult = await page.locator("#result").innerText();
if (!cnResult.includes("恭喜中奖")) throw new Error("Domestic win copy missing");
if (!/逆天改命|天选之子|欧气冲天|锦鲤王/.test(cnResult)) {
  throw new Error("Domestic hype banner missing");
}
if ((await page.locator(".lucky-stamp").innerText()) !== "欧皇!") {
  throw new Error("Domestic lucky stamp missing");
}
if (cnResult.includes("复制折扣码") || (await page.locator("#copy-code").count()) !== 0) {
  throw new Error("Domestic win modal still shows the copy button");
}
if ((await page.locator("#close-result").innerText()) !== "下一位访客") {
  throw new Error("Domestic next-visitor button missing");
}
const cnStageHidden = await page.evaluate(() => {
  const stage = document.querySelector(".egg-stage");
  const overlay = document.querySelector("#result");
  if (!stage || !overlay) return null;
  const stageCs = getComputedStyle(stage);
  const overlayCs = getComputedStyle(overlay);
  return {
    visibility: stageCs.visibility,
    opacity: stageCs.opacity,
    pointerEvents: stageCs.pointerEvents,
    overlayZ: overlayCs.zIndex,
    overlayIsolation: overlayCs.isolation,
    overlayPointer: overlayCs.pointerEvents,
    overlayOpacity: overlayCs.opacity,
  };
});
if (
  !cnStageHidden ||
  cnStageHidden.visibility !== "hidden" ||
  cnStageHidden.opacity !== "0" ||
  cnStageHidden.pointerEvents !== "none" ||
  cnStageHidden.overlayZ !== "60" ||
  cnStageHidden.overlayIsolation !== "isolate" ||
  cnStageHidden.overlayPointer !== "auto" ||
  Number(cnStageHidden.overlayOpacity) < 0.99
) {
  throw new Error(`Domestic win modal stacking failed: ${JSON.stringify(cnStageHidden)}`);
}
if ((await page.locator("#discount-code").count()) === 1) {
  if (!cnResult.includes("请直接拍照留存此券码") || !cnResult.includes("请引导访客拍照留存")) {
    throw new Error("Domestic photo-save guidance missing");
  }
}

const afterCn = await page.evaluate(() => JSON.parse(localStorage.getItem("wonz-ces-raffle-cn-v1")));
if (!afterCn || afterCn.pool.totalSpins !== 1) throw new Error("CN spin count not persisted");
const intlAfterCn = await page.evaluate(() => JSON.parse(localStorage.getItem("wonz-ces-raffle-intl-v1")));
if (intlAfterCn.pool.totalSpins !== 1) throw new Error("Domestic spin mutated International storage");
const cnPrize = afterCn.pool.prizes.find((p) => p.id === afterCn.pool.draws[0].prizeId);
console.log("cn prize", afterCn.pool.draws[0].prizeName, cnPrize);
if (!cnPrize.unlimited && cnPrize.remaining !== cnPrize.stockCap - 1) {
  throw new Error("CN stock not decremented");
}

if ((await page.locator("#close-result").count()) !== 1) {
  throw new Error("Domestic result has no next-visitor action");
}
await page.locator("#close-result").click();
await page.waitForSelector("#spin");
const cnStageRestored = await page.evaluate(() => {
  const stage = document.querySelector(".egg-stage");
  if (!stage) return null;
  const cs = getComputedStyle(stage);
  return { visibility: cs.visibility, opacity: cs.opacity };
});
if (!cnStageRestored || cnStageRestored.visibility !== "visible" || cnStageRestored.opacity !== "1") {
  throw new Error(`Egg stage not restored after Domestic modal: ${JSON.stringify(cnStageRestored)}`);
}

await page.click("#settings");
await enterPin();
await assertNoModelCodes("Domestic admin");
const adminNames = await page.locator("#admin-overlay").innerText();
if (!adminNames.includes("免费安睡仪一台") || !adminNames.includes("免费解压仪一台")) {
  throw new Error("Domestic admin missing renamed grand prizes");
}
const downloadPromise = page.waitForEvent("download");
await page.click("#export-csv");
const download = await downloadPromise;
const csvPath = `${OUT}/export.csv`;
await download.saveAs(csvPath);

const intlManifestJson = await page.evaluate(async (prefix) => (await fetch(`${prefix}/intl/manifest.webmanifest`)).json(), PREFIX);
const cnManifestJson = await page.evaluate(async (prefix) => (await fetch(`${prefix}/cn/manifest.webmanifest`)).json(), PREFIX);
if (intlManifestJson.name !== "WONZ CES Raffle" || intlManifestJson.start_url !== "./" || intlManifestJson.scope !== "./") {
  throw new Error("International manifest mismatch");
}
if (cnManifestJson.name !== "温致 CES 抽奖" || cnManifestJson.start_url !== "./" || cnManifestJson.scope !== "./") {
  throw new Error("Domestic manifest mismatch");
}
if (intlManifestJson.theme_color !== "#051A30" || cnManifestJson.theme_color !== "#051A30") {
  throw new Error("manifest theme");
}

const sw = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return { ok: false, reason: "missing" };
  const worker = reg.active || reg.waiting || reg.installing;
  if (!worker) return { ok: false, reason: "no-worker" };
  if (worker.state !== "activated") {
    await new Promise((resolve) => {
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated" || worker.state === "redundant") resolve();
      });
      setTimeout(resolve, 4000);
    });
  }
  const cacheNames = await caches.keys();
  const cacheName = cacheNames.find((name) => /^wonz-ces-raffle-v11-[0-9a-f]{8}$/.test(name));
  if (!cacheName) return { ok: false, reason: "cache-name", cacheNames };
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const swText = await fetch(new URL("sw.js", reg.scope), { cache: "no-cache" }).then((response) => response.text());
  return {
    ok: worker.state === "activated",
    state: worker.state,
    cached: keys.length,
    cacheName,
    networkFirst: swText.includes('fetch(request, { cache: "no-cache" })') && swText.includes("isNavigationRequest"),
  };
});
console.log("service worker", sw);
if (!sw.ok || sw.cached < 10 || !sw.networkFirst) throw new Error(`Service worker not ready: ${JSON.stringify(sw)}`);

if (errors.length) {
  console.log("page errors", errors);
  throw new Error(errors.join("\n"));
}

async function assertIphone8Home(edition) {
  const phone = await browser.newContext({
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(`${BASE}/${edition}/`, { waitUntil: "networkidle" });
  await phonePage.waitForSelector("#spin");
  const metrics = await phonePage.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    hint: document.querySelector(".egg-hint")?.textContent ?? "",
    subtitle: document.querySelector(".logo span")?.textContent?.trim() ?? "",
    banner: document.querySelectorAll(".banner, .banner-thumb").length,
    card: Boolean(document.querySelector(".egg-stage-card")),
    eggs: document.querySelectorAll(".egg").length,
    leftGap: (() => {
      const stage = document.querySelector(".egg-stage-card")?.getBoundingClientRect();
      const egg0 = document.querySelectorAll(".egg")[0]?.getBoundingClientRect();
      return stage && egg0 ? egg0.left - stage.left : null;
    })(),
    rightGap: (() => {
      const stage = document.querySelector(".egg-stage-card")?.getBoundingClientRect();
      const egg2 = document.querySelectorAll(".egg")[2]?.getBoundingClientRect();
      return stage && egg2 ? stage.right - egg2.right : null;
    })(),
    eggWidth: document.querySelector(".egg")?.getBoundingClientRect().width ?? 0,
  }));
  const expectedSubtitle = edition === "cn" ? "CES · 1月6日–9日" : "CES · Jan 6–9";
  if (metrics.subtitle !== expectedSubtitle) {
    throw new Error(`${edition} iPhone 8 header subtitle ${metrics.subtitle}`);
  }
  if (metrics.banner !== 0) {
    throw new Error(`${edition} iPhone 8 still shows the product banner`);
  }
  if (metrics.leftGap == null || metrics.rightGap == null || Math.abs(metrics.leftGap - metrics.rightGap) > 2) {
    throw new Error(`${edition} iPhone 8 egg grid is not centered: ${JSON.stringify(metrics)}`);
  }
  if (metrics.eggWidth < 60) {
    throw new Error(`${edition} iPhone 8 eggs collapsed: ${JSON.stringify(metrics)}`);
  }
  if (metrics.scrollWidth > metrics.innerWidth) {
    throw new Error(`${edition} iPhone 8 home overflows horizontally: ${JSON.stringify(metrics)}`);
  }
  if (metrics.scrollHeight > metrics.innerHeight + 8) {
    throw new Error(`${edition} iPhone 8 home overflows vertically: ${JSON.stringify(metrics)}`);
  }
  await phonePage.screenshot({
    path: `${ARTIFACTS}/${edition}_iphone8_home.png`,
    fullPage: false,
  });
  await phone.close();
}

async function assertIphone8WinModal(edition) {
  const phone = await browser.newContext({
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(`${BASE}/${edition}/`, { waitUntil: "networkidle" });
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await phonePage.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await phonePage.reload({ waitUntil: "networkidle" });
    await phonePage.click("#spin");
    await phonePage.waitForSelector("#result", { timeout: 15000 });
    await phonePage.waitForTimeout(1100);
    if ((await phonePage.locator("#qr").count()) === 1) break;
    await phonePage.locator("#close-result").click();
    await phonePage.waitForSelector("#spin");
  }
  if ((await phonePage.locator("#qr").count()) !== 1) {
    throw new Error(`${edition} iPhone 8 check never landed on a coupon QR`);
  }
  const metrics = await phonePage.evaluate(() => {
    const measure = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      return {
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        overflowX: getComputedStyle(el).overflowX,
        overflowY: getComputedStyle(el).overflowY,
      };
    };
    const card = document.querySelector(".win-sheet");
    const qr = document.querySelector("#qr");
    const stamp = document.querySelector(".lucky-stamp");
    return {
      docScroll: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overlay: measure("#result"),
      card: measure(".win-sheet"),
      qrBox: measure(".qr-wrap"),
      codeBox: measure(".code-box"),
      cardOverflow: card ? getComputedStyle(card).overflow : "",
      qrFits: qr ? qr.getBoundingClientRect().width <= (qr.parentElement?.clientWidth ?? 0) + 1 : false,
      stampInside:
        stamp && card
          ? stamp.getBoundingClientRect().right <= card.getBoundingClientRect().right + 1 &&
            stamp.getBoundingClientRect().left >= card.getBoundingClientRect().left - 1
          : false,
      qrVisible: qr
        ? qr.getBoundingClientRect().bottom <= window.innerHeight + 1 &&
          qr.getBoundingClientRect().top >= 0
        : false,
    };
  });
  const fits = (box) => box && box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight;
  if (metrics.docScroll > metrics.innerWidth) {
    throw new Error(`${edition} document overflows horizontally: ${JSON.stringify(metrics)}`);
  }
  if (!metrics.overlay || metrics.overlay.scrollWidth > metrics.overlay.clientWidth) {
    throw new Error(`${edition} win modal overflows horizontally: ${JSON.stringify(metrics.overlay)}`);
  }
  if (metrics.overlay.overflowX !== "hidden") {
    throw new Error(`${edition} win modal allows horizontal scroll: ${JSON.stringify(metrics.overlay)}`);
  }
  if (!fits(metrics.card) || metrics.cardOverflow !== "hidden") {
    throw new Error(`${edition} prize card still scrolls: ${JSON.stringify(metrics.card)}`);
  }
  if (metrics.card.overflowY !== "hidden" || metrics.card.overflowX !== "hidden") {
    throw new Error(`${edition} prize card overflow is not clipped: ${JSON.stringify(metrics.card)}`);
  }
  if (!metrics.qrBox || metrics.qrBox.scrollWidth > metrics.qrBox.clientWidth) {
    throw new Error(`${edition} QR box overflows horizontally: ${JSON.stringify(metrics.qrBox)}`);
  }
  if (!metrics.codeBox || metrics.codeBox.scrollWidth > metrics.codeBox.clientWidth) {
    throw new Error(`${edition} code box overflows horizontally: ${JSON.stringify(metrics.codeBox)}`);
  }
  if (!metrics.qrFits || !metrics.stampInside || !metrics.qrVisible) {
    throw new Error(`${edition} iPhone 8 win layout failed: ${JSON.stringify(metrics)}`);
  }
  await phonePage.screenshot({
    path: `${ARTIFACTS}/${edition}_iphone8_win_modal.png`,
    fullPage: false,
  });
  await phone.close();
}

await assertIphone8Home("intl");
await assertIphone8Home("cn");
await assertIphone8WinModal("intl");
await assertIphone8WinModal("cn");

await writeFile(`${OUT}/result.json`, JSON.stringify({ ok: true, intlCode, sw }, null, 2));
const video = page.video();
await context.close();
await browser.close();
if (video) {
  const videoPath = await video.path();
  const { copyFile } = await import("node:fs/promises");
  await copyFile(videoPath, `${ARTIFACTS}/intl_cn_win_reveal.webm`);
}
console.log("verification passed");
