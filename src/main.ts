// Entry point: input, the fixed-tick loop, and wiring the simulation to the view.

import { Sim } from './sim/sim';
import { Btn, Joy, View } from './render/view';
import { audioInit, audioLatencyMs, sfx } from './audio';
import { SLOW_FRAMES, SLOW_RATE, TICKS_PER_SECOND } from './data/tuning';
import '@fontsource/baloo-2/latin-800.css';

try { void document.fonts.load('800 20px "Baloo 2"'); } catch { /* falls back to the system font */ }

const cv = document.getElementById('c') as HTMLCanvasElement;
const sim = new Sim();
const buildStart = performance.now();
const view = new View(cv, sim);   // building the models takes a moment; index.html shows "Loading" until this returns
view.stats.loadMs = Math.round(performance.now() - buildStart);
document.getElementById('loading')?.remove();
const TAU = Math.PI * 2;

/* ------------------------------ input ------------------------------ */

const keys: Record<string, boolean> = {};
let joy: Joy | null = null;
const held = new Map<number, string>();
const inB = (b: Btn, x: number, y: number, pad = 8) => Math.hypot(x - b.x, y - b.y) <= b.r + pad;

function begin() { view.title = false; view.cam.ta = view.cam.a = 0; sim.start(); freeze = slow = 0; session = { ms: 0, n: 0, slow: 0 }; }

function moveWish(): [number, number] {
  let x = 0, y = 0;
  if (joy) {
    const R = 44 * view.B.u; x = (joy.x - joy.ox) / R; y = (joy.y - joy.oy) / R;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (m < 0.18) x = y = 0;
  }
  if (keys.ArrowLeft || keys.a) x -= 1; if (keys.ArrowRight || keys.d) x += 1;
  if (keys.ArrowUp || keys.w) y -= 1; if (keys.ArrowDown || keys.s) y += 1;
  // The stick is relative to the screen: turn it by the camera angle to get a world direction.
  const c = Math.cos(view.cam.a), s = Math.sin(view.cam.a);
  return [x * c - y * s, x * s + y * c];
}

cv.addEventListener('pointerdown', e => {
  e.preventDefault(); audioInit();
  const x = e.clientX, y = e.clientY, B = view.B;
  if (view.title) { begin(); return; }
  if (sim.mode === 'win') { if (sim.modeT > 72) begin(); return; }
  if (x < 150 * B.u && y < 60 * B.u) { view.showStats = !view.showStats; return; }   // tap the hearts: device check readout
  if (inB(B.atk, x, y)) { sim.attack(); return; }
  if (inB(B.shd, x, y)) { sim.shieldDown(); held.set(e.pointerId, 'shd'); return; }
  for (let i = 0; i < 5; i++) if (inB(B.el[i], x, y, 3)) { sim.setEl(i); return; }
  if (inB(B.camL, x, y, 4)) { view.cam.ta -= TAU / 8; return; }
  if (inB(B.camR, x, y, 4)) { view.cam.ta += TAU / 8; return; }
  if (inB(B.hero, x, y, 4)) { view.girl = !view.girl; sfx('el'); return; }
  // The joystick never starts within 16 points of an element icon, so a near miss is not a move.
  if (B.el.some(b => inB(b, x, y, 16))) return;
  if (!joy) joy = { id: e.pointerId, ox: x, oy: y, x, y };
});
cv.addEventListener('pointermove', e => { if (joy && joy.id === e.pointerId) { joy.x = e.clientX; joy.y = e.clientY; } });
function pointerUp(e: PointerEvent) {
  if (joy && joy.id === e.pointerId) joy = null;
  if (held.get(e.pointerId) === 'shd') sim.shieldUp();
  held.delete(e.pointerId);
}
cv.addEventListener('pointerup', pointerUp);
cv.addEventListener('pointercancel', pointerUp);
cv.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.repeat) return; audioInit();
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys[k] = true;
  if (view.title || (sim.mode === 'win' && sim.modeT > 72)) { if (k === 'Enter' || k === ' ') begin(); return; }
  if (k === 'j' || k === ' ') sim.attack();
  if (k === 'k' || k === 'Shift') sim.shieldDown();
  if (k >= '1' && k <= '5') sim.setEl(+k - 1);
  if (k === 'q') view.cam.ta -= TAU / 8;
  if (k === 'e') view.cam.ta += TAU / 8;
  if (k === 'h') view.girl = !view.girl;
});
addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys[k] = false;
  if (k === 'k' || k === 'Shift') sim.shieldUp();
});
addEventListener('resize', () => view.layout());
// Never let the game run on while the app is in the background.
document.addEventListener('visibilitychange', () => { last = 0; });

/* ------------------------------ loop ------------------------------ */

const STEP = 1 / TICKS_PER_SECOND;
let last = 0, acc = 0, freeze = 0, slow = 0, paused = false;

function advance(real: number) {
  // A parry freezes the picture, then lets the world catch up in slow motion.
  // Only the clock changes: the rules still advance in whole ticks.
  let dt = real;
  if (!view.title) {
    if (freeze <= 0 && slow > 0) { slow -= real * TICKS_PER_SECOND; dt = real * SLOW_RATE; }
    acc += dt;
    for (let n = 0; acc >= STEP && n < 5; n++) {
      acc -= STEP;
      if (freeze > 0) { freeze--; continue; }              // hit-stop: hold the frame
      const [mx, my] = moveWish(); sim.setMove(mx, my);
      sim.tick();
      for (const e of sim.events) { if (e.type === 'stop') freeze = Math.max(freeze, e.ticks); else if (e.type === 'slow') slow = SLOW_FRAMES; }
    }
    if (acc > STEP) acc = 0;
  }
  view.consume(sim.events); sim.events.length = 0;
  view.update(dt, real);
}
// Device check: frame rate over the last two seconds, the slowest frame in that time, and reported sound delay.
const frameTimes: number[] = [];
let session = { ms: 0, n: 0, slow: 0 };        // the whole game so far, so one screenshot after a win tells the story
function measure(rawMs: number) {
  frameTimes.push(rawMs); if (frameTimes.length > 120) frameTimes.shift();
  const total = frameTimes.reduce((a, b) => a + b, 0);
  view.stats.fps = Math.round((1000 * frameTimes.length) / total);
  view.stats.lowFps = Math.round(1000 / Math.max(...frameTimes));
  if (!view.title && rawMs < 500) { session.ms += rawMs; session.n++; if (rawMs > 1000 / 45) session.slow++; }
  view.stats.average = session.n ? Math.round((1000 * session.n) / session.ms) : 0;
  view.stats.slowShare = session.n ? (100 * session.slow) / session.n : 0;
  view.stats.soundMs = audioLatencyMs();
}
function frame(now: number) {
  if (paused) return;
  if (last) measure(now - last);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : STEP; last = now;
  advance(dt); view.render(joy);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hook for automated browser checks.
(window as unknown as Record<string, unknown>).EK = {
  sim, view, begin,
  /** Stop the live loop, so a test can draw only the frames it wants. */
  pause() { paused = true; },
  step(ticks: number) { for (let i = 0; i < ticks; i++) advance(STEP); view.render(joy); },
};
