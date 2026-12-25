import "./styles.css";
import { playCharge, playHit, playStyleFanfare, playStyleWhoosh, playWindup, unlockAudio } from "./audio";
import { burstConfetti, stopConfetti } from "./confetti";
import { nextRevealStyle, playRevealTransition, type RevealStyle } from "./reveal";
import { eggGridHtml, GoldenEggStage } from "./eggs";
import {
  applyDraw,
  buildDiscountUrl,
  drawPrize,
  drawsToCsv,
  effectivePercents,
  grandPrizeStatus,
  pendingCount,
  remainingLabel,
} from "./engine";
import { locale, t } from "./i18n";
import { assetUrl, registerAppWorker } from "./paths";
import { downloadQr, renderQr } from "./qr";
import { loadState, resetPool, saveState } from "./storage";
import type { AppState, DrawRecord, PoolId, Prize } from "./types";
import { postWebhook, testWebhook } from "./webhook";

const edition: PoolId = document.body.dataset.edition === "cn" ? "cn" : "intl";
const isIntl = edition === "intl";
const state: AppState = loadState(edition);
saveState(state);
const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("Missing #app");
const app: HTMLDivElement = root;

let eggs: GoldenEggStage | null = null;
let spinning = false;
let pinBuffer = "";
let adminQuery = "";
let toastTimer = 0;
let longPressTimer = 0;

function pool() {
  return state.pool;
}

function copy() {
  return t(edition);
}

function persist(): void {
  saveState(state);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toast(message: string): void {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.append(el);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2200);
}

function productSrc(image: Prize["image"]): string {
  if (image === "sleep") return assetUrl("products/sleep-device-dark.webp");
  if (image === "massage") return assetUrl("products/massage-device.png");
  return edition === "cn"
    ? assetUrl("products/sleep-device-dark.webp")
    : assetUrl("products/massage-device.png");
}

function findDraw(id: string): DrawRecord | undefined {
  return pool().draws.find((draw) => draw.id === id);
}

async function syncDraw(draw: DrawRecord): Promise<boolean> {
  if (isIntl || !state.settings.webhookUrl.trim()) {
    draw.webhookStatus = "idle";
    persist();
    return true;
  }
  const ok = await postWebhook(state.settings.webhookUrl, draw);
  draw.webhookStatus = ok ? "sent" : navigator.onLine ? "failed" : "pending";
  persist();
  return ok;
}

async function syncPending(): Promise<void> {
  if (isIntl) return;
  const pending = pool().draws.filter(
    (draw) => draw.webhookStatus === "pending" || draw.webhookStatus === "failed",
  );
  for (const draw of pending) {
    await syncDraw(draw);
  }
}

function downloadCsv(): void {
  const draws = [...pool().draws].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const blob = new Blob([drawsToCsv(draws)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `wonz-ces-${edition}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderShell(): void {
  const text = copy();
  document.documentElement.lang = locale(edition);
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <button class="logo" id="logo" type="button" aria-label="WONZ">
          <img
            class="logo-mark"
            src="${assetUrl("brand/V4-icon-wordmark-white.svg")}"
            alt="WONZ"
            width="169"
            height="80"
          />
          <span>${escapeHtml(text.event)}</span>
        </button>
        <div class="top-actions">
          <button class="icon-btn" id="mute" type="button" aria-label="${state.settings.mute ? text.unmute : text.mute}">
            ${state.settings.mute ? escapeHtml(text.unmute) : escapeHtml(text.mute)}
          </button>
          <button class="icon-btn" id="settings" type="button" aria-label="${text.settings}">${escapeHtml(text.settings)}</button>
        </div>
      </header>
      <section class="banner">
        <span class="banner-thumb">
          <img src="${productSrc(null)}" alt="${escapeHtml(edition === "cn" ? text.productCn : text.productIntl)}" />
        </span>
        <div>
          <h1>${escapeHtml(edition === "cn" ? text.productCn : text.productIntl)}</h1>
          <p>${escapeHtml(text.tagline)}</p>
        </div>
      </section>
      <p class="mantra">${escapeHtml(text.mantra)}</p>
      <p class="egg-hint">${escapeHtml(text.eggHint)}</p>
      <section class="stage egg-stage" id="egg-stage">
        <div class="egg-stage-card">
          <div class="egg-sunburst" aria-hidden="true"></div>
          <div class="egg-grid" id="egg-grid">
            ${eggGridHtml((index) => `${text.eggLabel} ${index + 1}`)}
          </div>
        </div>
        <button class="spin-btn smash-btn" id="spin" type="button">${escapeHtml(text.spin)}</button>
      </section>
      <p class="footnote">CES LAS VEGAS · WONZ®</p>
    </div>
    <canvas class="confetti hidden" id="confetti"></canvas>
  `;

  const stage = document.querySelector<HTMLElement>("#egg-stage");
  if (!stage) return;
  eggs = new GoldenEggStage(stage);

  bindLogo();
  document.querySelector("#mute")?.addEventListener("click", () => {
    state.settings.mute = !state.settings.mute;
    persist();
    renderShell();
  });
  document.querySelector("#settings")?.addEventListener("click", () => openPin());
  document.querySelector("#spin")?.addEventListener("click", () => {
    void smash(randomEggIndex());
  });
  document.querySelectorAll<HTMLButtonElement>("[data-egg]").forEach((button) => {
    button.addEventListener("click", () => {
      void smash(Number(button.dataset.egg ?? "0"));
    });
  });
}

function randomEggIndex(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % 6;
}

function hypeCopy(prize: Prize): string {
  const text = copy();
  if (prize.type === "grand_prize") return text.hypeJackpot;
  if (prize.id === "intl-70" || prize.id === "cn-30a") return text.hypeInsane;
  if (
    prize.id === "intl-50" ||
    prize.id === "cn-50a" ||
    prize.id === "cn-50b" ||
    prize.type === "physical"
  ) {
    return text.hypeSuper;
  }
  return text.hypeLucky;
}

function hypeTier(prize: Prize): "lucky" | "super" | "insane" | "jackpot" {
  if (prize.type === "grand_prize") return "jackpot";
  if (prize.id === "intl-70" || prize.id === "cn-30a") return "insane";
  if (
    prize.id === "intl-50" ||
    prize.id === "cn-50a" ||
    prize.id === "cn-50b" ||
    prize.type === "physical"
  ) {
    return "super";
  }
  return "lucky";
}

function bindLogo(): void {
  const logo = document.querySelector<HTMLButtonElement>("#logo");
  if (!logo) return;
  const start = () => {
    window.clearTimeout(longPressTimer);
    longPressTimer = window.setTimeout(() => openPin(), 1500);
  };
  const cancel = () => window.clearTimeout(longPressTimer);
  logo.addEventListener("pointerdown", start);
  logo.addEventListener("pointerup", cancel);
  logo.addEventListener("pointerleave", cancel);
  logo.addEventListener("pointercancel", cancel);
}

async function smash(eggIndex: number): Promise<void> {
  if (spinning || !eggs) return;
  unlockAudio();
  const current = pool();
  const text = copy();
  try {
    const { prize, index } = drawPrize(current);
    applyDraw(current, index);
    const record: DrawRecord = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      pool: current.id,
      prizeId: prize.id,
      prizeName: prize.name,
      prizeType: prize.type,
      discountCode: prize.discountCode,
      discountUrl: buildDiscountUrl(current.id, prize),
      contactName: "",
      contactValue: "",
      note: "",
      claimed: prize.type === "coupon",
      webhookStatus: !isIntl && state.settings.webhookUrl.trim() ? "pending" : "idle",
    };
    current.draws.unshift(record);
    persist();
    spinning = true;
    const spinBtn = document.querySelector<HTMLButtonElement>("#spin");
    if (spinBtn) {
      spinBtn.disabled = true;
      spinBtn.textContent = text.spinning;
    }
    document.querySelectorAll<HTMLButtonElement>("[data-egg]").forEach((button) => {
      button.disabled = true;
    });
    document.body.dataset.reveal = "smash";
    await eggs.smash(eggIndex, {
      chargingLabel: text.chargingLuck,
      hitLabels: [text.hitCrack, text.hitClose, text.hitMega],
      onCharge: () => playCharge(state.settings.mute),
      onHit: (level) => playHit(state.settings.mute, level),
      onWindup: () => playWindup(state.settings.mute),
    });
    const style = nextRevealStyle();
    playStyleWhoosh(state.settings.mute, style);
    await playRevealTransition(style, text.megaDrop);
    playStyleFanfare(state.settings.mute, style, prize.type === "grand_prize");
    eggs.reset();
    document.body.dataset.reveal = "modal";
    showResult(record, prize, style);
    void syncDraw(record);
  } catch (error) {
    toast(error instanceof Error ? error.message : text.noStock);
    eggs.reset();
    delete document.body.dataset.reveal;
  } finally {
    spinning = false;
    const spinBtn = document.querySelector<HTMLButtonElement>("#spin");
    if (spinBtn) {
      spinBtn.disabled = false;
      spinBtn.textContent = copy().spin;
    }
  }
}

function showResult(record: DrawRecord, prize: Prize, style: RevealStyle): void {
  const text = copy();
  const overlay = document.createElement("div");
  overlay.className = "overlay win-overlay";
  overlay.id = "result";
  const isCoupon = prize.type === "coupon";
  const showContact = !isIntl && state.settings.showContact;
  const hideCode = isCoupon && showContact && state.settings.requireContact && !record.contactValue;
  const badge =
    prize.type === "grand_prize"
      ? text.grandBadge
      : prize.type === "physical"
        ? text.physicalBadge
        : text.couponBadge;
  const tier = hypeTier(prize);
  overlay.classList.add(`hype-${tier}`, `reveal-${style}`);
  overlay.dataset.revealStyle = style;
  overlay.innerHTML = `
    <div class="win-fx" aria-hidden="true">
      <div class="god-rays"></div>
      <div class="god-rays god-rays-alt"></div>
      <div class="shockwave"></div>
      <div class="shockwave shockwave-gold"></div>
    </div>
    <div class="hype-banner shimmer">${escapeHtml(hypeCopy(prize))}</div>
    <div class="marquee-frame">
      <div class="marquee-lights" aria-hidden="true">${Array.from({ length: 18 }, () => "<span></span>").join("")}</div>
      <div class="lucky-stamp">${escapeHtml(text.luckyStamp)}</div>
    <div class="sheet win-sheet ${isIntl ? "" : "cn-result"} ${prize.type === "grand_prize" ? "grand-win" : ""} hype-${tier}">
      <span class="badge shimmer ${prize.type === "grand_prize" ? "grand" : ""}">${escapeHtml(badge)}</span>
      <h2>${escapeHtml(text.congratulations)}</h2>
      <p class="prize-headline">${escapeHtml(prize.shortName)}</p>
      <p class="prize-fullname">${escapeHtml(prize.name)}</p>
      ${
        prize.image
          ? `<img class="prize-art" src="${productSrc(prize.image)}" alt="${escapeHtml(prize.name)}" />`
          : ""
      }
      <div id="prize-reveal">
        ${hideCode ? `<p class="muted">${escapeHtml(text.contactRequired)}</p>` : prizeRevealHtml(record, prize)}
      </div>
      ${
        isIntl
          ? ""
          : `${
              showContact
                ? `<form class="form" id="contact-form">
        <strong>${escapeHtml(text.contactTitle)}</strong>
        <p class="muted">${escapeHtml(state.settings.requireContact ? text.contactRequired : text.contactHint)}</p>
        <label>${escapeHtml(text.name)}<input name="name" autocomplete="name" /></label>
        <label>${escapeHtml(text.wechatOrPhone)}
          <input name="contact" />
        </label>
        <label>${escapeHtml(text.note)}<textarea name="note" rows="2"></textarea></label>
        <div class="form-actions">
          <button class="ghost-btn" type="submit">${escapeHtml(text.saveContact)}</button>
          ${state.settings.requireContact ? "" : `<button class="ghost-btn" type="button" id="skip-contact">${escapeHtml(text.skip)}</button>`}
        </div>
      </form>`
                : ""
            }`
      }
    </div>
    </div>
    <button class="primary-btn win-next-btn" type="button" id="close-result">${escapeHtml(text.close)}</button>
  `;
  document.body.append(overlay);
  document.body.classList.remove("win-shake");
  void document.body.offsetWidth;
  document.body.classList.add(style === "cascade" ? "win-shake-heavy" : "win-shake");
  window.setTimeout(() => document.body.classList.remove("win-shake", "win-shake-heavy"), style === "cascade" ? 920 : 720);
  navigator.vibrate?.([40, 30, 80, 30, 140]);
  const confetti = document.querySelector<HTMLCanvasElement>("#confetti");
  if (confetti) {
    confetti.classList.remove("hidden");
    const sheet = overlay.querySelector(".win-sheet");
    if (sheet) overlay.insertBefore(confetti, overlay.querySelector(".marquee-frame"));
    burstConfetti(confetti, true, style);
  }
  void fillQr(record, prize, hideCode);
  overlay.querySelector("#contact-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    record.contactName = String(data.get("name") ?? "").trim();
    record.contactValue = String(data.get("contact") ?? "").trim();
    record.note = String(data.get("note") ?? "").trim();
    if (state.settings.requireContact && !record.contactValue) {
      toast(text.contactRequired);
      return;
    }
    persist();
    const reveal = overlay.querySelector("#prize-reveal");
    if (reveal) reveal.innerHTML = prizeRevealHtml(record, prize);
    bindReveal(overlay, record, prize);
    void fillQr(record, prize, false);
    void syncDraw(record).then((ok) => {
      if (state.settings.webhookUrl.trim()) toast(ok ? text.webhookOk : text.webhookFail);
      else toast(text.saved);
    });
  });
  overlay.querySelector("#skip-contact")?.addEventListener("click", () => closeResult());
  overlay.querySelector("#close-result")?.addEventListener("click", () => closeResult());
  bindReveal(overlay, record, prize);
}

function prizeRevealHtml(record: DrawRecord, prize: Prize): string {
  const text = copy();
  if (prize.type !== "coupon") {
    return `
      <div class="code-box">
        <p>${escapeHtml(prize.type === "grand_prize" ? text.grandClaimHint : text.physicalBadge)}</p>
        <button class="primary-btn" type="button" id="claim-btn">${record.claimed ? escapeHtml(text.claimed) : escapeHtml(text.markClaimed)}</button>
      </div>
    `;
  }
  const url = record.discountUrl;
  const qrValue = url || record.discountCode;
  const qrSize = isIntl ? 280 : 220;
  return `
    <div class="code-box ${isIntl ? "intl-win" : "cn-win"}">
      <div class="muted">${escapeHtml(text.codeLabel)}</div>
      <div class="code-row">
        <span class="code-shimmer shimmer"><strong id="discount-code" class="mono">${escapeHtml(record.discountCode)}</strong></span>
        ${isIntl ? `<button class="ghost-btn" type="button" id="copy-code">${escapeHtml(text.copy)}</button>` : ""}
      </div>
      ${
        isIntl
          ? ""
          : `<p class="photo-guide">${escapeHtml(text.photoHint)}</p>
      <p class="photo-guide-staff">${escapeHtml(text.staffPhotoHint)}</p>`
      }
      <div class="qr-wrap ${isIntl ? "qr-large" : ""}">
        <canvas id="qr" width="${qrSize}" height="${qrSize}"></canvas>
        <p class="qr-hint">${escapeHtml(isIntl ? text.scanHint : text.photoHint)}</p>
        ${
          isIntl
            ? `<button class="primary-btn" type="button" id="save-qr">${escapeHtml(text.saveQr)}</button>`
            : ""
        }
        ${
          url
            ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url).replace("https://shop.wonz.ai/discount/", "https://shop.wonz.ai/<br>discount/")}</a>`
            : `<span class="linkish">${escapeHtml(qrValue)}</span>`
        }
      </div>
    </div>
  `;
}

function bindReveal(overlay: HTMLElement, record: DrawRecord, prize: Prize): void {
  if (isIntl) {
    overlay.querySelector("#copy-code")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(record.discountCode);
        toast(copy().copied);
      } catch {
        toast(record.discountCode);
      }
    });
  }
  overlay.querySelector("#save-qr")?.addEventListener("click", () => {
    const canvas = overlay.querySelector<HTMLCanvasElement>("#qr");
    if (!canvas) return;
    downloadQr(canvas, `wonz-${record.discountCode || "qr"}.png`);
  });
  overlay.querySelector("#claim-btn")?.addEventListener("click", () => {
    record.claimed = true;
    persist();
    const btn = overlay.querySelector("#claim-btn");
    if (btn) btn.textContent = copy().claimed;
    void syncDraw(record);
  });
  void prize;
}

async function fillQr(record: DrawRecord, prize: Prize, hidden: boolean): Promise<void> {
  if (hidden || prize.type !== "coupon") return;
  const canvas = document.querySelector<HTMLCanvasElement>("#qr");
  if (!canvas) return;
  await renderQr(canvas, record.discountUrl || record.discountCode, isIntl ? 280 : 220);
}

function closeResult(): void {
  stopConfetti();
  document.querySelector("#result")?.remove();
  eggs?.reset();
  delete document.body.dataset.reveal;
  renderShell();
}

function openPin(): void {
  pinBuffer = "";
  const text = copy();
  document.querySelector("#pin-overlay")?.remove();
  const overlay = document.createElement("div");
  overlay.className = "overlay center";
  overlay.id = "pin-overlay";
  overlay.innerHTML = `
    <div class="sheet">
      <h2>${escapeHtml(text.pinTitle)}</h2>
      <p class="muted">${escapeHtml(text.pinHint)}</p>
      <div class="pin-dots" id="pin-dots">
        <span></span><span></span><span></span><span></span>
      </div>
      <p class="error hidden" id="pin-error">${escapeHtml(text.pinWrong)}</p>
      <div class="pin-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, "x", 0, "←"]
          .map((key) => `<button type="button" data-key="${key}">${key === "x" ? "✕" : key}</button>`)
          .join("")}
      </div>
    </div>
  `;
  document.body.append(overlay);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.remove();
  });
  overlay.querySelectorAll<HTMLButtonElement>("[data-key]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.key ?? "";
      if (key === "x") {
        overlay.remove();
        return;
      }
      if (key === "←") pinBuffer = pinBuffer.slice(0, -1);
      else if (pinBuffer.length < 4) pinBuffer += key;
      overlay.querySelectorAll("#pin-dots span").forEach((dot, index) => {
        dot.classList.toggle("on", index < pinBuffer.length);
      });
      if (pinBuffer.length === 4) {
        if (pinBuffer === state.settings.pin) {
          overlay.remove();
          openAdmin();
        } else {
          overlay.querySelector("#pin-error")?.classList.remove("hidden");
          pinBuffer = "";
          overlay.querySelectorAll("#pin-dots span").forEach((dot) => dot.classList.remove("on"));
        }
      }
    });
  });
}

function statusLabel(status: ReturnType<typeof grandPrizeStatus>): string {
  const text = copy();
  if (status === "Locked") return text.locked;
  if (status === "Won") return text.won;
  return text.ready;
}

function openAdmin(): void {
  document.querySelector("#admin-overlay")?.remove();
  const text = copy();
  const current = pool();
  const percents = effectivePercents(current);
  const pending = pendingCount(current.draws);
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.id = "admin-overlay";
  overlay.innerHTML = `
    <div class="sheet admin">
      <div class="topbar">
        <h2>${escapeHtml(text.adminTitle)}</h2>
        <button class="ghost-btn" type="button" id="close-admin">${escapeHtml(text.closeAdmin)}</button>
      </div>
      <section>
        <h3>${escapeHtml(text.dashboard)}</h3>
        <div class="stat-grid">
          <div class="stat"><b>${current.totalSpins}</b><span>${escapeHtml(text.totalSpins)}</span></div>
          <div class="stat"><b>${escapeHtml(statusLabel(grandPrizeStatus(current)))}</b><span>${escapeHtml(text.grandStatus)}</span></div>
          ${
            isIntl
              ? `<div class="stat"><b>${current.prizes.length}</b><span>${escapeHtml(text.prizes)}</span></div>
          <div class="stat"><b>${current.grandPrizeMinDraws}</b><span>${escapeHtml(text.minDraws)}</span></div>`
              : `<div class="stat"><b>${pending}</b><span>${escapeHtml(text.pendingSync)}</span></div>
          <div class="stat"><b>${current.prizes.length}</b><span>${escapeHtml(text.prizes)}</span></div>`
          }
        </div>
        ${current.prizes
          .map(
            (prize) => `
          <div class="stock-line">
            <span>${escapeHtml(prize.name)}</span>
            <span>${escapeHtml(text.remaining)}: ${escapeHtml(remainingLabel(prize, text.unlimited))}</span>
          </div>`,
          )
          .join("")}
      </section>
      <section>
        <h3>${escapeHtml(text.prizes)}</h3>
        <p class="muted">${escapeHtml(text.shopifyNote)}</p>
        ${current.prizes
          .map((prize, index) => prizeEditor(prize, percents[index] ?? 0))
          .join("")}
      </section>
      <section class="stack">
        <h3>${escapeHtml(text.safeguards)}</h3>
        <label>${escapeHtml(text.minDraws)}
          <input id="min-draws" type="number" min="0" value="${current.grandPrizeMinDraws}" />
        </label>
        <div class="switch-row">
          <span>${escapeHtml(text.lockGrand)}</span>
          <input id="lock-grand" type="checkbox" ${current.grandPrizeLock === "locked" ? "checked" : ""} />
        </div>
        <div class="switch-row">
          <span>${escapeHtml(text.unlockGrand)}</span>
          <input id="unlock-grand" type="checkbox" ${current.grandPrizeLock === "unlocked" ? "checked" : ""} />
        </div>
        ${
          isIntl
            ? ""
            : `<div class="switch-row">
          <span>${escapeHtml(text.showContactToggle)}</span>
          <input id="show-contact" type="checkbox" ${state.settings.showContact ? "checked" : ""} />
        </div>
        <div class="switch-row">
          <span>${escapeHtml(text.requireContactToggle)}</span>
          <input id="require-contact" type="checkbox" ${state.settings.requireContact ? "checked" : ""} />
        </div>`
        }
        <label>${escapeHtml(text.changePin)}
          <input id="new-pin" inputmode="numeric" maxlength="4" placeholder="••••" />
        </label>
        <button class="ghost-btn" type="button" id="save-pin">${escapeHtml(text.savePin)}</button>
      </section>
      <section class="stack">
        <h3>${escapeHtml(isIntl ? text.resetPool : text.automation)}</h3>
        ${
          isIntl
            ? ""
            : `<label>${escapeHtml(text.webhook)}
          <input id="webhook-url" type="url" value="${escapeHtml(state.settings.webhookUrl)}" placeholder="https://" />
        </label>
        <div class="admin-actions">
          <button class="ghost-btn" type="button" id="test-webhook">${escapeHtml(text.testWebhook)}</button>
          <button class="ghost-btn" type="button" id="sync-pending">${escapeHtml(text.syncPending)}</button>
        </div>`
        }
        <div class="admin-actions">
          <button class="primary-btn" type="button" id="export-csv">${escapeHtml(text.exportCsv)}</button>
          <button class="ghost-btn" type="button" id="reset-pool">${escapeHtml(text.resetPool)}</button>
        </div>
        ${
          isIntl
            ? ""
            : `<label>${escapeHtml(text.search)}
          <input id="log-search" value="${escapeHtml(adminQuery)}" />
        </label>
        <div id="draw-log">${logHtml()}</div>`
        }
      </section>
      <section>
        <h3>${escapeHtml(text.install)}</h3>
        <p><strong>${escapeHtml(text.installIos)}</strong></p>
        <p class="install-copy">${escapeHtml(text.installIosSteps)}</p>
        <p><strong>${escapeHtml(text.installAndroid)}</strong></p>
        <p class="install-copy">${escapeHtml(text.installAndroidSteps)}</p>
      </section>
    </div>
  `;
  document.body.append(overlay);
  bindAdmin(overlay);
}

function prizeEditor(prize: Prize, percent: number): string {
  const text = copy();
  return `
    <article class="prize-card" data-prize="${escapeHtml(prize.id)}">
      <header>
        <strong>${escapeHtml(prize.name)}</strong>
        <span>${escapeHtml(text.effective)} ${percent.toFixed(1)}%</span>
      </header>
      <div class="prize-fields">
        <label>${escapeHtml(text.weight)}<input data-field="weight" type="number" step="0.1" value="${prize.weight}" /></label>
        <label>${escapeHtml(text.stockCap)}<input data-field="stockCap" type="number" min="0" value="${prize.unlimited ? "" : (prize.stockCap ?? "")}" placeholder="${escapeHtml(text.unlimited)}" /></label>
        <label>${escapeHtml(text.stockLeft)}<input data-field="remaining" type="number" min="0" value="${prize.unlimited ? "" : (prize.remaining ?? "")}" ${prize.unlimited ? "disabled" : ""} /></label>
        <label>${escapeHtml(text.code)}<input data-field="discountCode" value="${escapeHtml(prize.discountCode)}" /></label>
        <label>${escapeHtml(text.url)}<input data-field="discountUrl" value="${escapeHtml(prize.discountUrl)}" /></label>
        <label>${escapeHtml(text.redirect)}<input data-field="redirect" value="${escapeHtml(prize.redirect)}" /></label>
      </div>
    </article>
  `;
}

function logHtml(): string {
  const text = copy();
  const query = adminQuery.trim().toLowerCase();
  const draws = pool().draws.filter((draw) => {
    if (!query) return true;
    return [draw.prizeName, draw.discountCode, draw.contactName, draw.contactValue, draw.note]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  if (draws.length === 0) return `<p class="muted">${escapeHtml(text.emptyLog)}</p>`;
  return draws
    .map(
      (draw) => `
      <article class="log-item">
        <strong>${escapeHtml(draw.prizeName)}</strong>
        <div class="muted">${escapeHtml(new Date(draw.timestamp).toLocaleString())} · ${escapeHtml(draw.webhookStatus)}</div>
        <div>${escapeHtml(draw.discountCode || "—")} · ${escapeHtml(draw.contactValue || "—")}</div>
        <label class="switch-row">
          <span>${escapeHtml(text.claimedToggle)}</span>
          <input type="checkbox" data-claim="${escapeHtml(draw.id)}" ${draw.claimed ? "checked" : ""} />
        </label>
      </article>`,
    )
    .join("");
}

function bindAdmin(overlay: HTMLElement): void {
  overlay.querySelector("#close-admin")?.addEventListener("click", () => {
    overlay.remove();
    renderShell();
  });
  overlay.querySelectorAll<HTMLElement>("[data-prize]").forEach((card) => {
    card.querySelectorAll<HTMLInputElement>("[data-field]").forEach((input) => {
      input.addEventListener("change", () => {
        const prize = pool().prizes.find((item) => item.id === card.dataset.prize);
        if (!prize) return;
        const field = input.dataset.field;
        if (field === "weight") prize.weight = Math.max(0, Number(input.value) || 0);
        if (field === "discountCode") prize.discountCode = input.value.trim();
        if (field === "discountUrl") prize.discountUrl = input.value.trim();
        if (field === "redirect") prize.redirect = input.value.trim();
        if (field === "stockCap") {
          const raw = input.value.trim();
          if (!raw) {
            prize.unlimited = true;
            prize.stockCap = null;
            prize.remaining = null;
          } else {
            prize.unlimited = false;
            prize.stockCap = Math.max(0, Number(raw) || 0);
            if (prize.remaining == null || prize.remaining > prize.stockCap) {
              prize.remaining = prize.stockCap;
            }
          }
        }
        if (field === "remaining" && !prize.unlimited) {
          const cap = prize.stockCap ?? 0;
          prize.remaining = Math.min(cap, Math.max(0, Number(input.value) || 0));
        }
        if (prize.type === "coupon" && prize.discountCode && isIntl) {
          if (!prize.discountUrl || prize.discountUrl.startsWith("https://shop.wonz.ai/discount/")) {
            prize.discountUrl = `https://shop.wonz.ai/discount/${encodeURIComponent(prize.discountCode)}`;
          }
        }
        persist();
        openAdmin();
      });
    });
  });
  overlay.querySelector("#min-draws")?.addEventListener("change", (event) => {
    pool().grandPrizeMinDraws = Math.max(0, Number((event.currentTarget as HTMLInputElement).value) || 0);
    persist();
    openAdmin();
  });
  overlay.querySelector("#lock-grand")?.addEventListener("change", (event) => {
    const checked = (event.currentTarget as HTMLInputElement).checked;
    pool().grandPrizeLock = checked ? "locked" : "auto";
    persist();
    openAdmin();
  });
  overlay.querySelector("#unlock-grand")?.addEventListener("change", (event) => {
    const checked = (event.currentTarget as HTMLInputElement).checked;
    pool().grandPrizeLock = checked ? "unlocked" : "auto";
    persist();
    openAdmin();
  });
  overlay.querySelector("#show-contact")?.addEventListener("change", (event) => {
    state.settings.showContact = (event.currentTarget as HTMLInputElement).checked;
    persist();
  });
  overlay.querySelector("#require-contact")?.addEventListener("change", (event) => {
    state.settings.requireContact = (event.currentTarget as HTMLInputElement).checked;
    persist();
  });
  overlay.querySelector("#save-pin")?.addEventListener("click", () => {
    const value = (overlay.querySelector("#new-pin") as HTMLInputElement | null)?.value.trim() ?? "";
    if (!/^\d{4}$/.test(value)) {
      toast(copy().pinInvalid);
      return;
    }
    state.settings.pin = value;
    persist();
    toast(copy().pinSaved);
  });
  overlay.querySelector("#webhook-url")?.addEventListener("change", (event) => {
    state.settings.webhookUrl = (event.currentTarget as HTMLInputElement).value.trim();
    persist();
  });
  overlay.querySelector("#test-webhook")?.addEventListener("click", () => {
    const url = (overlay.querySelector("#webhook-url") as HTMLInputElement | null)?.value.trim() ?? "";
    state.settings.webhookUrl = url;
    persist();
    void testWebhook(url).then((ok) => toast(ok ? copy().webhookOk : copy().webhookFail));
  });
  overlay.querySelector("#sync-pending")?.addEventListener("click", () => {
    void syncPending().then(() => {
      toast(copy().syncDone);
      openAdmin();
    });
  });
  overlay.querySelector("#export-csv")?.addEventListener("click", () => downloadCsv());
  overlay.querySelector("#reset-pool")?.addEventListener("click", () => {
    if (!window.confirm(copy().resetConfirm)) return;
    resetPool(state);
    persist();
    openAdmin();
    renderShell();
  });
  overlay.querySelector("#log-search")?.addEventListener("input", (event) => {
    adminQuery = (event.currentTarget as HTMLInputElement).value;
    const log = overlay.querySelector("#draw-log");
    if (log) log.innerHTML = logHtml();
    bindClaimToggles(overlay);
  });
  bindClaimToggles(overlay);
}

function bindClaimToggles(overlay: HTMLElement): void {
  overlay.querySelectorAll<HTMLInputElement>("[data-claim]").forEach((input) => {
    input.addEventListener("change", () => {
      const draw = findDraw(input.dataset.claim ?? "");
      if (!draw) return;
      draw.claimed = input.checked;
      persist();
      void syncDraw(draw);
    });
  });
}

window.addEventListener("online", () => {
  void syncPending();
});

registerAppWorker();

renderShell();
