interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  life: number;
}

export interface SmashHooks {
  chargingLabel: string;
  hitLabels: [string, string, string];
  onCharge?: () => void;
  onHit?: (level: 1 | 2 | 3) => void;
  onWindup?: () => void;
}

const GOLD = ["#FFF8DC", "#FFE08A", "#F2C14E", "#C9963A", "#8A6420", "#FFE9A8", "#FFFFFF"];
const NAVY = ["#3E7BB8", "#1E548C", "#0F3E6E", "#082A4E", "#051A30", "#E8C77A", "#FFE08A"];

function eggPalette(target: HTMLElement): string[] {
  return target.classList.contains("egg-navy") ? NAVY : GOLD;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class GoldenEggStage {
  readonly root: HTMLElement;
  private busy = false;
  private fx: HTMLCanvasElement | null = null;
  private chargeFrame = 0;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  get isBusy(): boolean {
    return this.busy;
  }

  reset(): void {
    this.busy = false;
    if (this.chargeFrame) cancelAnimationFrame(this.chargeFrame);
    this.chargeFrame = 0;
    this.root.classList.remove("is-smashing");
    this.root.querySelectorAll(".egg").forEach((egg) => {
      egg.classList.remove(
        "is-selected",
        "is-center",
        "is-charging",
        "is-dimmed",
        "is-crack-1",
        "is-crack-2",
        "is-cracking",
        "is-burst",
        "is-hit",
      );
    });
    this.root.querySelector(".smash-hammer")?.remove();
    this.root.querySelector(".smash-flash")?.remove();
    this.root.querySelector(".smash-vortex")?.remove();
    this.root.querySelector(".smash-halo")?.remove();
    this.root.querySelector(".smash-charge-label")?.remove();
    this.root.querySelector(".smash-callout")?.remove();
    document.querySelector(".flashbang")?.remove();
    this.fx?.remove();
    this.fx = null;
    document.body.classList.remove(
      "smash-shake",
      "smash-shake-hard",
      "smash-shake-mega",
      "smash-windup",
    );
  }

  async smash(index: number, hooks: SmashHooks): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const eggs = [...this.root.querySelectorAll<HTMLElement>(".egg")];
    const selected = eggs[index] ?? eggs[0];
    if (!selected) {
      this.busy = false;
      return;
    }

    this.root.classList.add("is-smashing");
    eggs.forEach((egg) => {
      egg.classList.toggle("is-selected", egg === selected);
      egg.classList.toggle("is-dimmed", egg !== selected);
      egg.setAttribute("aria-disabled", "true");
    });
    this.showVortex();
    this.showHalo();
    selected.classList.add("is-center", "is-charging");
    this.showChargeLabel(hooks.chargingLabel);
    this.chargeParticles(selected);
    hooks.onCharge?.();
    await wait(550);

    selected.classList.remove("is-charging");
    this.strike(selected, 1);
    selected.classList.add("is-hit", "is-crack-1");
    this.flash(selected, false);
    this.shake("smash-shake");
    this.sparks(selected, 16);
    this.callout(hooks.hitLabels[0], 1);
    hooks.onHit?.(1);
    await wait(480);

    this.strike(selected, 2);
    selected.classList.remove("is-hit");
    void selected.offsetWidth;
    selected.classList.add("is-hit", "is-crack-2", "is-cracking");
    this.flash(selected, false);
    this.shake("smash-shake-hard");
    this.sparks(selected, 26);
    this.callout(hooks.hitLabels[1], 2);
    hooks.onHit?.(2);
    await wait(370);

    this.windup(selected);
    hooks.onWindup?.();
    await wait(150);

    this.strike(selected, 3);
    selected.classList.remove("is-hit");
    void selected.offsetWidth;
    selected.classList.add("is-hit", "is-burst");
    this.flashbang();
    this.shake("smash-shake-mega");
    this.burst(selected);
    this.callout(hooks.hitLabels[2], 3);
    hooks.onHit?.(3);
    await wait(550);
    this.busy = false;
  }

  private showVortex(): void {
    this.root.querySelector(".smash-vortex")?.remove();
    const vortex = document.createElement("div");
    vortex.className = "smash-vortex";
    vortex.setAttribute("aria-hidden", "true");
    this.root.append(vortex);
  }

  private showHalo(): void {
    this.root.querySelector(".smash-halo")?.remove();
    const halo = document.createElement("div");
    halo.className = "smash-halo";
    halo.setAttribute("aria-hidden", "true");
    halo.innerHTML = `<span></span><span></span><span></span>`;
    this.root.append(halo);
  }

  private showChargeLabel(label: string): void {
    this.root.querySelector(".smash-charge-label")?.remove();
    const el = document.createElement("div");
    el.className = "smash-charge-label";
    el.textContent = label;
    this.root.append(el);
  }

  private callout(text: string, level: 1 | 2 | 3): void {
    this.root.querySelector(".smash-callout")?.remove();
    const el = document.createElement("div");
    el.className = `smash-callout hit-${level}`;
    el.textContent = text;
    this.root.append(el);
    window.setTimeout(() => el.remove(), 520);
  }

  private windup(target: HTMLElement): void {
    this.root.querySelector(".smash-hammer")?.remove();
    const hammer = this.makeHammer(3);
    hammer.classList.add("is-winding");
    this.placeHammer(hammer, target);
    this.root.append(hammer);
    document.body.classList.remove("smash-windup");
    void document.body.offsetWidth;
    document.body.classList.add("smash-windup");
    window.setTimeout(() => document.body.classList.remove("smash-windup"), 150);
  }

  private strike(target: HTMLElement, level: 1 | 2 | 3): void {
    this.root.querySelector(".smash-hammer")?.remove();
    const hammer = this.makeHammer(level);
    this.placeHammer(hammer, target);
    this.root.append(hammer);
    requestAnimationFrame(() => hammer.classList.add("is-striking"));
  }

  private makeHammer(level: 1 | 2 | 3): HTMLDivElement {
    const hammer = document.createElement("div");
    hammer.className = `smash-hammer hit-${level}`;
    hammer.setAttribute("aria-hidden", "true");
    hammer.innerHTML = `
      <svg viewBox="0 0 88 120" width="78" height="106">
        <defs>
          <linearGradient id="hammer-gold-${level}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFE8A3"/>
            <stop offset="45%" stop-color="#F5D78E"/>
            <stop offset="100%" stop-color="#D4AF37"/>
          </linearGradient>
        </defs>
        <rect x="38" y="38" width="12" height="74" rx="5" fill="#8A6A28"/>
        <rect x="40" y="40" width="8" height="70" rx="4" fill="url(#hammer-gold-${level})"/>
        <rect x="10" y="8" width="68" height="34" rx="8" fill="#082A4E"/>
        <rect x="14" y="12" width="60" height="26" rx="6" fill="url(#hammer-gold-${level})"/>
        <rect x="18" y="16" width="22" height="8" rx="3" fill="#FFF6D2" opacity="0.7"/>
      </svg>
    `;
    return hammer;
  }

  private placeHammer(hammer: HTMLElement, target: HTMLElement): void {
    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    hammer.style.left = `${eggBox.left - stageBox.left + eggBox.width / 2}px`;
    hammer.style.top = `${eggBox.top - stageBox.top - 22}px`;
  }

  private flash(target: HTMLElement, mega: boolean): void {
    this.root.querySelector(".smash-flash")?.remove();
    const flash = document.createElement("div");
    flash.className = mega ? "smash-flash is-mega" : "smash-flash";
    flash.setAttribute("aria-hidden", "true");
    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    flash.style.left = `${eggBox.left - stageBox.left + eggBox.width / 2}px`;
    flash.style.top = `${eggBox.top - stageBox.top + eggBox.height / 2}px`;
    this.root.append(flash);
  }

  private flashbang(): void {
    document.querySelector(".flashbang")?.remove();
    const bang = document.createElement("div");
    bang.className = "flashbang";
    bang.setAttribute("aria-hidden", "true");
    document.body.append(bang);
    window.setTimeout(() => bang.remove(), 520);
  }

  private shake(kind: "smash-shake" | "smash-shake-hard" | "smash-shake-mega"): void {
    document.body.classList.remove("smash-shake", "smash-shake-hard", "smash-shake-mega", "smash-windup");
    void document.body.offsetWidth;
    document.body.classList.add(kind);
    window.setTimeout(
      () => document.body.classList.remove(kind),
      kind === "smash-shake-mega" ? 780 : kind === "smash-shake-hard" ? 520 : 420,
    );
  }

  private chargeParticles(target: HTMLElement): void {
    this.ensureFx();
    const canvas = this.fx;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { width, height } = this.eggCenter(target);
    const bits = Array.from({ length: 42 }, (_, index) => ({
      angle: (Math.PI * 2 * index) / 42,
      radius: 70 + Math.random() * 90,
      speed: 1.6 + Math.random() * 1.8,
      spin: 0.08 + Math.random() * 0.06,
      size: 1.4 + Math.random() * 2.2,
      color: GOLD[index % GOLD.length],
    }));
    const start = performance.now();
    const tick = (now: number) => {
      if (!canvas.isConnected) return;
      const elapsed = now - start;
      const { cx, cy } = this.eggCenter(target);
      ctx.clearRect(0, 0, width, height);
      for (const bit of bits) {
        bit.radius = Math.max(8, bit.radius - bit.speed);
        bit.angle += bit.spin;
        const x = cx + Math.cos(bit.angle) * bit.radius;
        const y = cy + Math.sin(bit.angle) * bit.radius * 0.86;
        ctx.globalAlpha = 0.35 + (1 - bit.radius / 160) * 0.65;
        ctx.fillStyle = bit.color;
        ctx.beginPath();
        ctx.arc(x, y, bit.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (elapsed < 560) this.chargeFrame = requestAnimationFrame(tick);
    };
    this.chargeFrame = requestAnimationFrame(tick);
  }

  private sparks(target: HTMLElement, count: number): void {
    this.ensureFx();
    const canvas = this.fx;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { cx, cy, width, height } = this.eggCenter(target);
    const palette = eggPalette(target);
    const bits = Array.from({ length: count }, (_, index) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 6.4;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        life: 1,
        color: palette[index % palette.length],
        size: 1.6 + Math.random() * 2.8,
      };
    });
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);
      for (const bit of bits) {
        bit.vy += 0.16;
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.life = Math.max(0, 1 - elapsed / 340);
        ctx.globalAlpha = bit.life;
        ctx.fillStyle = bit.color;
        ctx.beginPath();
        ctx.arc(bit.x, bit.y, bit.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (elapsed < 360) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private burst(target: HTMLElement): void {
    this.ensureFx();
    const canvas = this.fx;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { cx, cy, width, height } = this.eggCenter(target);

    const palette = eggPalette(target);
    const shards: Shard[] = Array.from({ length: 64 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 64 + Math.random() * 0.28;
      const speed = 7.2 + Math.random() * 12.4;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.55,
        w: 8 + Math.random() * 14,
        h: 4 + Math.random() * 9,
        color: palette[index % palette.length],
        life: 1,
      };
    });

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      const rings = [
        { delay: 0, color: "#FFFFFF", max: 0.62, width: 5 },
        { delay: 70, color: "#FFE8A3", max: 0.48, width: 4 },
        { delay: 140, color: "#22E8E0", max: 0.36, width: 3 },
      ];
      for (const ring of rings) {
        const age = elapsed - ring.delay;
        if (age < 0) continue;
        const ringT = Math.min(1, age / 620);
        ctx.beginPath();
        ctx.arc(cx, cy, 12 + ringT * Math.max(width, height) * ring.max, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = (1 - ringT) * 0.95;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (const shard of shards) {
        shard.vy += 0.22;
        shard.x += shard.vx;
        shard.y += shard.vy;
        shard.rot += shard.vr;
        shard.life = Math.max(0, 1 - elapsed / 860);
        ctx.save();
        ctx.translate(shard.x, shard.y);
        ctx.rotate(shard.rot);
        ctx.globalAlpha = shard.life;
        ctx.fillStyle = shard.color;
        ctx.beginPath();
        ctx.moveTo(0, -shard.h);
        ctx.lineTo(shard.w * 0.6, shard.h * 0.4);
        ctx.lineTo(-shard.w * 0.5, shard.h * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (elapsed < 880) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    requestAnimationFrame(tick);
  }

  private ensureFx(): void {
    if (this.fx) return;
    const canvas = document.createElement("canvas");
    canvas.className = "smash-fx";
    canvas.setAttribute("aria-hidden", "true");
    this.root.append(canvas);
    this.fx = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private eggCenter(target: HTMLElement): { cx: number; cy: number; width: number; height: number } {
    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    return {
      cx: eggBox.left - stageBox.left + eggBox.width / 2,
      cy: eggBox.top - stageBox.top + eggBox.height / 2,
      width: this.root.clientWidth,
      height: this.root.clientHeight,
    };
  }
}

export function eggGridHtml(labelFor: (index: number) => string): string {
  return Array.from({ length: 6 }, (_, index) => {
    return `
      <button class="egg ${index % 2 === 0 ? "egg-gold" : "egg-navy"}" type="button" data-egg="${index}" aria-label="${labelFor(index)}">
        <span class="egg-aura" aria-hidden="true"></span>
        <span class="egg-body" aria-hidden="true">
          <span class="egg-core"></span>
          <span class="egg-ribbon"></span>
          <span class="egg-specular"></span>
          <span class="egg-sheen"></span>
          <span class="egg-shell egg-shell-left"></span>
          <span class="egg-shell egg-shell-right"></span>
          <span class="egg-crack egg-crack-a"></span>
          <span class="egg-crack egg-crack-b"></span>
          <span class="egg-crack egg-crack-c"></span>
          <span class="egg-crack egg-crack-d"></span>
          <span class="egg-q">?</span>
        </span>
      </button>
    `;
  }).join("");
}
