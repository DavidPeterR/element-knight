// The view: owns the 3D scene, the camera and the interface. It only READS the
// simulation. Rules use (x, y) on the ground; the scene uses (x, height, y).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { note, sfx } from '../audio';
import { ELEMENTS } from '../data/elements';
import { MonsterType } from '../data/monsters';
import * as T from '../data/tuning';
import { GameEvent, Sim, Tone } from '../sim/sim';
import { Beast, makeBeast } from './beasts';
import { Fx } from './fx';
import { HeroRig } from './hero';
import { Hud, Joy, Layout, Stats, Word } from './hud';
import { clamp, ease } from './kit';
import { HAZE, World } from './world';
export type { Btn, Joy } from './hud';

const TONES: Record<Tone, string> = { gold: '#ffd84d', white: '#ffffff', grey: '#d5deeb', red: '#ff8080', green: '#c9ff9e' };
const PRETTY: Record<string, string> = { 'SUPER!': 'Super!', WEAK: 'Weak', 'PERFECT PARRY!': 'Perfect parry!', 'PARRY!': 'Parry!', GUARD: 'Guard', BLOCK: 'Block', 'OUCH!': 'Ouch!', 'WAVE CLEAR!': 'Wave clear!' };
const nice = (s: string) => PRETTY[s] ?? s.charAt(0) + s.slice(1).toLowerCase();
const FOV = 30, TILT = 0.86;                               // camera: narrow lens, about 49 degrees above the ground

export class View {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 20, 1400);
  private sun = new THREE.DirectionalLight('#ffeccb', 3.0);
  private world = new World();
  private fx = new Fx();
  private hero = new HeroRig();
  private live = new Map<number, Beast>();
  private spare: Beast[] = [];
  private leaving: Beast[] = [];
  private hud: Hud;
  private words: Word[] = [];
  private banner: { t: number; title: string; tip: string } | null = null;
  private look = { x: 0, y: 0 }; private shake = 0; private time = 0; private zoom = 1; private tilt = 0.5; private lift = 0; private step = 0; private glint = 0; private P = new THREE.Vector3(); private lastDt = 0.016;
  private punch = 0; private punchHold = 0; private punchSize = 1; private over = 0;   // the camera's push-in on a parry, and Overdrive's glow
  // picture quality steps down by itself on slower devices
  private quality = 0; private slow = 0; private settle = 0;

  W = 0; H = 0;
  B!: Layout;
  cam = { x: 0, y: 20, a: Math.PI - 0.55, ta: Math.PI - 0.55 };   // the title opens on the knight's face
  title = true; girl = false; showStats = false;
  stats: Stats = { fps: 0, lowFps: 0, soundMs: null, loadMs: 0, average: 0, slowShare: 0 };

  constructor(private cv: HTMLCanvasElement, private sim: Sim) {
    this.gl = new THREE.WebGLRenderer({ canvas: document.getElementById('gl') as HTMLCanvasElement, antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.NeutralToneMapping; this.gl.toneMappingExposure = 1.02;
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.hud = new Hud(cv);
    const s = this.scene; s.background = new THREE.Color(HAZE); s.fog = new THREE.Fog(HAZE, 420, 760);
    const pm = new THREE.PMREMGenerator(this.gl); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.42; pm.dispose();
    s.add(new THREE.HemisphereLight('#d3e9ff', '#5d7a45', 0.95), this.sun, this.sun.target, this.world.group, this.fx.group, this.hero.root);
    this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(2048, 2048); c.camera.near = 40; c.camera.far = 420; c.bias = -0.0006; c.normalBias = 0.5; c.radius = 3;
    const R = 150; c.camera.left = -R; c.camera.right = R; c.camera.top = R; c.camera.bottom = -R;
    // build the whole cast now, so nothing has to be made in the middle of a fight
    for (const t of ['golem', 'golem', 'imp', 'imp', 'boss'] as MonsterType[]) { const b = makeBeast(t); b.root.visible = true; s.add(b.root); this.spare.push(b); }
    this.layout(); this.aim(); this.gl.compile(s, this.camera);
    for (const b of this.spare) b.root.visible = false;
  }

  layout() {
    const W = (this.W = innerWidth), H = (this.H = innerHeight), dpr = Math.min(2, devicePixelRatio || 1);
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); this.hud.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.gl.setPixelRatio(Math.min(dpr, [2, 1.5, 1.1, 0.8][this.quality])); this.gl.setSize(W, H, false);
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix();
    const tall = H > W, u = clamp(Math.min(W, H) / 390, 0.8, 1.5), gap = 44 * u, ex = W / 2 - 2 * gap, ey = tall ? H - 184 * u : H - 38 * u;
    this.B = { u, atk: { x: W - 60 * u, y: H - 88 * u, r: 41 * u }, shd: { x: W - 146 * u, y: H - 56 * u, r: 35 * u }, el: [0, 1, 2, 3, 4].map(i => ({ x: ex + i * gap, y: ey, r: 19 * u })),
      camR: { x: W - 30 * u, y: 30 * u, r: 19 * u }, camL: { x: W - 76 * u, y: 30 * u, r: 19 * u }, hero: { x: W - 124 * u, y: 30 * u, r: 21 * u } };
  }

  consume(events: GameEvent[]) {
    for (const e of events) {
      if (e.type === 'sfx') sfx(e.name);
      else if (e.type === 'say' && e.count && e.count % T.CHAIN_OVERDRIVE === 0) continue;   // the Overdrive banner says it louder
      else if (e.type === 'say') this.words.push({ x: e.x, y: e.y, h: e.h, txt: nice(e.text) + (e.count && e.count > 1 ? ` ×${e.count}` : ''), col: TONES[e.tone], t: 0, life: e.long ? 1.3 : 0.9 });
      else if (e.type === 'note') note(e.n, e.perfect);
      else if (e.type === 'fold') this.fx.fold(e.x, e.y, e.r, ELEMENTS[e.el].c);
      else if (e.type === 'slow') { this.punchHold = 0.38; this.punchSize = e.perfect ? 1 : 0.7; }
      else if (e.type === 'overdrive') { sfx('overdrive'); this.banner = { t: 0.6, title: 'Overdrive!', tip: 'Every hit is super' }; }
      else if (e.type === 'chainEnd') sfx('chainEnd');
      else if (e.type === 'shake') this.shake = Math.max(this.shake, Math.min(e.amount, 7));
      else if (e.type === 'banner') this.banner = { t: 0, title: nice(e.title), tip: nice(e.tip) };
      else if (e.type === 'ring') this.fx.burst(e.x, e.y, e.white ? '#ffffff' : ELEMENTS[e.el].c, e.r0, e.vr, e.life);
      else if (e.type === 'pulse') this.fx.beam(e.x, e.y, e.tx, e.ty, ELEMENTS[e.el].l);
      else if (e.type === 'puff') { this.fx.spray(e.x, e.y, 5, e.light ? ELEMENTS[e.el].l : ELEMENTS[e.el].c, e.n, e.speed); if (e.n >= 18) this.fx.dust(e.x, e.y, 9, e.speed * 0.5, 3.4); }
    }
  }

  private aim() {
    const tall = this.H > this.W, cam = this.cam, across = Math.max(112, 118 / this.camera.aspect) * this.zoom * (1 - 0.12 * this.punch);   // world units from top to bottom of the screen
    const d = across / 2 / Math.tan((FOV * Math.PI) / 360), ux = -Math.sin(cam.a), uz = Math.cos(cam.a);             // u points down the screen, towards the viewer
    const drop = tall ? across * 0.1 : 3, sx = Math.sin(this.time * 71) * this.shake * 0.32, sy = Math.cos(this.time * 83) * this.shake * 0.32;
    const tx = cam.x + ux * drop, tz = cam.y + uz * drop;
    this.camera.position.set(tx + ux * Math.cos(this.tilt) * d + sx, 5 + this.lift + Math.sin(this.tilt) * d + sy, tz + uz * Math.cos(this.tilt) * d);
    this.camera.lookAt(tx + sx, 5 + this.lift + sy, tz); this.camera.updateMatrixWorld();
    this.sun.target.position.set(cam.x, 0, cam.y); this.sun.position.set(cam.x - 95, 190, cam.y - 70); this.sun.target.updateMatrixWorld();
  }

  /** `dt` is game time, which slows after a parry; `real` is the time that truly passed. */
  update(dt: number, real = dt) {
    const sim = this.sim, h = sim.hero, cam = this.cam, fx = this.fx;
    this.lastDt = real; this.time += dt;
    this.punchHold -= real; this.punch = ease(this.punch, this.punchHold > 0 ? this.punchSize : 0, this.punchHold > 0 ? 28 : 6, real);
    this.over = ease(this.over, h.over > 0 && sim.mode === 'play' && !this.title ? Math.min(1, h.over / 60) : 0, 8, real);
    this.hud.time = this.time; this.shake = Math.max(0, this.shake - dt * 18);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.6) this.banner = null; }
    for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < w.life);
    if (this.title) cam.ta = Math.PI - 0.55 + Math.sin(this.time * 0.35) * 0.5;
    // lean the camera towards the nearest monster, further for the boss, so the fight stays in frame
    let lx = 0, ly = 0, near = 1e9;
    if (!this.title && sim.mode === 'play') for (const m of sim.monsters) { const d = Math.hypot(m.x - h.x, m.y - h.y); if (d < near) { near = d; const k = (m.type === 'boss' ? 0.5 : 0.3) * Math.min(1, 95 / d); lx = (m.x - h.x) * k; ly = (m.y - h.y) * k; } }
    this.look.x = ease(this.look.x, lx, 2.5, dt); this.look.y = ease(this.look.y, ly, 2.5, dt);
    cam.a = ease(cam.a, cam.ta, 7, dt); cam.x = ease(cam.x, h.x + this.look.x, 7, dt); cam.y = ease(cam.y, h.y + this.look.y, 7, dt);
    this.lift = ease(this.lift, this.title ? 6 : sim.mode === 'win' ? 12 : 0, 3, dt);
    this.tilt = ease(this.tilt, this.title ? 0.42 : sim.mode === 'win' ? 0.6 : TILT, 2.2, dt);
    this.zoom = ease(this.zoom, this.title ? 0.46 : sim.mode === 'win' ? 0.56 : sim.monsters.some(m => m.type === 'boss') ? 1.24 : 1, 2.2, dt);

    fx.begin();
    // match monsters in the rules with models on the stage
    const seen = new Set<number>();
    if (!this.title) for (const m of sim.monsters) {
      seen.add(m.id); let b = this.live.get(m.id);
      if (!b) { const i = this.spare.findIndex(q => q.type === m.type); b = i >= 0 ? this.spare.splice(i, 1)[0] : makeBeast(m.type); if (!b.root.parent) this.scene.add(b.root); b.start(m); this.live.set(m.id, b); this.fx.dust(m.x, m.y, 8, 26, 3); }
      if (m.state === 'recover' && m.t <= 1 && m.atkKind === 'slam') fx.dust(m.x, m.y, m.type === 'boss' ? 16 : 10, m.type === 'boss' ? 60 : 42, m.type === 'boss' ? 4.4 : 3, m.r);
      if (m.state === 'wind') {
        const E = ELEMENTS[m.el], k = m.t / m.wind;
        if (m.atkKind === 'slam') { fx.disc(m.x, m.y, m.r + 6, 0.9, E.c, E.l, 0.9, 0.28 + k * 0.3); fx.disc(m.x, m.y, m.r + 6 + (1 - k) * 26, 1.1, E.c, '#ffffff', 0.35 + k * 0.6); }
        else fx.disc(m.x, m.y, 7 + (1 - k) * 14, 1, E.c, '#ffffff', 0.35 + k * 0.6);
      }
    }
    // what the signatures have done: chilled, cracked or burning
    if (!this.title) for (const m of sim.monsters) {
      if (m.chill > 0) fx.disc(m.x, m.y, m.r + 4, 1.6, '#3fa0ff', '#e6f6ff', 0.85, 0.3);
      if (m.crack) fx.disc(m.x, m.y, m.r + 7, 1.2, '#e0b23c', '#fff0b8', 0.6 + 0.3 * Math.sin(this.time * 10));
      if (m.burn > 0 && Math.random() < dt * 14) fx.spray(m.x, m.y, 8, '#ff8a2b', 1, 12);
    }
    for (const [id, b] of this.live) if (!seen.has(id)) { this.live.delete(id); if (b.m && b.m.hp <= 0) { b.dying = 0; this.leaving.push(b); } else { b.root.visible = false; this.spare.push(b); } }
    for (const b of this.live.values()) b.update(dt, this.time);
    this.leaving = this.leaving.filter(b => { const on = b.update(dt, this.time); if (!on) this.spare.push(b); return on; });

    this.hero.update(h, this.title ? 'play' : sim.mode, sim.modeT, this.girl, dt, this.time, cam.a + Math.PI / 2);
    if (h.moving && sim.mode === 'play' && !this.title) { this.step += dt; if (this.step > 0.21) { this.step = 0; fx.dust(h.x - Math.cos(h.a) * 3, h.y - Math.sin(h.a) * 3, 1, 5, 1.7, 0.5); } }
    if (!this.title) {
      if (h.over > 0) { fx.disc(h.x, h.y, 14 + Math.sin(this.time * 9) * 1.5, 2, '#ffb02e', '#fff3b0', 0.95, 0.35); this.glint += dt; if (this.glint > 0.05) { this.glint = 0; fx.spray(h.x, h.y, 2, '#ffd84d', 1, 10); } }
      if (h.wobble > 0) fx.disc(h.x, h.y, 10 + Math.sin(this.time * 50) * 1.4, 1, '#ff5d5d', '#ffc0c0', 0.9);
      else if (h.shield) fx.disc(h.x, h.y, 11, 0.8, ELEMENTS[h.el].c, ELEMENTS[h.el].l, 0.8, 0.2);
      if (this.cue()) fx.disc(h.x, h.y, 13 + Math.sin(this.time * 24) * 1.2, 1.4, '#ffc21f', '#fffbe0', 1, 0.25);
    }
    fx.update(dt, this.time, h, this.title ? [] : sim.shots, this.title ? [] : sim.waves);
    this.aim(); this.world.update(dt, this.time, this.camera.position, h.x, h.y);
    this.adapt(real);
  }

  /** Three slow seconds in a row lower the picture resolution one step; shadows go last. */
  private adapt(dt: number) {
    if (document.hidden || dt >= 0.05) return;
    this.settle += dt; if (this.settle < 2) return;
    this.slow = clamp(this.slow + (dt > 0.0205 ? dt : -dt * 0.7), 0, 4);
    if (this.slow > 3 && this.quality < 3) { this.quality++; this.slow = 0; this.settle = 0; if (this.quality >= 2) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.layout(); }
  }

  private cue(): boolean {
    if (this.sim.mode !== 'play' || T.CUE_MODE === 'off') return false;
    const th = this.sim.threat(); if (!th || th.ticks > T.PARRY) return false;
    return T.CUE_MODE === 'always' || this.sim.parries[th.kind] < T.CUE_LESSONS;
  }
  private screen(x: number, y: number, z: number): [number, number] { this.P.set(x, z, y).project(this.camera); return [(this.P.x * 0.5 + 0.5) * this.W, (0.5 - this.P.y * 0.5) * this.H]; }

  render(joy: Joy | null) {
    this.gl.render(this.scene, this.camera);
    const u = this.B.u, hud = this.hud; hud.c.clearRect(0, 0, this.W, this.H);
    if (this.title) { hud.title(this.W, this.H, u); return; }
    { const [hx, hy] = this.screen(this.sim.hero.x, this.sim.hero.y, 8); hud.impact(hx, hy, this.W, this.H, this.punch, this.over); }
    for (const b of this.live.values()) if (b.m!.state !== 'spawn') { const [x, y] = this.screen(b.m!.x, b.m!.y, b.height + 6); if (b.type !== 'boss') hud.overhead(b.m!, this.sim, x, y, u); }
    for (const w of this.words) { const [x, y] = this.screen(w.x, w.y, w.h + 6); hud.word(w, clamp(x, 60 * u, this.W - 60 * u), Math.max(y, 24 * u), u); }
    hud.draw(this.sim, this.B, this.W, this.H, this.girl, this.cue(), joy, this.banner, this.lastDt);
    if (this.showStats) hud.stats(this.stats, this.W, this.H, `Picture quality ${4 - this.quality} of 4  ·  ${this.gl.info.render.calls} draws  ·  ${Math.round(this.gl.info.render.triangles / 1000)}k triangles`, u);
  }
}
