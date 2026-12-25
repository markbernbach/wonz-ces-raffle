import { assetUrl } from "./paths";
import type { WheelSlice } from "./types";

const TONES: Record<WheelSlice["tone"], { fill: string; text: string }> = {
  tide: { fill: "#082A4E", text: "#F2EBE0" },
  night: { fill: "#051A30", text: "#E2D6BD" },
  lift: { fill: "#0F3E6E", text: "#F2EBE0" },
  horizon: { fill: "#2E5680", text: "#F2EBE0" },
  grand: { fill: "#082A4E", text: "#E8A33D" },
};

function cubicBezier(p1x: number, p1y: number, p2x: number, p2y: number) {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 6; i += 1) {
      const dx = sampleX(t) - x;
      const d = sampleDX(t);
      if (Math.abs(dx) < 1e-5 || Math.abs(d) < 1e-5) break;
      t -= dx / d;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
}

const easeBrand = cubicBezier(0.16, 1, 0.3, 1);

export class SpinWheel {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private slices: WheelSlice[] = [];
  private rotation = 0;
  private spinning = false;
  private lastTickSlice = -1;
  private sweep = 0;
  private winSlice: number | null = null;
  private winPulse = 0;
  private winGrand = false;
  private mark: HTMLImageElement | null = null;
  onTick: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    this.ctx = ctx;
    const mark = new Image();
    mark.decoding = "async";
    mark.onload = () => {
      this.mark = mark;
      this.draw();
    };
    mark.src = assetUrl("brand/V5-mark-white.svg");
  }

  setSlices(slices: WheelSlice[]): void {
    this.slices = slices;
    this.draw();
  }

  get isSpinning(): boolean {
    return this.spinning;
  }

  resize(): void {
    const size = this.canvas.clientWidth || 320;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.floor(size * dpr);
    this.canvas.height = Math.floor(size * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  draw(): void {
    const size = this.canvas.clientWidth || 320;
    const ctx = this.ctx;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 8;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = "#020B16";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#B89D73";
    ctx.stroke();
    ctx.restore();

    if (this.spinning) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 6, this.sweep, this.sweep + 0.7);
      ctx.strokeStyle = "#22E8E0";
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;
      ctx.stroke();
      ctx.restore();
    }

    const n = this.slices.length || 1;
    const arc = (Math.PI * 2) / n;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    for (let i = 0; i < n; i += 1) {
      const slice = this.slices[i];
      const tone = TONES[slice?.tone ?? "tide"];
      const start = i * arc - Math.PI / 2 - arc / 2;
      const end = start + arc;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = tone.fill;
      ctx.fill();
      if (this.winSlice === i && this.winPulse > 0) {
        ctx.fillStyle = `rgba(34, 232, 224, ${0.1 + this.winPulse * 0.2})`;
        ctx.fill();
        ctx.fillStyle = `rgba(232, 163, 61, ${0.08 + this.winPulse * (this.winGrand ? 0.28 : 0.16)})`;
        ctx.fill();
      }
      ctx.strokeStyle =
        this.winSlice === i && this.winPulse > 0
          ? "#22E8E0"
          : slice?.tone === "grand"
            ? "#E8A33D"
            : "#B89D73";
      ctx.globalAlpha = this.winSlice === i && this.winPulse > 0 ? 0.98 : slice?.tone === "grand" ? 0.9 : 0.55;
      ctx.lineWidth =
        this.winSlice === i && this.winPulse > 0
          ? 2.6 + this.winPulse * 2.8
          : slice?.tone === "grand"
            ? 1.6
            : 1;
      ctx.stroke();
      if (this.winSlice === i && this.winPulse > 0) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius - 5, start, end);
        ctx.closePath();
        ctx.strokeStyle = "#E8A33D";
        ctx.globalAlpha = 0.55 + this.winPulse * 0.4;
        ctx.lineWidth = 1.6 + this.winPulse * 1.8;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      const mid = i * arc;
      const screen = ((mid + this.rotation) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const upsideDown = screen > Math.PI / 2 && screen < (Math.PI * 3) / 2;
      ctx.rotate(mid + (upsideDown ? Math.PI : 0));
      ctx.fillStyle = tone.text;
      ctx.font = `500 ${n > 8 ? 11 : 12}px Inter, "Noto Sans SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(slice?.label ?? "", 0, upsideDown ? radius * 0.62 : -radius * 0.62);
      ctx.restore();
    }

    ctx.restore();

    ctx.save();
    const hub = radius * 0.26;
    ctx.beginPath();
    ctx.arc(cx, cy, hub, 0, Math.PI * 2);
    ctx.fillStyle = "#051A30";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#B89D73";
    ctx.stroke();
    if (this.mark?.complete && this.mark.naturalWidth > 0) {
      const markSize = hub * 1.62;
      ctx.drawImage(this.mark, cx - markSize / 2, cy - markSize / 2, markSize, markSize);
    } else {
      ctx.fillStyle = "#F2EBE0";
      ctx.font = "500 13px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("WONZ", cx, cy + 2);
    }
    ctx.restore();
  }

  private sliceUnderPointer(): number {
    const n = this.slices.length || 1;
    const arc = (Math.PI * 2) / n;
    const normalized = ((-this.rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.round(normalized / arc) % n;
  }

  spinTo(sliceIndex: number): Promise<void> {
    if (this.spinning) return Promise.resolve();
    this.spinning = true;
    const n = this.slices.length || 1;
    const arc = (Math.PI * 2) / n;
    const extraTurns = 5 + Math.floor(Math.random() * 3);
    const current = this.rotation;
    const currentMod = ((current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const targetMod = ((-sliceIndex * arc) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    let delta = targetMod - currentMod;
    if (delta <= 0) delta += Math.PI * 2;
    const target = current + extraTurns * Math.PI * 2 + delta;
    const duration = 5200 + extraTurns * 180;
    const start = performance.now();
    this.lastTickSlice = this.sliceUnderPointer();

    return new Promise((resolve) => {
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = easeBrand(t);
        this.rotation = current + (target - current) * eased;
        this.sweep = this.rotation;
        const slice = this.sliceUnderPointer();
        if (slice !== this.lastTickSlice) {
          this.lastTickSlice = slice;
          this.onTick?.();
        }
        this.draw();
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          this.rotation = target;
          this.spinning = false;
          this.draw();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  pulseWin(sliceIndex: number, grand: boolean): Promise<void> {
    this.winSlice = sliceIndex;
    this.winGrand = grand;
    document.body.dataset.reveal = "pulse";
    const start = performance.now();
    return new Promise((resolve) => {
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / 300);
        this.winPulse = Math.sin(t * Math.PI);
        this.draw();
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          this.winPulse = 0.35;
          this.draw();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  clearWinPulse(): void {
    this.winSlice = null;
    this.winPulse = 0;
    delete document.body.dataset.reveal;
    this.draw();
  }
}
