interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  life: number;
  kind: "confetti" | "coin" | "star" | "spark" | "shoot" | "diamond" | "orbit";
  born: number;
  twinkle: number;
}

interface Ring {
  radius: number;
  max: number;
  color: string;
  width: number;
  born: number;
}

const COLORS = ["#B89D73", "#F2EBE0", "#E8A33D", "#08CA95", "#F5D78E", "#FFE8A3", "#D4AF37", "#22E8E0"];

let running = false;
let frame = 0;

function spawnWave(
  width: number,
  height: number,
  count: number,
  grand: boolean,
  born: number,
  style: "warp" | "fireworks" | "lightning" | "cascade" = "warp",
): Particle[] {
  return Array.from({ length: count }, (_, index) => {
    const fountain = style !== "cascade" && index % 4 === 0;
    const rain = style === "cascade" ? index % 3 !== 0 : !fountain && index % 3 === 0;
    const cannon = style === "cascade" && index % 3 === 0;
    const fromLeft = cannon && index % 2 === 0;
    const kind: Particle["kind"] =
      index % 13 === 0
        ? "orbit"
        : index % 9 === 0
          ? "diamond"
          : style === "lightning" && index % 2 === 0
            ? "spark"
            : style === "fireworks" && index % 4 === 0
              ? "shoot"
              : index % 11 === 0
                ? "shoot"
                : index % 7 === 0
                  ? "coin"
                  : index % 5 === 0
                    ? "star"
                    : index % 4 === 0
                      ? "spark"
                      : "confetti";
    return {
      x: cannon
        ? fromLeft
          ? -8
          : width + 8
        : fountain
          ? width / 2 + (Math.random() - 0.5) * 40
          : rain
            ? Math.random() * width
            : width / 2 + (Math.random() - 0.5) * 90,
      y: cannon ? height * (0.55 + Math.random() * 0.3) : fountain ? height + 8 : rain ? -12 - Math.random() * 50 : height * 0.34,
      vx: cannon
        ? (fromLeft ? 1 : -1) * (8 + Math.random() * 8)
        : fountain
          ? (Math.random() - 0.5) * 5.4
          : rain
            ? (Math.random() - 0.5) * 3.8
            : (Math.random() - 0.5) * 15,
      vy: cannon ? -6 - Math.random() * 6 : fountain ? -8 - Math.random() * 7 : rain ? 2.4 + Math.random() * 4.2 : -Math.random() * 13 - 5,
      size: kind === "coin" ? 7 + Math.random() * 6 : kind === "shoot" ? 10 + Math.random() * 8 : 4 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.36,
      color:
        kind === "coin"
          ? index % 2 === 0
            ? "#F5D78E"
            : "#E8A33D"
          : grand && index % 2 === 0
            ? "#FFE8A3"
            : COLORS[Math.floor(Math.random() * COLORS.length)],
      life: 1,
      kind,
      born,
      twinkle: Math.random() * Math.PI * 2,
    };
  });
}

function drawStar(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const x = Math.cos(angle) * size;
    const y = Math.sin(angle) * size;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    const inner = angle + Math.PI / 5;
    ctx.lineTo(Math.cos(inner) * size * 0.42, Math.sin(inner) * size * 0.42);
  }
  ctx.closePath();
  ctx.fill();
}

export function stopConfetti(): void {
  running = false;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

export function burstConfetti(
  canvas: HTMLCanvasElement,
  grand = false,
  style: "warp" | "fireworks" | "lightning" | "cascade" = "warp",
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  stopConfetti();
  running = true;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles: Particle[] = [...spawnWave(width, height, grand ? 130 : 96, grand, 0, style)];
  const rings: Ring[] = [
    { radius: 12, max: Math.max(width, height) * 0.82, color: "#22E8E0", width: 3, born: 0 },
    { radius: 8, max: Math.max(width, height) * 0.68, color: "#E8A33D", width: 2.4, born: 70 },
    { radius: 6, max: Math.max(width, height) * 0.52, color: "#08CA95", width: 1.8, born: 140 },
    { radius: 4, max: Math.max(width, height) * 0.4, color: "#FFE8A3", width: 2, born: 210 },
  ];

  const start = performance.now();
  let lastFountain = 0;

  const tick = (now: number) => {
    if (!running) {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    const elapsed = now - start;
    if (elapsed - lastFountain > 280) {
      particles.push(...spawnWave(width, height, grand ? 18 : 12, grand, elapsed, style));
      lastFountain = elapsed;
      if (particles.length > 260) particles.splice(0, particles.length - 220);
    }

    ctx.clearRect(0, 0, width, height);

    for (const ring of rings) {
      const age = elapsed - ring.born;
      if (age < 0 || age > 900) continue;
      const t = Math.min(1, age / 780);
      const radius = ring.radius + (ring.max - ring.radius) * t;
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.4, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = ring.width;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const p of particles) {
      const age = elapsed - p.born;
      if (age < 0) continue;
      if (p.kind === "orbit") {
        p.twinkle += 0.08;
        p.x = width / 2 + Math.cos(p.twinkle + p.rot) * (70 + p.size * 8);
        p.y = height * 0.38 + Math.sin(p.twinkle + p.rot) * (46 + p.size * 5);
      } else {
        p.vy += p.kind === "spark" ? 0.05 : p.kind === "coin" && p.vy < 0 ? 0.18 : 0.12;
        p.x += p.vx;
        p.y += p.vy;
      }
      p.rot += p.vr;
      p.twinkle += 0.18;
      if (p.kind !== "orbit" && (p.y > height + 20 || p.x < -30 || p.x > width + 30)) {
        p.x = Math.random() * width;
        p.y = p.kind === "coin" ? height + 10 : -16;
        p.vy = p.kind === "coin" ? -7 - Math.random() * 5 : 2 + Math.random() * 3;
        p.vx = (Math.random() - 0.5) * 4;
        p.born = elapsed;
      }
      const shimmer = 0.55 + Math.abs(Math.sin(p.twinkle)) * 0.45;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = shimmer;
      ctx.fillStyle = p.color;
      if (p.kind === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.moveTo(0, -p.size);
        ctx.lineTo(0, p.size);
        ctx.stroke();
        ctx.fillStyle = "#F2EBE0";
        ctx.fillRect(-0.8, -0.8, 1.6, 1.6);
      } else if (p.kind === "coin") {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#FFF6D2";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#D4AF37";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.42, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "star" || p.kind === "orbit") {
        drawStar(ctx, p.size * 0.7);
      } else if (p.kind === "diamond") {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "shoot") {
        ctx.strokeStyle = "#FFF6D2";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.8, p.size * 0.4);
        ctx.lineTo(p.size, -p.size * 0.2);
        ctx.stroke();
        drawStar(ctx, p.size * 0.45);
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
      }
      ctx.restore();
    }

    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
