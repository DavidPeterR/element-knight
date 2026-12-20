// Everything drawn: the world into a low-resolution buffer (scaled up with
// hard pixels), then the interface at full resolution. The view only READS
// the simulation; it owns presentation-only state such as sparks and words.

import { ELEMENTS, beats } from '../data/elements';
import { SOLIDS } from '../data/monsters';
import * as T from '../data/tuning';
import { GameEvent, Monster, Sim, Tone, angDiff } from '../sim/sim';
import { sfx } from '../audio';
import { Bakes, GolemPose, ImpPose, KnightPose, bakeAll } from './models';
import { Baked, DIRS, PITCH, TAU, hash, shade } from './stack';

const FONT = '"Press Start 2P",monospace';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const TONES: Record<Tone, string> = { gold: '#ffe45a', white: '#ffffff', grey: '#cfd8e3', red: '#ff7b7b', green: '#9dff8a' };
const K = 3;                         // buffer pixels per world unit: the art is drawn finer than the rules
const U = 2;                         // size of one "chunky" pixel for markers drawn straight into the buffer
const FP = Math.round(420 * K);      // floor image size in pixels

export interface Btn { x: number; y: number; r: number }
export interface Layout { u: number; atk: Btn; shd: Btn; el: Btn[]; camL: Btn; camR: Btn; hero: Btn }
export interface Joy { id: number; ox: number; oy: number; x: number; y: number }

interface Prop { x: number; y: number; r: number; solid: boolean; a: number; b: Baked }
interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; col: string }
interface Ring { x: number; y: number; col: string; r: number; vr: number; life: number; t: number }
interface Word { x: number; y: number; h: number; txt: string; col: string; t: number; life: number }
/** Free animation: squash, stretch and lean applied to a baked sprite about its feet. */
interface Fx { sx: number; sy: number; sh: number }
interface Pulse { x: number; y: number; tx: number; ty: number; col: string; t: number }

export class View {
  private ctx: CanvasRenderingContext2D;
  private gbuf = document.createElement('canvas');
  private g = this.gbuf.getContext('2d')!;
  private bk: Bakes = bakeAll();
  private floor = this.makeFloor();
  private props: Prop[] = [];
  private sparks: Spark[] = [];
  private rings: Ring[] = [];
  private words: Word[] = [];
  private pulses: Pulse[] = [];
  private banner: { t: number; title: string; tip: string } | null = null;
  private shake = 0; private shx = 0; private shy = 0;
  private time = 0;
  private heroA = -Math.PI / 2;                      // the facing actually drawn: eases towards the hero's real facing
  private white = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private lastPos = new Map<number, { x: number; y: number; still: number }>();

  W = 0; H = 0; private DPR = 1; private S = 3; private LW = 0; private LH = 0; private CX = 0; private CY = 0;
  B!: Layout;
  cam = { x: 0, y: 20, a: 0, ta: 0 };
  title = true;
  girl = false;
  /** Device check readout, toggled by tapping the hearts. */
  showStats = false;
  stats: { fps: number; lowFps: number; soundMs: number | null; loadMs: number } = { fps: 0, lowFps: 0, soundMs: null, loadMs: 0 };

  constructor(private cv: HTMLCanvasElement, private sim: Sim) {
    this.ctx = cv.getContext('2d')!;
    SOLIDS.forEach((s, i) => this.props.push({ x: s.x, y: s.y, r: s.r, solid: true, a: i * 1.3,
      b: s.kind === 'tree' ? this.bk.trees[i % 3] : s.kind === 'rock' ? this.bk.rock : this.bk.crystal }));
    for (let i = 0; i < 22; i++) {
      const a = (i * TAU) / 22 + 0.1, rad = T.ARENA + 20 + (hash(i, 3, 1) % 16);
      this.props.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad, r: 0, solid: false, a: i * 0.9, b: this.bk.trees[hash(i, 5, 2) % 4] });
    }
    this.layout();
  }

  // The floor is flagstones in muted olive tones. The brightest colours are
  // kept for the hero, monsters, element icons and attack markers. (Bible, section 3.)
  private makeFloor(): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = c.height = FP;
    const x = c.getContext('2d')!, R = T.ARENA * K, TS = 48, mid = FP / 2;
    x.fillStyle = '#34502e'; x.fillRect(0, 0, FP, FP);                       // forest floor beyond the arena
    for (let j = 0; j < FP; j += 5) for (let i = 0; i < FP; i += 5) {
      const k = hash(i, j, 1) % 11;
      if (k === 0) { x.fillStyle = '#3f6037'; x.fillRect(i, j, 3, 3); }
      else if (k === 1) { x.fillStyle = '#2a4425'; x.fillRect(i, j, 4, 2); }
      else if (k === 2 && hash(i, j, 5) % 4 === 0) { x.fillStyle = '#4c7040'; x.fillRect(i, j, 1, 5); x.fillRect(i + 2, j + 1, 1, 4); }
    }
    for (let j = -1; j * TS < FP; j++) for (let i = -1; i * TS < FP; i++) {
      const x0 = i * TS + (j & 1) * (TS / 2), y0 = j * TS, r = Math.hypot(x0 + TS / 2 - mid, y0 + TS / 2 - mid);
      if (r > R + 12) continue;
      const hsh = hash(i, j, 9), edge = r > R - 28;
      const base = edge ? ['#70767f', '#666c75', '#7a8089'][hsh % 3] : ['#6c7a50', '#657348', '#738158', '#5f6d45'][hsh % 4];
      x.fillStyle = edge ? '#454a52' : '#48573a'; x.fillRect(x0, y0, TS, TS);                  // mortar
      x.fillStyle = base; x.fillRect(x0 + 2, y0 + 2, TS - 4, TS - 4);
      x.fillStyle = shade(base, 1.12); x.fillRect(x0 + 2, y0 + 2, TS - 4, 2); x.fillRect(x0 + 2, y0 + 2, 2, TS - 4);
      x.fillStyle = shade(base, 0.84); x.fillRect(x0 + 2, y0 + TS - 4, TS - 4, 2); x.fillRect(x0 + TS - 4, y0 + 2, 2, TS - 4);
      for (let k = 0; k < 14; k++) {                                              // fine stone grain
        const gx = x0 + 4 + (hash(i * 31 + k, j, 3) % (TS - 9)), gy = y0 + 4 + (hash(i, j * 17 + k, 4) % (TS - 9));
        x.fillStyle = shade(base, k % 3 ? 0.92 : 1.08); x.fillRect(gx, gy, 2, 1);
      }
      if (hsh % 6 === 0) { x.fillStyle = shade(base, 0.66); for (let k = 0; k < 18; k++) x.fillRect(x0 + 9 + k, y0 + 9 + ((k * 3) >> 1) - (k > 9 ? 4 : 0), 1, 3); }   // crack
      if (hsh % 7 === 3) { x.fillStyle = shade(base, 0.9); x.fillRect(x0 + TS - 20, y0 + 8, 10, 6); x.fillRect(x0 + TS - 16, y0 + 14, 8, 3); }                         // worn patch
      if (!edge && hsh % 4 === 1) { x.fillStyle = '#86a352'; for (let k = 0; k < 5; k++) x.fillRect(x0 + 5 + k * 2, y0 + TS - 9 - (k & 1) * 2 - (k === 2 ? 2 : 0), 1, 6); } // grass tuft
    }
    x.strokeStyle = '#a9a384'; x.lineWidth = 3; x.beginPath(); x.arc(mid, mid, 26 * K, 0, TAU); x.stroke();
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 5;
      x.fillStyle = '#2b3524'; x.fillRect(Math.round(mid + Math.cos(a) * 26 * K) - 9, Math.round(mid + Math.sin(a) * 26 * K) - 9, 18, 18);
      x.fillStyle = shade(ELEMENTS[k].c, 0.78); x.fillRect(Math.round(mid + Math.cos(a) * 26 * K) - 7, Math.round(mid + Math.sin(a) * 26 * K) - 7, 14, 14);
    }
    return c;
  }

  layout() {
    const W = (this.W = innerWidth), H = (this.H = innerHeight);
    this.DPR = Math.min(2, devicePixelRatio || 1);
    this.cv.width = Math.round(W * this.DPR); this.cv.height = Math.round(H * this.DPR);
    this.S = Math.max(1, Math.round(Math.min(W, H) / 380));
    this.LW = Math.ceil(W / this.S); this.LH = Math.ceil(H / this.S);
    this.gbuf.width = this.LW; this.gbuf.height = this.LH;
    const portrait = H > W, u = clamp(Math.min(W, H) / 390, 0.8, 1.3);
    this.CX = Math.floor(this.LW / 2); this.CY = Math.floor(this.LH * (portrait ? 0.4 : 0.47));
    const gap = 46 * u, ex = W / 2 - 2 * gap, ey = portrait ? H - 176 * u : H - 36 * u;
    this.B = {
      u,
      atk: { x: W - 58 * u, y: H - 84 * u, r: 40 * u },
      shd: { x: W - 142 * u, y: H - 56 * u, r: 34 * u },
      el: [0, 1, 2, 3, 4].map(i => ({ x: ex + i * gap, y: ey, r: 19 * u })),
      camR: { x: W - 30 * u, y: 28 * u, r: 18 * u },
      camL: { x: W - 74 * u, y: 28 * u, r: 18 * u },
      hero: { x: W - 122 * u, y: 28 * u, r: 20 * u },
    };
  }

  /* ------------------------------ events from the simulation ------------------------------ */

  consume(events: GameEvent[]) {
    for (const e of events) {
      if (e.type === 'sfx') sfx(e.name);
      else if (e.type === 'say') this.words.push({ x: e.x, y: e.y, h: e.h, txt: e.text, col: TONES[e.tone], t: 0, life: e.long ? 1.3 : 0.9 });
      else if (e.type === 'shake') this.shake = Math.max(this.shake, Math.min(e.amount, 6));
      else if (e.type === 'banner') this.banner = { t: 0, title: e.title, tip: e.tip };
      else if (e.type === 'ring') this.rings.push({ x: e.x, y: e.y, col: e.white ? '#ffffff' : ELEMENTS[e.el].l, r: e.r0, vr: e.vr, life: e.life, t: 0 });
      else if (e.type === 'pulse') this.pulses.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, col: ELEMENTS[e.el].l, t: 0 });
      else if (e.type === 'puff') {
        const col = e.light ? ELEMENTS[e.el].l : ELEMENTS[e.el].c;
        for (let i = 0; i < e.n && this.sparks.length < 60; i++) {
          const a = Math.random() * TAU, v = (0.4 + Math.random() * 0.6) * e.speed;
          this.sparks.push({ x: e.x, y: e.y, z: 4 + Math.random() * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 20 + Math.random() * 40, life: 0.5 + Math.random() * 0.4, col });
        }
      }
    }
  }

  update(dt: number) {
    const h = this.sim.hero, cam = this.cam;
    this.time += dt; this.shake = Math.max(0, this.shake - dt * 20);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.6) this.banner = null; }
    this.heroA += clamp(angDiff(h.a, this.heroA), -dt * 14, dt * 14);   // turn through the in-between directions
    if (this.title) cam.ta += dt * 0.35;
    cam.a += (cam.ta - cam.a) * Math.min(1, dt * 8);
    cam.x += (h.x - cam.x) * Math.min(1, dt * 6); cam.y += (h.y - cam.y) * Math.min(1, dt * 6);
    for (const p of this.sparks) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 160 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.4; } }
    this.sparks = this.sparks.filter(p => p.life > 0);
    for (const r of this.rings) { r.t += dt; r.r += r.vr * dt; }
    this.rings = this.rings.filter(r => r.t < r.life);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter(w => w.t < w.life);
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter(p => p.t < 0.3);
  }

  /** True when a shield tap right now would parry, and the coach should say so. */
  private cue(): boolean {
    if (this.sim.mode !== 'play' || T.CUE_MODE === 'off') return false;
    const th = this.sim.threat();
    if (!th || th.ticks > T.PARRY) return false;
    return T.CUE_MODE === 'always' || this.sim.parries[th.kind] < T.CUE_LESSONS;
  }

  /* ------------------------------ world ------------------------------ */

  private w2s(x: number, y: number): [number, number] {
    const cam = this.cam, dx = x - cam.x, dy = y - cam.y, c = Math.cos(-cam.a), s = Math.sin(-cam.a);
    return [this.CX + this.shx + (dx * c - dy * s) * K, this.CY + this.shy + (dx * s + dy * c) * K * PITCH];
  }
  /** A white silhouette of a frame, for the flash when something is hit. Made on first use. */
  private whiteOf(f: HTMLCanvasElement): HTMLCanvasElement {
    let w = this.white.get(f);
    if (!w) {
      w = document.createElement('canvas'); w.width = f.width; w.height = f.height;
      const x = w.getContext('2d')!;
      x.drawImage(f, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, f.width, f.height);
      this.white.set(f, w);
    }
    return w;
  }
  private stack(b: Baked, sx: number, sy: number, a: number, lift = 0, fx?: Fx, flash = false) {
    const g = this.g, i = ((Math.round((a - this.cam.a) / (TAU / DIRS)) % DIRS) + DIRS) % DIRS;
    const f = flash ? this.whiteOf(b.frames[i]) : b.frames[i];
    if (!fx) { g.drawImage(f, Math.round(sx - b.ax * b.sc), Math.round(sy - b.ay * b.sc - lift), f.width * b.sc, f.height * b.sc); return; }
    // scale and shear about the point where the feet touch the ground
    g.save(); g.translate(Math.round(sx), Math.round(sy)); g.transform(fx.sx, 0, fx.sh, fx.sy, 0, 0);
    g.drawImage(f, -b.ax * b.sc, -b.ay * b.sc - lift, f.width * b.sc, f.height * b.sc);
    g.restore();
  }
  private ground(x: number, y: number, r: number, col: string, lw: number, fill = false) {
    const g = this.g, [sx, sy] = this.w2s(x, y);
    g.beginPath(); g.ellipse(sx, sy, Math.max(0.5, r * K), Math.max(0.5, r * K * PITCH), 0, 0, TAU);
    if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = (lw || 1) * U; g.stroke(); }
  }

  private drawWorld(cue: boolean) {
    const g = this.g, sim = this.sim, h = sim.hero, cam = this.cam;
    this.shx = this.shake ? (Math.random() - 0.5) * this.shake * 0.6 : 0;
    this.shy = this.shake ? (Math.random() - 0.5) * this.shake * 0.6 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#2c4428'; g.fillRect(0, 0, this.LW, this.LH);
    g.save(); g.translate(this.CX + this.shx, this.CY + this.shy); g.scale(1, PITCH); g.rotate(-cam.a); g.translate(-cam.x * K, -cam.y * K);
    g.drawImage(this.floor, -FP / 2, -FP / 2); g.restore();

    // ground layer: shadows, attack markers, shockwaves
    for (const p of this.props) if (p.solid) this.ground(p.x, p.y, p.r + 2, 'rgba(0,0,0,.25)', 0, true);
    for (const m of sim.monsters) {
      if (m.state !== 'spawn') this.ground(m.x, m.y, m.r + 1, 'rgba(0,0,0,.3)', 0, true);
      if (m.state === 'wind') {
        const k = clamp(1 - m.t / m.wind, 0, 1), E = ELEMENTS[m.el];
        if (m.atkKind === 'slam') { this.ground(m.x, m.y, m.r + 3, E.c, 1); this.ground(m.x, m.y, m.r + 3 + k * 26, E.l, 2); }
        else this.ground(m.x, m.y, 5 + k * 14, E.l, 1);
      }
    }
    for (const w of sim.waves) {
      const E = ELEMENTS[w.el];
      const fade = clamp(1.25 - w.r / w.max, 0.3, 1);
      g.globalAlpha = fade * 0.28; this.ground(w.x, w.y, w.r, E.c, 7);          // soft glow
      g.globalAlpha = fade; this.ground(w.x, w.y, w.r, E.c, 3);
      if (w.r > 4) this.ground(w.x, w.y, w.r - 1.5, E.l, 1);
      g.globalAlpha = 1;
    }
    for (const r of this.rings) { g.globalAlpha = 1 - r.t / r.life; this.ground(r.x, r.y, r.r, r.col, 2); g.globalAlpha = 1; }
    this.ground(h.x, h.y, 6, 'rgba(0,0,0,.3)', 0, true);
    if (!this.title) {
      if (h.wobble > 0) this.ground(h.x, h.y, 11 + Math.sin(this.time * 50) * 2, '#ff7b7b', 1);
      else if (h.shield) this.ground(h.x, h.y, 12, ELEMENTS[h.el].l, 1);
      if (cue) this.ground(h.x, h.y, 13 + Math.sin(this.time * 30) * 1.5, '#ffe45a', 2);
    }
    for (const s of sim.shots) this.ground(s.x, s.y, 3, 'rgba(0,0,0,.3)', 0, true);
    for (const p of this.pulses) {                       // the answer to a parry: a fast line along the floor
      const head = clamp(p.t / 0.12, 0, 1), tail = clamp((p.t - 0.12) / 0.18, 0, 1);
      for (let i = 0; i <= 24; i++) {
        const f = i / 24; if (f > head || f < tail) continue;
        const [sx, sy] = this.w2s(p.x + (p.tx - p.x) * f, p.y + (p.ty - p.y) * f);
        g.fillStyle = i % 2 ? p.col : '#ffffff'; g.fillRect(Math.round(sx) - U, Math.round(sy) - U, 2 * U, 2 * U);
      }
    }

    // standing things, sorted back to front
    const list: { sy: number; sx: number; draw: (sx: number, sy: number) => void }[] = [];
    for (const p of this.props) {
      const [sx, sy] = this.w2s(p.x, p.y);
      if (sx < -90 || sx > this.LW + 90 || sy < -30 || sy > this.LH + 160) continue;
      list.push({ sx, sy, draw: (x, y) => this.stack(p.b, x, y, p.a) });
    }
    for (const m of sim.monsters) { const [sx, sy] = this.w2s(m.x, m.y); list.push({ sx, sy, draw: (x, y) => this.drawMonster(m, x, y) }); }
    for (const s of sim.shots) { const [sx, sy] = this.w2s(s.x, s.y); list.push({ sx, sy, draw: (x, y) => this.stack(this.bk.orb[s.el], x, y, this.time * 6, 22) }); }
    { const [sx, sy] = this.w2s(h.x, h.y); list.push({ sx, sy, draw: (x, y) => this.drawHero(x, y) }); }
    list.sort((a, b) => a.sy - b.sy);
    for (const it of list) it.draw(it.sx, it.sy);
    for (const p of this.sparks) { const [sx, sy] = this.w2s(p.x, p.y); g.fillStyle = p.col; g.fillRect(Math.round(sx), Math.round(sy - p.z * U), 2 * U, 2 * U); }
  }

  private drawMonster(m: Monster, sx: number, sy: number) {
    const g = this.g, sim = this.sim, time = this.time;
    // is it actually travelling? (the rules do not say, so compare with the last frame)
    // A frame can be drawn without a tick in between, so allow a few unchanged frames before calling it still.
    const prev = this.lastPos.get(m.id);
    const still = prev && Math.hypot(m.x - prev.x, m.y - prev.y) > 0.02 ? 0 : (prev ? prev.still + 1 : 9);
    const moving = still < 5;
    if (this.lastPos.size > 64) this.lastPos.clear();
    this.lastPos.set(m.id, { x: m.x, y: m.y, still });

    const fx: Fx = { sx: 1, sy: 1, sh: 0 };
    let lift = 0, jitter = 0, b: Baked;
    const ph = time * 7 + m.id * 1.7;                        // each monster keeps its own rhythm
    if (m.type === 'golem') {
      let pose: GolemPose = '';
      if (m.state === 'wind') pose = '_attack';
      else if (m.state === 'chase' && moving) {              // a heavy waddle: hop, rock, land
        pose = Math.sin(ph) > 0 ? '_walk1' : '_walk2';
        const hop = Math.abs(Math.sin(ph));
        lift = hop * 3 * U; fx.sh = Math.sin(ph) * 0.06; fx.sy = 0.95 + hop * 0.07; fx.sx = 1.04 - hop * 0.05;
      } else fx.sy = 1 + Math.sin(time * 2.2 + m.id) * 0.015;  // breathing
      b = this.bk.golem.get(m.el, pose);
    } else if (m.type === 'imp') {
      const flap = Math.floor(time * 11 + m.id) % 4;         // wings: level, up, level, down
      const pose: ImpPose = m.state === 'wind' ? '_attack' : flap === 1 ? '_up' : flap === 3 ? '_down' : '';
      lift = (Math.sin(time * 4 + m.id) * 2 + (flap === 3 ? 1 : 0)) * U;
      if (moving) fx.sh = Math.sin(time * 3 + m.id) * 0.05;
      b = this.bk.imp.get(m.el, pose);
    } else {
      b = this.bk.boss[m.state === 'wind' ? 1 : 0];
      fx.sh = Math.sin(time * 1.5) * 0.035;                  // the crown sways
      fx.sy = 1 + Math.sin(time * 2) * 0.012;
      if (moving) lift = Math.abs(Math.sin(time * 4.4)) * 2 * U;
    }
    if (m.state === 'wind') {
      const k = clamp(m.t / m.wind, 0, 1);
      if (m.atkKind === 'slam') { fx.sy *= 1 + 0.1 * k; fx.sx *= 1 - 0.05 * k; lift += k * 4 * U; jitter = Math.sin(time * 70) * k * 1.5; }   // rears up, trembling
      else { const pulse = 1 + 0.05 * Math.sin(k * Math.PI * 5); fx.sx *= pulse; fx.sy *= pulse; }
    } else if (m.state === 'recover' && m.atkKind === 'slam' && m.t < 12) {
      const q = 1 - m.t / 12;                                // lands hard: squash, then spring back
      fx.sy *= 1 - 0.2 * q; fx.sx *= 1 + 0.15 * q;
    } else if (m.state === 'stun') fx.sh += Math.sin(time * 16) * 0.08;   // dizzy wobble
    else if (m.state === 'spawn') {
      const k = clamp(m.t / T.SPAWN, 0, 1), grow = 0.55 + 0.45 * (1 - (1 - k) * (1 - k));
      fx.sx *= grow; fx.sy *= grow; g.globalAlpha = k;
    }
    const struck = m.blink > 10;                             // white flash for the first ticks of a hit
    if (m.blink > 0) { jitter += Math.sin(time * 90) * 2; fx.sx *= 1.06; fx.sy *= 0.94; }
    this.stack(b, sx + jitter, sy, m.a, lift, fx, struck);
    g.globalAlpha = 1;
    if (m.state === 'spawn') return;

    // markers above the head, drawn in chunky U x U pixels
    const top = Math.round(sy - b.h * b.sc - lift - 7 * U), X = Math.round(sx), hero = sim.hero;
    const r = (x: number, y: number, w: number, h: number) => g.fillRect(X + x * U, top + y * U, w * U, h * U);
    if (m.state === 'stun') for (let k = 0; k < 3; k++) { const a = time * 7 + k * 2.09; g.fillStyle = '#ffe45a'; r(Math.round(Math.cos(a) * 7), Math.round(5 + Math.sin(a) * 2), 2, 2); }
    g.fillStyle = '#0b141b'; r(-3, -3, 7, 7); g.fillStyle = ELEMENTS[m.el].c; r(-2, -2, 5, 5);
    if (sim.beaten[m.el] < T.ARROW_LESSONS) {              // advice arrows stop once he has learned this element
      if (beats(hero.el, m.el)) { g.fillStyle = '#ffe45a'; r(6, -3, 1, 1); r(5, -2, 3, 1); r(4, -1, 5, 1); r(6, 0, 1, 3); }
      else if (beats(m.el, hero.el)) { g.fillStyle = '#ff7b7b'; r(6, -3, 1, 3); r(4, 0, 5, 1); r(5, 1, 3, 1); r(6, 2, 1, 1); }
    }
    if (m.type !== 'boss' && m.hp < m.max) { g.fillStyle = '#0b141b'; r(-8, -7, 16, 3); g.fillStyle = '#ff5a5a'; r(-7, -6, Math.max(1, Math.round((14 * m.hp) / m.max)), 1); }
  }

  private drawHero(sx: number, sy: number) {
    const g = this.g, sim = this.sim, h = sim.hero, time = this.time;
    const down = sim.mode === 'down', hurt = down || h.inv > T.INVINCIBLE - 24;
    if (h.inv > 0 && !hurt && Math.floor(time * 20) % 2) return;       // blink while invincible
    const face = down ? h.a + sim.modeT * 0.15 : this.heroA;
    const dirX = Math.cos(face - this.cam.a), dirY = Math.sin(face - this.cam.a);   // facing, on screen
    const fx: Fx = { sx: 1, sy: 1, sh: 0 };
    let pose: KnightPose = 'stand', lift = 0, ox = 0, oy = 0;

    if (hurt) {
      pose = 'hurt';
      if (!down) { ox = Math.sin(time * 80) * 2; fx.sx = 1.06; fx.sy = 0.94; }
    } else if (h.atk > 0) {
      // three frames: wind-up, slash, follow-through, with a lunge and a stretch
      const k = 1 - h.atk / T.SWING_ACTIVE;
      pose = k < 0.22 ? 'swing0' : k < 0.62 ? 'swing' : 'swing2';
      const reach = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 5;
      ox = dirX * reach; oy = dirY * reach * PITCH;
      fx.sy = 1 + 0.07 * Math.sin(k * Math.PI); fx.sx = 1 - 0.04 * Math.sin(k * Math.PI);
      fx.sh = -dirX * 0.1 * Math.sin(k * Math.PI);
    } else if (h.shield || h.grace > 0) {
      pose = 'shield';
      fx.sy = 0.97; fx.sx = 1.03;                                      // braced
      if (h.moving) lift = Math.abs(Math.sin(h.walk * 0.11)) * 1;
    } else if (h.moving) {
      // eight-phase walk from five sculpts, plus bob and a lean into the direction of travel
      const cycle = ['stand', 'step_h', 'step', 'step_h', 'stand', 'step2_h', 'step2', 'step2_h'] as const;
      pose = cycle[Math.floor(h.walk / 3.5) % 8];
      lift = Math.abs(Math.sin((h.walk / 14) * Math.PI)) * 2;
      fx.sh = -dirX * 0.09;
      fx.sy = 1 + 0.02 * Math.sin((h.walk / 7) * Math.PI);
    } else fx.sy = 1 + Math.sin(time * 2.6) * 0.012;                    // breathing

    const b = this.bk.knight[this.girl ? 1 : 0].get(h.el, pose);
    this.stack(b, sx + ox, sy + oy, face, lift, fx, h.inv > T.INVINCIBLE - 5);
    if (h.atk > 0) {                                       // sword slash arc
      const k = 1 - h.atk / T.SWING_ACTIVE;
      for (let i = 0; i < 13; i++) {
        const f = i / 12; if (f > k + 0.25) break;
        const a = h.a - 1.2 + f * 2.4, [ax, ay] = this.w2s(h.x + Math.cos(a) * 16, h.y + Math.sin(a) * 16);
        g.fillStyle = i % 2 ? ELEMENTS[h.el].l : '#ffffff'; g.fillRect(Math.round(ax) - 2, Math.round(ay) - 30, 5, 5);
      }
    }
  }

  /* ------------------------------ interface ------------------------------ */

  private txt(s: string, x: number, y: number, size: number, col = '#fff', align: CanvasTextAlign = 'center') {
    const c = this.ctx;
    c.font = Math.round(size) + 'px ' + FONT; c.textAlign = align; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = Math.max(3, size * 0.4); c.strokeStyle = '#0b141b'; c.strokeText(s, x, y);
    c.fillStyle = col; c.fillText(s, x, y);
  }
  private fit(s: string, x: number, y: number, size: number, col: string, maxW: number) {
    this.ctx.font = Math.round(size) + 'px ' + FONT;
    const w = this.ctx.measureText(s).width; if (w > maxW) size = (size * maxW) / w;
    this.txt(s, x, y, size, col);
  }
  private icon(el: number, x: number, y: number, r: number, on: boolean) {
    const c = this.ctx, E = ELEMENTS[el];
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = on ? '#f4f7fb' : 'rgba(11,20,27,.78)'; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.14); c.strokeStyle = on ? '#ffe45a' : E.c; c.stroke();
    c.fillStyle = on ? E.d : E.c; c.strokeStyle = on ? E.d : E.c; c.beginPath();
    if (el === 0) { c.moveTo(x, y - r * 0.62); c.quadraticCurveTo(x + r * 0.75, y + r * 0.2, x, y + r * 0.58); c.quadraticCurveTo(x - r * 0.75, y + r * 0.2, x, y - r * 0.62); c.fill(); }
    else if (el === 1) { c.moveTo(x - r * 0.05, y - r * 0.68); c.quadraticCurveTo(x + r * 0.8, y, x + r * 0.3, y + r * 0.55); c.quadraticCurveTo(x, y + r * 0.72, x - r * 0.3, y + r * 0.55); c.quadraticCurveTo(x - r * 0.75, y + r * 0.05, x - r * 0.3, y - r * 0.25); c.quadraticCurveTo(x - r * 0.1, y, x - r * 0.05, y - r * 0.68); c.fill(); }
    else if (el === 2) { for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; c.lineTo(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58); } c.closePath(); c.fill(); c.beginPath(); c.arc(x, y, r * 0.2, 0, TAU); c.fillStyle = on ? '#f4f7fb' : '#0b141b'; c.fill(); }
    else if (el === 3) { c.moveTo(x - r * 0.62, y + r * 0.42); c.lineTo(x - r * 0.1, y - r * 0.55); c.lineTo(x + r * 0.18, y - r * 0.05); c.lineTo(x + r * 0.36, y - r * 0.3); c.lineTo(x + r * 0.66, y + r * 0.42); c.closePath(); c.fill(); }
    else { c.lineWidth = r * 0.17; c.lineCap = 'round'; for (let i = -1; i <= 1; i++) { const yy = y + i * r * 0.32, w = r * (i === 0 ? 0.6 : 0.42); c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w / 2, yy - r * 0.22, x, yy); c.quadraticCurveTo(x + w / 2, yy + r * 0.22, x + w, yy); c.stroke(); } c.lineCap = 'butt'; }
  }
  private roundBtn(b: Btn, fill: string, stroke: string) {
    const c = this.ctx;
    c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = 2.5; c.strokeStyle = stroke; c.stroke();
  }
  private heart(x: number, y: number, s: number, full: boolean) {
    const c = this.ctx;
    c.fillStyle = full ? '#ff4d5e' : 'rgba(11,20,27,.7)'; c.strokeStyle = '#0b141b'; c.lineWidth = 2; c.beginPath();
    c.moveTo(x, y + s * 0.42); c.bezierCurveTo(x - s * 0.75, y - s * 0.05, x - s * 0.42, y - s * 0.62, x, y - s * 0.22);
    c.bezierCurveTo(x + s * 0.42, y - s * 0.62, x + s * 0.75, y - s * 0.05, x, y + s * 0.42); c.fill(); c.stroke();
  }

  private drawUI(joy: Joy | null, cue: boolean) {
    const c = this.ctx, sim = this.sim, h = sim.hero, B = this.B, u = B.u, W = this.W, H = this.H, S = this.S;
    for (const w of this.words) {
      const [sx, sy] = this.w2s(w.x, w.y);
      c.globalAlpha = clamp((w.life - w.t) * 4, 0, 1);
      this.txt(w.txt, sx * S, (sy - w.h * K * 0.78) * S - w.t * 26 * u, 10 * u, w.col);
      c.globalAlpha = 1;
    }
    if (this.title) { this.drawTitle(); return; }

    for (let i = 0; i < h.max; i++) this.heart(20 * u + i * 21 * u, 22 * u, 17 * u, i < h.hp);
    for (let i = 0; i < T.HERO_PIPS; i++) {                                 // shield pips
      const px = 17 * u + i * 15 * u, py = 36 * u, w2 = 5.5 * u;
      c.fillStyle = i < h.stam ? '#c9d3df' : 'rgba(11,20,27,.7)'; c.strokeStyle = '#0b141b'; c.lineWidth = 2; c.beginPath();
      c.moveTo(px - w2, py); c.lineTo(px + w2, py); c.lineTo(px + w2, py + 5 * u); c.quadraticCurveTo(px + w2, py + 10 * u, px, py + 12 * u); c.quadraticCurveTo(px - w2, py + 10 * u, px - w2, py + 5 * u); c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = 'rgba(11,20,27,.55)'; c.strokeStyle = '#5d6b78'; c.lineWidth = 1.5; c.beginPath(); c.rect(6 * u, 54 * u, 146 * u, 22 * u); c.fill(); c.stroke();
    for (let i = 0; i < 6; i++) {
      const x = 18 * u + i * 24 * u, y = 65 * u;
      this.icon(i % 5, x, y, 8 * u, i % 5 === h.el);
      if (i < 5) this.txt('>', x + 12 * u, y + u, 7 * u, '#ffe45a');
    }
    this.txt('BEATS', 8 * u, 84 * u, 6 * u, '#cfe3ee', 'left');

    const boss = sim.monsters.find(m => m.type === 'boss');
    if (boss) {
      const bw = Math.min(W * 0.7, 300 * u), bx = W / 2 - bw / 2, by = (H > W ? 112 : 30) * u;
      this.txt('ELDER TREANT', W / 2, by - 11 * u, 8 * u, '#c9e58a');
      c.fillStyle = '#0b141b'; c.fillRect(bx - 3, by - 3, bw + 6, 10 * u + 6);
      c.fillStyle = '#7bd94a'; c.fillRect(bx, by, bw * clamp(boss.hp / boss.max, 0, 1), 10 * u);
    }

    this.roundBtn(B.hero, 'rgba(11,20,27,.7)', '#cfe3ee'); this.txt(this.girl ? 'GIRL' : 'BOY', B.hero.x, B.hero.y + u, 6 * u);
    for (const [b, dir] of [[B.camL, -1], [B.camR, 1]] as [Btn, number][]) {
      this.roundBtn(b, 'rgba(11,20,27,.7)', '#cfe3ee');
      const a0 = dir < 0 ? -2.6 : -0.54;
      c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, b.r * 0.48, a0, a0 + 3.5); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x + Math.cos(a0) * b.r * 0.48, b.y + Math.sin(a0) * b.r * 0.48, b.r * 0.2, 0, TAU); c.fill();
    }
    this.txt('TURN', (B.camL.x + B.camR.x) / 2, B.camL.y + B.camL.r + 9 * u, 6 * u, '#cfe3ee');

    for (let i = 0; i < 5; i++) this.icon(i, B.el[i].x, B.el[i].y, B.el[i].r, i === h.el);

    this.roundBtn(B.atk, h.cd > 0 ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.16)', ELEMENTS[h.el].c);
    c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(B.atk.x - 13 * u, B.atk.y + 9 * u); c.lineTo(B.atk.x + 14 * u, B.atk.y - 18 * u); c.stroke();
    c.lineWidth = 4 * u; c.beginPath(); c.moveTo(B.atk.x - 14 * u, B.atk.y - 2 * u); c.lineTo(B.atk.x - 2 * u, B.atk.y + 10 * u); c.stroke(); c.lineCap = 'butt';
    this.txt('SWORD', B.atk.x, B.atk.y + 24 * u, 6 * u);

    const wob = h.wobble > 0;
    this.roundBtn(B.shd, wob ? 'rgba(255,123,123,.35)' : h.shield ? 'rgba(143,211,255,.5)' : cue ? 'rgba(255,228,90,.45)' : 'rgba(255,255,255,.16)', wob ? '#ff7b7b' : cue ? '#ffe45a' : '#8fd3ff');
    const sx = B.shd.x + (wob ? Math.sin(this.time * 50) * 3 * u : 0), sy = B.shd.y - 5 * u, sw = 11 * u;
    c.fillStyle = '#fff'; c.beginPath();
    c.moveTo(sx - sw, sy - 10 * u); c.lineTo(sx + sw, sy - 10 * u); c.lineTo(sx + sw, sy + 2 * u); c.quadraticCurveTo(sx + sw, sy + 12 * u, sx, sy + 16 * u); c.quadraticCurveTo(sx - sw, sy + 12 * u, sx - sw, sy + 2 * u); c.closePath(); c.fill();
    this.txt('SHIELD', B.shd.x, B.shd.y + 21 * u, 6 * u);

    if (joy) {
      const R = 44 * u; let dx = joy.x - joy.ox, dy = joy.y - joy.oy; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; }
      c.beginPath(); c.arc(joy.ox, joy.oy, R, 0, TAU); c.fillStyle = 'rgba(255,255,255,.10)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.arc(joy.ox + dx, joy.oy + dy, 20 * u, 0, TAU); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill();
    }

    if (this.showStats) {
      const st = this.stats, lines = [
        `FRAMES ${st.fps} PER SECOND, WORST ${st.lowFps}`,
        `SOUND DELAY ${st.soundMs === null ? '?' : st.soundMs + ' MS'} (REPORTED)`,
        `LOAD ${(st.loadMs / 1000).toFixed(1)} S  SCREEN ${this.LW} X ${this.LH} X${S}`,
      ];
      c.fillStyle = 'rgba(11,20,27,.8)'; c.fillRect(4 * u, 92 * u, 236 * u, 44 * u);
      lines.forEach((l, i) => this.txt(l, 10 * u, 102 * u + i * 13 * u, 6.5 * u, i === 0 && st.lowFps < 45 ? '#ff9a9a' : '#ffffff', 'left'));
    }
    if (this.banner && sim.mode === 'play') {
      c.globalAlpha = clamp(Math.min(this.banner.t * 4, (2.6 - this.banner.t) * 3), 0, 1);
      this.fit(this.banner.title, W / 2, H * 0.2, 22 * u, '#ffe45a', W * 0.86);
      this.fit(this.banner.tip, W / 2, H * 0.2 + 28 * u, 10 * u, '#ffffff', W * 0.9);
      c.globalAlpha = 1;
    }
    if (sim.mode === 'down') this.fit('OOPS! ONE MORE GO…', W / 2, H * 0.24, 14 * u, '#ff9a9a', W * 0.9);
    if (sim.mode === 'win') {
      c.fillStyle = 'rgba(11,20,27,.55)'; c.fillRect(0, 0, W, H);
      this.fit('YOU WIN!', W / 2, H * 0.3, 30 * u, '#ffe45a', W * 0.86);
      this.fit('THE ELDER TREANT IS BEATEN', W / 2, H * 0.3 + 40 * u, 9 * u, '#fff', W * 0.9);
      if (sim.modeT > 72 && Math.floor(this.time * 2) % 2) this.fit('TAP TO PLAY AGAIN', W / 2, H * 0.3 + 76 * u, 10 * u, '#9dff8a', W * 0.9);
    }
  }

  private drawTitle() {
    const c = this.ctx, u = this.B.u, W = this.W, H = this.H;
    c.fillStyle = 'rgba(11,20,27,.5)'; c.fillRect(0, 0, W, H);
    this.fit('ELEMENT KNIGHT', W / 2, H * 0.14, 24 * u, '#ffe45a', W * 0.9);
    this.fit('SPRITE-STACK PROTOTYPE', W / 2, H * 0.14 + 30 * u, 8 * u, '#cfe3ee', W * 0.9);
    const y0 = H * 0.6, lh = 20 * u, m = W * 0.92;
    for (let i = 0; i < 5; i++) { this.icon(i, W / 2 + (i - 2) * 38 * u, y0 - 34 * u, 13 * u, false); if (i < 4) this.txt('>', W / 2 + (i - 1.5) * 38 * u, y0 - 33 * u, 8 * u, '#ffe45a'); }
    this.fit('EACH ELEMENT BEATS THE NEXT ONE', W / 2, y0, 8 * u, '#fff', m);
    this.fit('LEFT THUMB: MOVE', W / 2, y0 + lh, 8 * u, '#fff', m);
    this.fit('HOLD SHIELD: BLOCK', W / 2, y0 + lh * 2, 8 * u, '#8fd3ff', m);
    this.fit('TAP SHIELD AS AN ATTACK ARRIVES: PARRY!', W / 2, y0 + lh * 3, 8 * u, '#ffe45a', m);
    this.fit('IT WORKS ANYWHERE', W / 2, y0 + lh * 4, 8 * u, '#ffe45a', m);
    if (Math.floor(this.time * 2) % 2) this.fit('TAP TO START', W / 2, y0 + lh * 5.6, 13 * u, '#9dff8a', m);
  }

  render(joy: Joy | null) {
    const cue = !this.title && this.cue();
    this.drawWorld(cue);
    const c = this.ctx;
    c.setTransform(this.DPR, 0, 0, this.DPR, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(this.gbuf, 0, 0, this.LW * this.S, this.LH * this.S);
    this.drawUI(joy, cue);
  }

}
