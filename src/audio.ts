let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio(): void {
  audio();
}

export function playTick(muted: boolean): void {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "triangle";
  osc.frequency.value = 920;
  gain.gain.value = 0.035;
  osc.connect(gain);
  gain.connect(ac.destination);
  const now = ac.currentTime;
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
  osc.start(now);
  osc.stop(now + 0.045);
}

export function playWin(muted: boolean, grand: boolean): void {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const notes = grand
    ? [392, 523.25, 659.25, 783.99, 987.77, 1318.5]
    : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, index) => {
    const osc = ac.createOscillator();
    const shimmer = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    shimmer.type = "triangle";
    osc.frequency.value = freq;
    shimmer.frequency.value = freq * 2;
    osc.connect(gain);
    shimmer.connect(gain);
    gain.connect(ac.destination);
    const start = ac.currentTime + index * 0.07;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(grand ? 0.09 : 0.07, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
    osc.start(start);
    shimmer.start(start);
    osc.stop(start + 0.36);
    shimmer.stop(start + 0.36);
  });
}
