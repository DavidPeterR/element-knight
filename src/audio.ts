// Sound: tiny synthesised beeps, so there are no files to load and the parry
// sound lands with the tap. Browsers block sound until the first touch.

let AC: AudioContext | null = null;

export function audioInit() {
  try {
    if (!AC) AC = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (AC.state === 'suspended') void AC.resume();
  } catch { AC = null; }
}

function tone(f: number, d: number, type: OscillatorType = 'square', v = 0.05, slide = 0, delay = 0) {
  if (!AC) return;
  try {
    const t0 = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.02);
  } catch { /* sound is never worth a crash */ }
}

/** A struck bell: a few soft overtones that die away. */
function bell(f: number, d: number, v: number, delay = 0) {
  tone(f, d, 'triangle', v, 0, delay); tone(f * 2, d * 0.7, 'sine', v * 0.5, 0, delay); tone(f * 3.01, d * 0.35, 'sine', v * 0.22, 0, delay);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];   // five-note scale: any run of these sounds like a tune
/** The parry note. Each parry in a chain is one step higher; a perfect one adds the fifth and a sparkle. */
export function note(n: number, perfect: boolean) {
  const f = SCALE[Math.min(n, SCALE.length) - 1];
  tone(140, 0.12, 'triangle', 0.14, -70); bell(f, 0.55, 0.13);
  if (perfect) { bell(f * 1.5, 0.5, 0.08, 0.05); bell(f * 2, 0.7, 0.07, 0.1); }
}

const SFX: Record<string, () => void> = {
  swing: () => tone(520, 0.08, 'square', 0.035, -260),
  hit: () => tone(230, 0.09, 'square', 0.05, -90),
  sup: () => { tone(660, 0.08); tone(990, 0.12, 'square', 0.05, 0, 0.07); },
  weak: () => tone(150, 0.07, 'triangle', 0.06),
  overdrive: () => [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.6, 0.08, 0.12 + i * 0.06)),
  chainEnd: () => { bell(440, 0.3, 0.05); bell(330, 0.4, 0.05, 0.1); },
  block: () => tone(170, 0.08, 'triangle', 0.08),
  hurt: () => tone(150, 0.25, 'sawtooth', 0.06, -90),
  dead: () => tone(320, 0.2, 'square', 0.05, -240),
  el: () => tone(760, 0.05, 'square', 0.03),
  slam: () => tone(90, 0.2, 'triangle', 0.1, -40),
  shot: () => tone(420, 0.1, 'square', 0.03, 200),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.05, 0, i * 0.13)),
};

export function sfx(name: string) { SFX[name]?.(); }

/** The sound delay the browser reports for this device, in milliseconds, or null before the first touch. */
export function audioLatencyMs(): number | null {
  if (!AC) return null;
  const out = (AC as AudioContext & { outputLatency?: number }).outputLatency ?? 0;
  return Math.round(((AC.baseLatency || 0) + out) * 1000);
}
