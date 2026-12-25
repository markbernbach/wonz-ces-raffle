let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return null;
  }
}

export function unlockAudio(): void {
  try {
    audio();
  } catch {
    /* audio is optional */
  }
}

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  duration: number,
  gainValue: number,
  type: OscillatorType = "sine",
): void {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(ac.destination);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.016);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(ac: AudioContext, start: number, duration: number, gainValue: number, freq: number): void {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const noise = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  noise.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = freq;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  noise.start(start);
}

export function playCharge(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.52);
    osc.connect(gain);
    gain.connect(ac.destination);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    osc.start(now);
    osc.stop(now + 0.56);
    tone(ac, 660, now + 0.18, 0.18, 0.03, "sine");
    tone(ac, 990, now + 0.34, 0.16, 0.028, "triangle");
  } catch {
    /* audio is optional */
  }
}

export function playWindup(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    tone(ac, 140, now, 0.14, 0.05, "square");
    tone(ac, 220, now + 0.04, 0.12, 0.035, "sawtooth");
  } catch {
    /* audio is optional */
  }
}

export function playHit(muted: boolean, level: 1 | 2 | 3): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    const power = level === 1 ? 0.12 : level === 2 ? 0.18 : 0.28;
    noiseBurst(ac, now, level === 3 ? 0.2 : 0.12, power, level === 3 ? 1200 : 1800);
    tone(ac, level === 3 ? 110 : 160 + level * 20, now, 0.1 + level * 0.03, 0.07 + level * 0.03, "square");
    tone(ac, 620 + level * 80, now + 0.02, 0.09, 0.05 + level * 0.015, "triangle");
    if (level >= 2) tone(ac, 980, now + 0.03, 0.12, 0.04, "sine");
    if (level === 3) {
      tone(ac, 1480, now + 0.04, 0.18, 0.06, "sine");
      tone(ac, 1960, now + 0.06, 0.22, 0.045, "triangle");
    }
  } catch {
    /* audio is optional */
  }
}

export function playCrack(muted: boolean): void {
  playHit(muted, 2);
}

export function playCoinCascade(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    for (let i = 0; i < 14; i += 1) {
      const start = ac.currentTime + i * 0.045;
      const freq = 1400 + (i % 5) * 180 + Math.random() * 80;
      tone(ac, freq, start, 0.12, 0.035, "triangle");
      tone(ac, freq * 1.5, start, 0.08, 0.018, "sine");
    }
  } catch {
    /* audio is optional */
  }
}

export function playWarp(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.42);
    osc.connect(gain);
    gain.connect(ac.destination);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.52);
    tone(ac, 1760, now + 0.28, 0.22, 0.04, "sine");
    tone(ac, 2349, now + 0.34, 0.18, 0.03, "triangle");
  } catch {
    /* audio is optional */
  }
}

export function playFanfare(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const notes = [392, 493.88, 587.33, 739.99, 880, 1174.7];
    notes.forEach((freq, index) => {
      tone(ac, freq, ac.currentTime + index * 0.055, 0.24, 0.06, "triangle");
    });
  } catch {
    /* audio is optional */
  }
}

export function playWin(muted: boolean, grand: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const notes = grand
      ? [392, 523.25, 659.25, 783.99, 987.77, 1318.5, 1568]
      : [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((freq, index) => {
      const start = ac.currentTime + index * 0.065;
      tone(ac, freq, start, grand ? 0.46 : 0.36, grand ? 0.1 : 0.075, "sine");
      tone(ac, freq * 2, start, grand ? 0.38 : 0.3, grand ? 0.045 : 0.032, "triangle");
    });
  } catch {
    /* audio is optional */
  }
}

export function playStyleWhoosh(
  muted: boolean,
  style: "warp" | "fireworks" | "lightning" | "cascade",
): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    if (style === "warp") {
      playWarp(false);
      return;
    }
    if (style === "fireworks") {
      noiseBurst(ac, now, 0.28, 0.08, 900);
      tone(ac, 520, now + 0.12, 0.22, 0.05, "triangle");
      tone(ac, 880, now + 0.28, 0.24, 0.045, "sine");
      noiseBurst(ac, now + 0.42, 0.22, 0.07, 1400);
      return;
    }
    if (style === "lightning") {
      noiseBurst(ac, now, 0.16, 0.1, 2200);
      tone(ac, 180, now, 0.18, 0.07, "sawtooth");
      tone(ac, 1480, now + 0.08, 0.16, 0.05, "square");
      noiseBurst(ac, now + 0.22, 0.18, 0.08, 1800);
      return;
    }
    playCoinCascade(false);
    tone(ac, 330, now, 0.3, 0.05, "sine");
    tone(ac, 494, now + 0.16, 0.28, 0.045, "triangle");
  } catch {
    /* audio is optional */
  }
}

export function playStyleFanfare(
  muted: boolean,
  style: "warp" | "fireworks" | "lightning" | "cascade",
  grand: boolean,
): void {
  if (muted) return;
  try {
    if (style === "warp") {
      playWarp(false);
      playWin(false, grand);
      playCoinCascade(false);
      return;
    }
    const ac = audio();
    if (!ac) return;
    if (style === "fireworks") {
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((freq, index) => {
        tone(ac, freq, ac.currentTime + index * 0.08, 0.28, 0.07, "triangle");
      });
      playCoinCascade(false);
      return;
    }
    if (style === "lightning") {
      tone(ac, 180, ac.currentTime, 0.12, 0.08, "sawtooth");
      [659.25, 880, 1174.7, 1568].forEach((freq, index) => {
        tone(ac, freq, ac.currentTime + 0.08 + index * 0.05, 0.22, 0.06, "square");
      });
      playWin(false, grand);
      return;
    }
    playCoinCascade(false);
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, index) => {
      tone(ac, freq, ac.currentTime + index * 0.05, 0.34, grand ? 0.08 : 0.065, "sine");
    });
  } catch {
    /* audio is optional */
  }
}

export function playJackpot(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    playWin(false, true);
    playCoinCascade(false);
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq) => {
      tone(ac, freq, ac.currentTime + 0.18, 0.7, 0.05, "sine");
    });
    const chimes = [1318.5, 1568, 1760, 2093, 2637];
    chimes.forEach((freq, index) => {
      tone(ac, freq, ac.currentTime + 0.32 + index * 0.07, 0.55, 0.055, "sine");
    });
  } catch {
    /* audio is optional */
  }
}
