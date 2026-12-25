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

export function playTick(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    tone(ac, 920, ac.currentTime, 0.04, 0.035, "triangle");
  } catch {
    /* audio is optional */
  }
}

export function playCrack(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime;
    const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.12), ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    noise.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    noise.start(now);
    tone(ac, 180, now, 0.09, 0.08, "square");
    tone(ac, 740, now + 0.02, 0.08, 0.05, "triangle");
  } catch {
    /* audio is optional */
  }
}

export function playFanfare(muted: boolean): void {
  if (muted) return;
  try {
    const ac = audio();
    if (!ac) return;
    const notes = [392, 493.88, 587.33, 739.99, 880];
    notes.forEach((freq, index) => {
      tone(ac, freq, ac.currentTime + index * 0.06, 0.22, 0.055, "triangle");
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
      : [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, index) => {
      const start = ac.currentTime + index * 0.07;
      tone(ac, freq, start, grand ? 0.42 : 0.34, grand ? 0.09 : 0.07, "sine");
      tone(ac, freq * 2, start, grand ? 0.36 : 0.28, grand ? 0.04 : 0.03, "triangle");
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
    const chimes = [1318.5, 1568, 1760, 2093];
    chimes.forEach((freq, index) => {
      tone(ac, freq, ac.currentTime + 0.28 + index * 0.08, 0.5, 0.06, "sine");
    });
  } catch {
    /* audio is optional */
  }
}
