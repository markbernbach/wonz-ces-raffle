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

const GOLD = ["#FFE8A3", "#F5D78E", "#D4AF37", "#E8A33D", "#B89D73", "#F2EBE0"];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class GoldenEggStage {
  readonly root: HTMLElement;
  private busy = false;
  private fx: HTMLCanvasElement | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  get isBusy(): boolean {
    return this.busy;
  }

  reset(): void {
    this.busy = false;
    this.root.classList.remove("is-smashing");
    this.root.querySelectorAll(".egg").forEach((egg) => {
      egg.classList.remove("is-selected", "is-dimmed", "is-cracking", "is-burst", "is-hit");
    });
    this.root.querySelector(".smash-hammer")?.remove();
    this.root.querySelector(".smash-flash")?.remove();
    this.fx?.remove();
    this.fx = null;
    document.body.classList.remove("smash-shake");
  }

  async smash(index: number): Promise<void> {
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

    await wait(220);
    this.dropHammer(selected);
    await wait(260);

    selected.classList.add("is-hit", "is-cracking");
    this.flash(selected);
    this.shake();
    this.burst(selected);
    await wait(280);

    selected.classList.add("is-burst");
    await wait(260);
    this.busy = false;
  }

  private dropHammer(target: HTMLElement): void {
    this.root.querySelector(".smash-hammer")?.remove();
    const hammer = document.createElement("div");
    hammer.className = "smash-hammer";
    hammer.setAttribute("aria-hidden", "true");
    hammer.innerHTML = `
      <svg viewBox="0 0 88 120" width="72" height="98">
        <defs>
          <linearGradient id="hammer-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFE8A3"/>
            <stop offset="45%" stop-color="#F5D78E"/>
            <stop offset="100%" stop-color="#D4AF37"/>
          </linearGradient>
        </defs>
        <rect x="38" y="38" width="12" height="74" rx="5" fill="#8A6A28"/>
        <rect x="40" y="40" width="8" height="70" rx="4" fill="url(#hammer-gold)"/>
        <rect x="10" y="8" width="68" height="34" rx="8" fill="#082A4E"/>
        <rect x="14" y="12" width="60" height="26" rx="6" fill="url(#hammer-gold)"/>
        <rect x="18" y="16" width="22" height="8" rx="3" fill="#FFF6D2" opacity="0.7"/>
      </svg>
    `;
    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    hammer.style.left = `${eggBox.left - stageBox.left + eggBox.width / 2}px`;
    hammer.style.top = `${eggBox.top - stageBox.top - 18}px`;
    this.root.append(hammer);
    requestAnimationFrame(() => hammer.classList.add("is-striking"));
  }

  private flash(target: HTMLElement): void {
    this.root.querySelector(".smash-flash")?.remove();
    const flash = document.createElement("div");
    flash.className = "smash-flash";
    flash.setAttribute("aria-hidden", "true");
    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    flash.style.left = `${eggBox.left - stageBox.left + eggBox.width / 2}px`;
    flash.style.top = `${eggBox.top - stageBox.top + eggBox.height / 2}px`;
    this.root.append(flash);
  }

  private shake(): void {
    document.body.classList.remove("smash-shake");
    void document.body.offsetWidth;
    document.body.classList.add("smash-shake");
    window.setTimeout(() => document.body.classList.remove("smash-shake"), 520);
  }

  private burst(target: HTMLElement): void {
    this.fx?.remove();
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

    const stageBox = this.root.getBoundingClientRect();
    const eggBox = target.getBoundingClientRect();
    const cx = eggBox.left - stageBox.left + eggBox.width / 2;
    const cy = eggBox.top - stageBox.top + eggBox.height / 2;

    const shards: Shard[] = Array.from({ length: 28 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 28 + Math.random() * 0.3;
      const speed = 4.2 + Math.random() * 7.4;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
        w: 6 + Math.random() * 10,
        h: 4 + Math.random() * 7,
        color: GOLD[index % GOLD.length],
        life: 1,
      };
    });

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      const ringT = Math.min(1, elapsed / 520);
      ctx.beginPath();
      ctx.arc(cx, cy, 10 + ringT * Math.max(width, height) * 0.42, 0, Math.PI * 2);
      ctx.strokeStyle = "#FFE8A3";
      ctx.globalAlpha = (1 - ringT) * 0.9;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 6 + ringT * Math.max(width, height) * 0.28, 0, Math.PI * 2);
      ctx.strokeStyle = "#E8A33D";
      ctx.globalAlpha = (1 - ringT) * 0.7;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const shard of shards) {
        shard.vy += 0.18;
        shard.x += shard.vx;
        shard.y += shard.vy;
        shard.rot += shard.vr;
        shard.life = Math.max(0, 1 - elapsed / 700);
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

      if (elapsed < 720) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    requestAnimationFrame(tick);
  }
}

export function eggGridHtml(labelFor: (index: number) => string): string {
  return Array.from({ length: 6 }, (_, index) => {
    return `
      <button class="egg" type="button" data-egg="${index}" aria-label="${labelFor(index)}">
        <span class="egg-aura" aria-hidden="true"></span>
        <span class="egg-body" aria-hidden="true">
          <span class="egg-core"></span>
          <span class="egg-sheen"></span>
          <span class="egg-crack egg-crack-a"></span>
          <span class="egg-crack egg-crack-b"></span>
          <span class="egg-crack egg-crack-c"></span>
          <span class="egg-q">?</span>
        </span>
      </button>
    `;
  }).join("");
}
