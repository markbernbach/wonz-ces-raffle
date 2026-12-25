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
  spark: boolean;
  born: number;
}

interface Ring {
  radius: number;
  max: number;
  color: string;
  width: number;
  born: number;
}

const COLORS = ["#B89D73", "#F2EBE0", "#E8A33D", "#08CA95"];

function spawnWave(
  width: number,
  height: number,
  count: number,
  grand: boolean,
  born: number,
): Particle[] {
  return Array.from({ length: count }, (_, index) => {
    const goldShower = grand && index % 2 === 0;
    const rain = goldShower || index % 3 === 0;
    return {
      x: rain ? Math.random() * width : width / 2 + (Math.random() - 0.5) * 70,
      y: rain ? -12 - Math.random() * 50 : height * 0.28,
      vx: rain ? (Math.random() - 0.5) * 3.2 : (Math.random() - 0.5) * 12,
      vy: rain ? 2.2 + Math.random() * 3.8 : -Math.random() * 11 - 4,
      size: goldShower ? 4 + Math.random() * 5 : 4 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.32,
      color: goldShower
        ? index % 3 === 0
          ? "#E8A33D"
          : "#B89D73"
        : index % 9 === 0
          ? "#08CA95"
          : COLORS[Math.floor(Math.random() * COLORS.length)],
      life: 1,
      spark: index % 4 === 0,
      born,
    };
  });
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

  const particles: Particle[] = [
    ...spawnWave(width, height, grand ? 92 : 52, grand, 0),
  ];
  const rings: Ring[] = [
    { radius: 12, max: Math.max(width, height) * 0.72, color: "#22E8E0", width: 3, born: 0 },
    { radius: 8, max: Math.max(width, height) * 0.58, color: grand ? "#E8A33D" : "#B89D73", width: 2, born: 80 },
    { radius: 6, max: Math.max(width, height) * 0.44, color: "#08CA95", width: 1.5, born: 150 },
  ];

  const start = performance.now();
  let wave2 = false;
  let wave3 = false;
  const duration = grand ? 2400 : 1900;

  const tick = (now: number) => {
    const elapsed = now - start;
    if (!wave2 && elapsed > 260) {
      particles.push(...spawnWave(width, height, grand ? 58 : 30, grand, elapsed));
      wave2 = true;
    }
    if (!wave3 && elapsed > 540) {
      particles.push(...spawnWave(width, height, grand ? 48 : 24, grand, elapsed));
      wave3 = true;
    }

    ctx.clearRect(0, 0, width, height);

    for (const ring of rings) {
      const age = elapsed - ring.born;
      if (age < 0) continue;
      const t = Math.min(1, age / 720);
      const radius = ring.radius + (ring.max - ring.radius) * t;
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.42, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = ring.width;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const p of particles) {
      const age = elapsed - p.born;
      if (age < 0) continue;
      p.vy += p.spark ? 0.08 : 0.15;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life = Math.max(0, 1 - age / (grand ? 1800 : 1500));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.life * 0.95;
      ctx.fillStyle = p.color;
      if (p.spark) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
        ctx.fillStyle = "#F2EBE0";
        ctx.fillRect(-0.7, -0.7, 1.4, 1.4);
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
