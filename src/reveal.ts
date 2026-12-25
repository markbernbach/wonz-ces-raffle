export type RevealStyle = "warp" | "fireworks" | "lightning" | "cascade";

const STYLES: RevealStyle[] = ["warp", "fireworks", "lightning", "cascade"];
const LAST_KEY = "wonz-ces-raffle-last-reveal";
const FORCE_KEY = "wonz-ces-raffle-force-reveal";

export function nextRevealStyle(): RevealStyle {
  const forced = sessionStorage.getItem(FORCE_KEY) as RevealStyle | null;
  if (forced && STYLES.includes(forced)) {
    sessionStorage.setItem(LAST_KEY, forced);
    return forced;
  }
  const last = sessionStorage.getItem(LAST_KEY) as RevealStyle | null;
  const pool = STYLES.filter((style) => style !== last);
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const style = pool[buf[0] % pool.length] ?? "warp";
  sessionStorage.setItem(LAST_KEY, style);
  return style;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function playRevealTransition(style: RevealStyle, teaser: string): Promise<void> {
  document.querySelector("#reveal-fx")?.remove();
  const fx = document.createElement("div");
  fx.id = "reveal-fx";
  fx.className = `reveal-fx reveal-${style}`;
  fx.setAttribute("aria-hidden", "true");
  fx.innerHTML = `${transitionHtml(style)}<div class="reveal-teaser">${teaser}</div>`;
  document.body.append(fx);
  document.body.dataset.reveal = style;
  if (style === "fireworks") startFireworks(fx.querySelector("canvas"));
  if (style === "lightning") {
    startSparks(fx.querySelector("canvas"));
    crackleLightning(fx.querySelector(".lightning-svg"));
  }
  if (style === "cascade") startCascade(fx.querySelector("canvas"));
  if (style === "warp") startWarpCoins(fx.querySelector("canvas"));
  await wait(1000);
  fx.remove();
}

function transitionHtml(style: RevealStyle): string {
  if (style === "warp") {
    return `
      <div class="warp-tunnel"></div>
      <div class="warp-beams"></div>
      <div class="flare-wipe"></div>
      <canvas class="reveal-canvas"></canvas>
    `;
  }
  if (style === "fireworks") {
    return `<canvas class="reveal-canvas"></canvas><div class="firework-flash"></div><div class="firework-rings"></div>`;
  }
  if (style === "lightning") {
    return `
      <div class="plasma-portal"></div>
      <svg class="lightning-svg" viewBox="0 0 390 844" preserveAspectRatio="none"></svg>
      <canvas class="reveal-canvas"></canvas>
    `;
  }
  return `
    <div class="cascade-rain"></div>
    <div class="cannon cannon-left"></div>
    <div class="cannon cannon-right"></div>
    <canvas class="reveal-canvas"></canvas>
  `;
}

function fitCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; width: number; height: number } | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function startWarpCoins(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const fitted = fitCanvas(canvas);
  if (!fitted) return;
  const { ctx, width, height } = fitted;
  const coins = Array.from({ length: 28 }, () => ({
    x: Math.random() * width,
    y: -20 - Math.random() * height * 0.4,
    vy: 4 + Math.random() * 5,
    size: 6 + Math.random() * 7,
    rot: Math.random() * Math.PI,
  }));
  const start = performance.now();
  const tick = (now: number) => {
    if (!canvas.isConnected) return;
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    for (const coin of coins) {
      coin.y += coin.vy;
      coin.rot += 0.18;
      ctx.save();
      ctx.translate(coin.x, coin.y);
      ctx.rotate(coin.rot);
      ctx.fillStyle = "#F5D78E";
      ctx.beginPath();
      ctx.ellipse(0, 0, coin.size, coin.size * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (elapsed < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function startFireworks(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const fitted = fitCanvas(canvas);
  if (!fitted) return;
  const { ctx, width, height } = fitted;
  const colors = ["#F5D78E", "#22E8E0", "#08CA95", "#E8A33D", "#FFE8A3"];
  const bursts = Array.from({ length: 11 }, (_, index) => ({
    x: width * (0.1 + (index % 5) * 0.2),
    y: height * (0.12 + (index % 4) * 0.16),
    born: 30 + index * 70,
    color: colors[index % colors.length],
    particles: Array.from({ length: 52 }, (__, p) => ({
      angle: (Math.PI * 2 * p) / 52,
      speed: 3.2 + (p % 6) * 0.85,
    })),
  }));
  const rings = bursts.map((burst) => ({ x: burst.x, y: burst.y, born: burst.born, color: burst.color }));
  const start = performance.now();
  const tick = (now: number) => {
    if (!canvas.isConnected) return;
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    for (const burst of bursts) {
      const age = elapsed - burst.born;
      if (age < 0) continue;
      const t = Math.min(1, age / 720);
      for (const particle of burst.particles) {
        const radius = 12 + t * particle.speed * 58;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = burst.color;
        ctx.beginPath();
        ctx.arc(
          burst.x + Math.cos(particle.angle) * radius,
          burst.y + Math.sin(particle.angle) * radius + t * t * 36,
          3.4,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    for (const ring of rings) {
      const age = elapsed - ring.born;
      if (age < 0) continue;
      const t = Math.min(1, age / 640);
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 10 + t * 150, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (elapsed < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function jaggedBolt(x: number, height: number): string {
  const points = [`${x},0`];
  let y = 0;
  let px = x;
  while (y < height) {
    y += 48 + Math.random() * 70;
    px += (Math.random() - 0.5) * 70;
    points.push(`${px.toFixed(1)},${Math.min(height, y).toFixed(1)}`);
  }
  return points.join(" ");
}

function crackleLightning(svg: SVGSVGElement | null): void {
  if (!svg) return;
  const draw = () => {
    if (!svg.isConnected) return;
    svg.innerHTML = [36, 110, 190, 270, 340]
      .map((x, index) => `<polyline points="${jaggedBolt(x, 844)}" class="${index % 2 ? "gold" : "cyan"}" />`)
      .join("");
  };
  draw();
  const timer = window.setInterval(draw, 90);
  window.setTimeout(() => window.clearInterval(timer), 1000);
}

function startSparks(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const fitted = fitCanvas(canvas);
  if (!fitted) return;
  const { ctx, width, height } = fitted;
  const sparks = Array.from({ length: 70 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 10,
    vy: (Math.random() - 0.5) * 10,
  }));
  const start = performance.now();
  const tick = (now: number) => {
    if (!canvas.isConnected) return;
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = elapsed % 160 < 80 ? "#22E8E0" : "#F5D78E";
    ctx.lineWidth = 1.8;
    for (const spark of sparks) {
      spark.x += spark.vx;
      spark.y += spark.vy;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * 2.4, spark.y - spark.vy * 2.4);
      ctx.stroke();
    }
    if (elapsed < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function startCascade(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const fitted = fitCanvas(canvas);
  if (!fitted) return;
  const { ctx, width, height } = fitted;
  const bits = Array.from({ length: 80 }, (_, index) => ({
    x: Math.random() * width,
    y: -Math.random() * height,
    vy: 5 + Math.random() * 7,
    size: 5 + Math.random() * 8,
    diamond: index % 4 === 0,
    rot: Math.random() * Math.PI,
  }));
  const start = performance.now();
  const tick = (now: number) => {
    if (!canvas.isConnected) return;
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    for (const bit of bits) {
      bit.y += bit.vy;
      bit.rot += 0.12;
      if (bit.y > height + 20) bit.y = -16;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.rot);
      ctx.fillStyle = bit.diamond ? "#22E8E0" : "#F5D78E";
      if (bit.diamond) {
        ctx.beginPath();
        ctx.moveTo(0, -bit.size);
        ctx.lineTo(bit.size * 0.7, 0);
        ctx.lineTo(0, bit.size);
        ctx.lineTo(-bit.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, bit.size, bit.size * 0.74, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (elapsed < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
