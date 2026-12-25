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
  kind: "confetti" | "coin" | "star" | "spark";
  born: number;
}

interface Ring {
  radius: number;
  max: number;
  color: string;
  width: number;
  born: number;
}

const COLORS = ["#B89D73", "#F2EBE0", "#E8A33D", "#08CA95", "#F5D78E", "#FFE8A3", "#D4AF37", "#22E8E0"];

function spawnWave(
  width: number,
  height: number,
  count: number,
  grand: boolean,
  born: number,
): Particle[] {
  return Array.from({ length: count }, (_, index) => {
    const rain = index % 3 === 0;
    const kind: Particle["kind"] =
      index % 7 === 0 ? "coin" : index % 5 === 0 ? "star" : index % 4 === 0 ? "spark" : "confetti";
    return {
      x: rain ? Math.random() * width : width / 2 + (Math.random() - 0.5) * 80,
      y: rain ? -12 - Math.random() * 50 : height * 0.32,
      vx: rain ? (Math.random() - 0.5) * 3.6 : (Math.random() - 0.5) * 14,
      vy: rain ? 2.4 + Math.random() * 4.2 : -Math.random() * 13 - 5,
      size: kind === "coin" ? 7 + Math.random() * 6 : 4 + Math.random() * 7,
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

export function burstConfetti(canvas: HTMLCanvasElement, grand = false): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles: Particle[] = [...spawnWave(width, height, grand ? 120 : 84, grand, 0)];
  const rings: Ring[] = [
    { radius: 12, max: Math.max(width, height) * 0.78, color: "#22E8E0", width: 3, born: 0 },
    { radius: 8, max: Math.max(width, height) * 0.64, color: "#E8A33D", width: 2.4, born: 70 },
    { radius: 6, max: Math.max(width, height) * 0.5, color: "#08CA95", width: 1.8, born: 140 },
    { radius: 4, max: Math.max(width, height) * 0.38, color: "#FFE8A3", width: 2, born: 210 },
  ];

  const start = performance.now();
  let wave2 = false;
  let wave3 = false;
  let wave4 = false;
  const duration = grand ? 2800 : 2300;

  const tick = (now: number) => {
    const elapsed = now - start;
    if (!wave2 && elapsed > 220) {
      particles.push(...spawnWave(width, height, grand ? 72 : 46, grand, elapsed));
      wave2 = true;
    }
    if (!wave3 && elapsed > 480) {
      particles.push(...spawnWave(width, height, grand ? 58 : 36, grand, elapsed));
      wave3 = true;
    }
    if (!wave4 && elapsed > 760) {
      particles.push(...spawnWave(width, height, grand ? 44 : 28, grand, elapsed));
      wave4 = true;
    }

    ctx.clearRect(0, 0, width, height);

    for (const ring of rings) {
      const age = elapsed - ring.born;
      if (age < 0) continue;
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
      p.vy += p.kind === "spark" ? 0.07 : 0.14;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life = Math.max(0, 1 - age / (grand ? 2100 : 1800));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.life * 0.96;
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
      } else if (p.kind === "star") {
        drawStar(ctx, p.size * 0.7);
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
      }
      ctx.restore();
    }

    if (elapsed < duration) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, width, height);
  };
  requestAnimationFrame(tick);
}
