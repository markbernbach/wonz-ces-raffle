import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:4173/intl/", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.click("#mute");

await page.evaluate(() => {
  const raw = localStorage.getItem("wonz-ces-raffle-intl-v1");
  const state = raw
    ? JSON.parse(raw)
    : {
        version: 2,
        edition: "intl",
        settings: { pin: "8888", webhookUrl: "", mute: true, requireContact: false, showContact: false },
        pool: null,
      };
  if (!state.pool) throw new Error("International state missing after mute");
  for (const prize of state.pool.prizes) {
    prize.weight = prize.id === "intl-70" ? 100 : 0;
  }
  localStorage.setItem("wonz-ces-raffle-intl-v1", JSON.stringify(state));
});
await page.reload({ waitUntil: "networkidle" });
await page.click("#spin");
await page.waitForSelector("#result", { timeout: 15000 });
const after = await page.evaluate(() => JSON.parse(localStorage.getItem("wonz-ces-raffle-intl-v1")));
const prize = after.pool.prizes.find((item) => item.id === "intl-70");
if (after.pool.draws[0].prizeId !== "intl-70") throw new Error("Expected forced 70% prize");
if (prize.remaining !== 19) throw new Error(`Expected remaining 19, got ${prize.remaining}`);

await page.click("#close-result");
await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem("wonz-ces-raffle-intl-v1"));
  const defaults = { "intl-40": 70, "intl-50": 22, "intl-70": 7.5, "intl-free": 0.5 };
  for (const item of state.pool.prizes) {
    item.weight = defaults[item.id];
    if (item.id === "intl-70") item.remaining = 0;
  }
  localStorage.setItem("wonz-ces-raffle-intl-v1", JSON.stringify(state));
});
await page.reload({ waitUntil: "networkidle" });
await page.click("#spin");
await page.waitForSelector("#result", { timeout: 15000 });
const fallback = await page.evaluate(() => JSON.parse(localStorage.getItem("wonz-ces-raffle-intl-v1")));
if (fallback.pool.draws[0].prizeId === "intl-70") {
  throw new Error("Drew a prize with zero remaining stock");
}
console.log("stock safeguards passed", fallback.pool.draws[0].prizeId);
await browser.close();
