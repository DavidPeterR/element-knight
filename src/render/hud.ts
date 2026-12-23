// The interface, drawn on a transparent canvas above the 3D view.

import { ELEMENTS, beats } from '../data/elements';
import * as T from '../data/tuning';
import { Monster, Sim } from '../sim/sim';
import { TAU, clamp, smooth } from './kit';

export interface Btn { x: number; y: number; r: number }
export interface Layout { u: number; atk: Btn; shd: Btn; el: Btn[]; camL: Btn; camR: Btn; hero: Btn }
export interface Joy { id: number; ox: number; oy: number; x: number; y: number }
export interface Word { x: number; y: number; h: number; txt: string; col: string; t: number; life: number }
export interface Stats { fps: number; lowFps: number; soundMs: number | null; loadMs: number; average: number; slowShare: number }

const FONT = '"Baloo 2",system-ui,sans-serif', INK = '#17223a', PANEL = 'rgba(18,28,48,.62)';

export class Hud {
  c: CanvasRenderingContext2D;
  time = 0;
  private hpShown = 1; private chainPop = 0; private chainWas = 0; private press = [0, 0];
  constructor(cv: HTMLCanvasElement) { this.c = cv.getContext('2d')!; }

  text(s: string, x: number, y: number, size: number, col = '#fff', align: CanvasTextAlign = 'center', edge = 0.24) {
    const c = this.c; c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (edge) { c.lineWidth = size * edge; c.strokeStyle = INK; c.strokeText(s, x, y + size * 0.05); }
    c.fillStyle = col; c.fillText(s, x, y + size * 0.05);
  }
  fit(s: string, x: number, y: number, size: number, col: string, maxW: number) {
    this.c.font = `800 ${size}px ${FONT}`; const w = this.c.measureText(s).width; this.text(s, x, y, w > maxW ? (size * maxW) / w : size, col);
  }
  private pill(x: number, y: number, w: number, h: number, fill: string, r = h / 2) { const c = this.c; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); }

  /** An element badge: a glossy coloured coin with a white symbol. */
  icon(el: number, x: number, y: number, r: number, on: boolean, dim = false) {
    const c = this.c, E = ELEMENTS[el], g = c.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, el === 2 ? '#c9d2e2' : E.c); g.addColorStop(1, E.d);
    if (on) { c.beginPath(); c.arc(x, y, r + r * 0.24, 0, TAU); c.fillStyle = '#ffd84d'; c.fill(); }
    c.beginPath(); c.arc(x, y, r * 1.08, 0, TAU); c.fillStyle = INK; c.fill();
    c.globalAlpha = dim ? 0.82 : 1; c.beginPath(); c.arc(x, y, r * 0.95, 0, TAU); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    c.beginPath(); c.ellipse(x, y - r * 0.5, r * 0.62, r * 0.3, 0, 0, TAU); c.fillStyle = 'rgba(255,255,255,.24)'; c.fill();
    c.fillStyle = c.strokeStyle = '#fff'; c.beginPath();
    if (el === 0) { c.moveTo(x, y - r * 0.62); c.bezierCurveTo(x + r * 0.2, y - r * 0.2, x + r * 0.48, y, x + r * 0.42, y + r * 0.24); c.arc(x, y + r * 0.18, r * 0.42, 0.14, Math.PI - 0.14); c.bezierCurveTo(x - r * 0.48, y, x - r * 0.2, y - r * 0.2, x, y - r * 0.62); c.fill(); }
    else if (el === 1) { c.moveTo(x + r * 0.05, y - r * 0.68); c.bezierCurveTo(x + r * 0.14, y - r * 0.3, x + r * 0.6, y - r * 0.08, x + r * 0.42, y + r * 0.34); c.bezierCurveTo(x + r * 0.28, y + r * 0.66, x - r * 0.28, y + r * 0.66, x - r * 0.42, y + r * 0.34); c.bezierCurveTo(x - r * 0.54, y, x - r * 0.3, y - r * 0.12, x - r * 0.26, y - r * 0.32); c.bezierCurveTo(x - r * 0.1, y - r * 0.2, x - r * 0.08, y - r * 0.4, x + r * 0.05, y - r * 0.68); c.fill(); }
    else if (el === 2) { for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; c.lineTo(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58); } c.closePath(); c.moveTo(x + r * 0.24, y); c.arc(x, y, r * 0.24, 0, TAU, true); c.fill('evenodd'); }
    else if (el === 3) { c.moveTo(x - r * 0.66, y + r * 0.4); c.lineTo(x - r * 0.12, y - r * 0.5); c.lineTo(x + r * 0.14, y - r * 0.08); c.lineTo(x + r * 0.32, y - r * 0.3); c.lineTo(x + r * 0.68, y + r * 0.4); c.closePath(); c.fill(); }
    else { c.lineWidth = r * 0.17; c.lineCap = 'round'; for (const [yy, w] of [[-0.24, 0.32], [0.06, 0.5], [0.36, 0.2]]) { c.beginPath(); c.moveTo(x - r * 0.55, y + yy * r); c.lineTo(x + w * r * 0.4, y + yy * r); c.arc(x + w * r * 0.4, y + yy * r - r * 0.16, r * 0.16, Math.PI / 2, -Math.PI * 0.75, true); c.stroke(); } c.lineCap = 'butt'; }
  }
  private heart(x: number, y: number, s: number, full: boolean) {
    const c = this.c, path = (k: number) => { c.beginPath(); c.moveTo(x, y + s * 0.5 * k); c.bezierCurveTo(x - s * 0.85 * k, y - s * 0.02 * k, x - s * 0.5 * k, y - s * 0.68 * k, x, y - s * 0.24 * k); c.bezierCurveTo(x + s * 0.5 * k, y - s * 0.68 * k, x + s * 0.85 * k, y - s * 0.02 * k, x, y + s * 0.5 * k); };
    path(1.25); c.fillStyle = INK; c.fill();
    if (full) { const g = c.createLinearGradient(0, y - s * 0.5, 0, y + s * 0.5); g.addColorStop(0, '#ff7d86'); g.addColorStop(1, '#e8293f'); path(1); c.fillStyle = g; c.fill(); c.beginPath(); c.ellipse(x - s * 0.22, y - s * 0.2, s * 0.13, s * 0.09, -0.6, 0, TAU); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); }
    else { path(0.95); c.fillStyle = '#3c4964'; c.fill(); }
  }
  private shieldShape(x: number, y: number, w: number) { const c = this.c; c.beginPath(); c.moveTo(x, y - w * 1.05); c.quadraticCurveTo(x + w * 0.5, y - w * 0.8, x + w, y - w * 0.82); c.lineTo(x + w, y + w * 0.1); c.quadraticCurveTo(x + w * 0.9, y + w * 0.85, x, y + w * 1.2); c.quadraticCurveTo(x - w * 0.9, y + w * 0.85, x - w, y + w * 0.1); c.lineTo(x - w, y - w * 0.82); c.quadraticCurveTo(x - w * 0.5, y - w * 0.8, x, y - w * 1.05); c.closePath(); }
  private button(b: Btn, top: string, bottom: string, rim: string, scale = 1) {
    const c = this.c, r = b.r * scale, g = c.createLinearGradient(0, b.y - r, 0, b.y + r); g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.beginPath(); c.arc(b.x, b.y + r * 0.06, r * 1.05, 0, TAU); c.fillStyle = 'rgba(12,18,34,.5)'; c.fill();
    c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = r * 0.09; c.strokeStyle = rim; c.stroke();
  }

  /** Badge, advice arrow and health above a monster's head; x and y are screen points. */
  overhead(m: Monster, sim: Sim, x: number, y: number, u: number) {
    const c = this.c, r = 9 * u; this.icon(m.el, x, y, r, false);
    if (sim.beaten[m.el] < T.ARROW_LESSONS) {
      const good = beats(sim.hero.el, m.el), bad = beats(m.el, sim.hero.el);
      if (good || bad) { const d = good ? -1 : 1, ax = x + r * 2.1, ay = y + Math.sin(this.time * 7) * 1.6 * u; c.beginPath(); c.moveTo(ax, ay + d * r * 0.95); c.lineTo(ax + r * 0.85, ay); c.lineTo(ax + r * 0.36, ay); c.lineTo(ax + r * 0.36, ay - d * r * 0.8); c.lineTo(ax - r * 0.36, ay - d * r * 0.8); c.lineTo(ax - r * 0.36, ay); c.lineTo(ax - r * 0.85, ay); c.closePath(); c.lineJoin = 'round'; c.lineWidth = r * 0.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = good ? '#ffd84d' : '#ff6b6b'; c.fill(); }
    }
    if (m.type !== 'boss' && m.hp < m.max) { const w = 40 * u; this.pill(x - w / 2 - 2 * u, y + r + 3 * u, w + 4 * u, 8 * u, INK); this.pill(x - w / 2, y + r + 5 * u, Math.max(4 * u, (w * m.hp) / m.max), 4 * u, '#ff5964'); }
  }

  word(w: Word, x: number, y: number, u: number) {
    const k = w.t / w.life, pop = k < 0.16 ? 0.5 + smooth(k / 0.16) * 0.72 : 1.22 - 0.22 * smooth((k - 0.16) / 0.12);
    this.c.globalAlpha = clamp((1 - k) * 4, 0, 1); this.text(w.txt, x, y - w.t * 24 * u, 17 * u * pop, w.col); this.c.globalAlpha = 1;
  }

  /** Lines rushing in from the edges at the moment of a parry, and a warm edge during Overdrive. */
  impact(x: number, y: number, W: number, H: number, k: number, over: number) {
    const c = this.c, R = Math.hypot(W, H) * 0.62;
    if (over > 0) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, R); g.addColorStop(0, 'rgba(255,190,40,0)'); g.addColorStop(1, `rgba(255,170,20,${0.42 * over})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (k < 0.03) return;
    c.fillStyle = `rgba(255,255,255,${0.55 * k})`; c.beginPath();
    for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + Math.sin(i * 7.3) * 0.09, w = 0.011 + 0.012 * Math.abs(Math.sin(i * 3.1)), r = R * (0.62 + 0.2 * Math.sin(i * 5.7) - 0.12 * k); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a - w) * R * 1.7, y + Math.sin(a - w) * R * 1.7); c.lineTo(x + Math.cos(a + w) * R * 1.7, y + Math.sin(a + w) * R * 1.7); }
    c.fill();
  }
  /** The parry chain: a big number, five steps to Overdrive, and the time left to keep it. */
  private chain(sim: Sim, W: number, u: number, dt: number) {
    const h = sim.hero, c = this.c, x = W - 16 * u, y = 86 * u, over = h.over > 0;
    if (h.chain > this.chainWas) this.chainPop = 1; this.chainWas = h.chain; this.chainPop = Math.max(0, this.chainPop - dt * 4);
    if (!h.chain && !over) return;
    const w = (over ? 142 : 112) * u; this.pill(x - w, y - 24 * u, w + 6 * u, 66 * u, PANEL, 14 * u);
    if (h.chain) this.text('×' + h.chain, x - 2 * u, y, (30 + this.chainPop * 14) * u, over ? '#ffd84d' : '#fff', 'right');
    this.text(over ? 'Overdrive!' : 'Chain', x - w + 9 * u, y - (h.chain ? 8 * u : 0), (over ? 14 : 15) * u, over ? '#ffd84d' : '#bfe3ff', 'left', 0);
    const lit = h.chain ? ((h.chain - 1) % T.CHAIN_OVERDRIVE) + 1 : 0, bx = x - w + 9 * u, bw = w - 12 * u;
    for (let i = 0; i < T.CHAIN_OVERDRIVE; i++) this.pill(bx + (i * bw) / 5, y + 20 * u, bw / 5 - 3 * u, 7 * u, i < lit ? '#ffd84d' : '#3c4964');
    const k = over ? h.over / T.OVERDRIVE : h.chainT / T.CHAIN_KEEP; this.pill(bx, y + 32 * u, bw - 3 * u, 3 * u, '#3c4964'); if (k > 0.02) { c.globalAlpha = 0.9; this.pill(bx, y + 32 * u, (bw - 3 * u) * k, 3 * u, over ? '#ffb02e' : '#9fd6ff'); c.globalAlpha = 1; }
  }

  draw(sim: Sim, B: Layout, W: number, H: number, girl: boolean, cue: boolean, joy: Joy | null, banner: { t: number; title: string; tip: string } | null, dt: number) {
    const c = this.c, h = sim.hero, u = B.u;
    for (let i = 0; i < h.max; i++) this.heart(24 * u + i * 26 * u, 25 * u, (h.hp === 1 && i === 0 ? 21 + Math.sin(this.time * 9) * 2.5 : 21) * u, i < h.hp);
    for (let i = 0; i < T.HERO_PIPS; i++) { this.shieldShape(21 * u + i * 18 * u, 50 * u, 7.6 * u); c.fillStyle = INK; c.fill(); this.shieldShape(21 * u + i * 18 * u, 50 * u, 5.4 * u); c.fillStyle = i < h.stam ? '#9fd6ff' : '#3c4964'; c.fill(); }
    this.pill(9 * u, 64 * u, 166 * u, 27 * u, PANEL);
    for (let i = 0; i < 6; i++) { const x = 24 * u + i * 27 * u, y = 77.5 * u; this.icon(i % 5, x, y, 8.6 * u, i % 5 === h.el && i < 5); if (i < 5) { c.beginPath(); c.moveTo(x + 11.6 * u, y - 3.4 * u); c.lineTo(x + 15.6 * u, y); c.lineTo(x + 11.6 * u, y + 3.4 * u); c.closePath(); c.fillStyle = '#ffd84d'; c.fill(); } }

    if (sim.mode === 'play') this.chain(sim, W, u, dt); else this.chainWas = 0;
    const boss = sim.monsters.find(m => m.type === 'boss');
    if (boss) {
      const w = Math.min(W * 0.62, 320 * u), x = W / 2 - w / 2, y = (H > W ? 128 : 30) * u, k = clamp(boss.hp / boss.max, 0, 1); this.hpShown += (k - this.hpShown) * Math.min(1, dt * 5);
      this.pill(x - 4 * u, y - 4 * u, w + 8 * u, 21 * u, INK); this.pill(x, y, w, 13 * u, '#3c4964'); this.pill(x, y, Math.max(13 * u, w * this.hpShown), 13 * u, '#fff3c4');
      const g = c.createLinearGradient(0, y, 0, y + 13 * u); g.addColorStop(0, '#b4f06a'); g.addColorStop(1, '#4caf3f'); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, Math.max(13 * u, w * k), 13 * u, 6.5 * u); c.fill();
      this.text('Bramble-Claw Treant', W / 2, y - 13 * u, 15 * u);
    } else this.hpShown = 1;

    this.button(B.hero, '#4a5b7c', '#2b3752', 'rgba(255,255,255,.55)'); this.text(girl ? 'Girl' : 'Boy', B.hero.x, B.hero.y, 13 * u, '#fff', 'center', 0);
    for (const [b, d] of [[B.camL, -1], [B.camR, 1]] as [Btn, number][]) {
      this.button(b, '#4a5b7c', '#2b3752', 'rgba(255,255,255,.55)'); c.save(); c.translate(b.x, b.y); c.scale(d, 1); const r = b.r * 0.46;
      c.lineWidth = b.r * 0.17; c.lineCap = 'round'; c.strokeStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, -2.6, 1.1); c.stroke(); c.lineCap = 'butt';
      const a = 1.1; c.translate(Math.cos(a) * r, Math.sin(a) * r); c.rotate(a + Math.PI / 2); c.beginPath(); c.moveTo(r * 0.85, 0); c.lineTo(-r * 0.15, -r * 0.6); c.lineTo(-r * 0.15, r * 0.6); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.restore();
    }
    const e0 = B.el[0], e4 = B.el[4]; this.pill(e0.x - 27 * u, e0.y - 27 * u, e4.x - e0.x + 54 * u, 54 * u, PANEL);
    for (let i = 0; i < 5; i++) this.icon(i, B.el[i].x, B.el[i].y, (i === h.el ? 20 : 17.5) * u, i === h.el, i !== h.el);

    this.press[0] += ((h.cd > 0 ? 1 : 0) - this.press[0]) * Math.min(1, dt * 22); this.press[1] += ((h.shield ? 1 : 0) - this.press[1]) * Math.min(1, dt * 22);
    { // sword
      const b = B.atk; this.button(b, '#ff8f6b', '#d8404a', '#ffe9d6', 1 - this.press[0] * 0.08);
      c.save(); c.translate(b.x, b.y); c.rotate(Math.PI / 4); const k = b.r / 40; c.scale(k, k); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -27); c.lineTo(5, -20); c.lineTo(5, 8); c.lineTo(-5, 8); c.lineTo(-5, -20); c.closePath(); c.fill(); c.fillStyle = 'rgba(120,30,50,.22)'; c.fillRect(0, -22, 5, 30);
      c.fillStyle = '#ffd84d'; c.beginPath(); c.roundRect(-12, 8, 24, 6, 3); c.fill(); c.fillStyle = '#7a2f3d'; c.beginPath(); c.roundRect(-3, 14, 6, 10, 2); c.fill(); c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(0, 26, 4, 0, TAU); c.fill(); c.restore();
    }
    { // shield
      const b = B.shd, wob = h.wobble > 0, x = b.x + (wob ? Math.sin(this.time * 50) * 3 * u : 0);
      if (cue) { c.beginPath(); c.arc(b.x, b.y, b.r * (1.2 + 0.1 * Math.sin(this.time * 24)), 0, TAU); c.fillStyle = 'rgba(255,216,77,.55)'; c.fill(); }
      this.button({ x, y: b.y, r: b.r }, wob ? '#ff9a9a' : cue ? '#ffe27a' : '#6db8ff', wob ? '#c94450' : cue ? '#f0a92c' : '#2c6fd6', '#eaf5ff', 1 - this.press[1] * 0.08);
      const s = b.r * 0.46; this.shieldShape(x, b.y - s * 0.05, s); c.fillStyle = '#fff'; c.fill(); this.shieldShape(x, b.y - s * 0.03, s * 0.72); c.fillStyle = wob ? '#c94450' : cue ? '#f0a92c' : '#2c6fd6'; c.fill(); c.fillStyle = '#fff'; c.fillRect(x - s * 0.1, b.y - s * 0.62, s * 0.2, s * 1.3); c.fillRect(x - s * 0.5, b.y - s * 0.25, s, s * 0.2);
    }
    const jx = joy ? joy.ox : 78 * u, jy = joy ? joy.oy : H - 84 * u, R = 44 * u; let dx = joy ? joy.x - joy.ox : 0, dy = joy ? joy.y - joy.oy : 0; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; }
    c.globalAlpha = joy ? 1 : 0.5; c.beginPath(); c.arc(jx, jy, R, 0, TAU); c.fillStyle = 'rgba(18,28,48,.3)'; c.fill(); c.lineWidth = 2.5 * u; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
    c.beginPath(); c.arc(jx + dx, jy + dy, 21 * u, 0, TAU); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); c.globalAlpha = 1;

    if (banner && sim.mode === 'play') {
      const k = banner.t, a = clamp(Math.min(k * 5, (2.6 - k) * 4), 0, 1), slide = (1 - smooth(k * 4)) * 24 * u, y = H * (H > W ? 0.24 : 0.25);
      c.globalAlpha = a; this.fit(banner.title, W / 2, y - slide, 44 * u, '#ffd84d', W * 0.86); this.fit(banner.tip, W / 2, y + 34 * u + slide * 0.5, 19 * u, '#fff', W * 0.9); c.globalAlpha = 1;
    }
    if (sim.mode === 'down') this.fit('Oops! One more go…', W / 2, H * 0.24, 32 * u, '#ffb3b3', W * 0.9);
    if (sim.mode === 'win') {
      this.fit('You win!', W / 2, H * 0.2, 60 * u + Math.sin(this.time * 4) * 2 * u, '#ffd84d', W * 0.86); this.fit('The Bramble-Claw Treant is beaten', W / 2, H * 0.2 + 46 * u, 19 * u, '#fff', W * 0.9);
      if (sim.best > 1) this.fit(`Longest parry chain: ${sim.best}`, W / 2, H * 0.2 + 72 * u, 22 * u, '#ffd84d', W * 0.9);
      if (sim.modeT > 72) this.fit('Tap to play again', W / 2, H * 0.2 + 102 * u, 20 * u, '#c9ff9e', W * 0.9);
    }
  }

  title(W: number, H: number, u: number) {
    const c = this.c, tall = H > W, bob = Math.sin(this.time * 1.8) * 3 * u, g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(18,28,48,.5)'); g.addColorStop(0.36, 'rgba(18,28,48,0)'); g.addColorStop(0.62, 'rgba(18,28,48,0)'); g.addColorStop(1, 'rgba(18,28,48,.72)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    this.fit('Element Knight', W / 2, H * (tall ? 0.13 : 0.15) + bob, (tall ? 58 : 60) * u, '#ffd84d', W * 0.92);
    const y = H - (tall ? 190 : 118) * u;
    for (let i = 0; i < 5; i++) { this.icon(i, W / 2 + (i - 2) * 46 * u, y, 15 * u, false); if (i < 4) { const x = W / 2 + (i - 1.5) * 46 * u; c.beginPath(); c.moveTo(x - 3.5 * u, y - 5 * u); c.lineTo(x + 3.5 * u, y); c.lineTo(x - 3.5 * u, y + 5 * u); c.closePath(); c.fillStyle = '#ffd84d'; c.fill(); } }
    this.fit('Each element beats the next one', W / 2, y + 31 * u, 16 * u, '#fff', W * 0.92);
    this.fit('Tap the shield just as an attack arrives to parry. It works anywhere!', W / 2, y + 52 * u, 16 * u, '#bfe3ff', W * 0.94);
    const k = 1 + Math.sin(this.time * 4) * 0.04; this.fit('Tap to start', W / 2, y + (tall ? 100 : 86) * u, 27 * u * k, '#c9ff9e', W * 0.9);
  }

  stats(s: Stats, W: number, H: number, note: string, u: number) {
    const y = (H > W ? 160 : 98) * u, lines = [`${s.fps} frames per second, worst ${s.lowFps}`, `Whole game: ${s.average} average, ${s.slowShare.toFixed(1)}% slow`, `Sound delay ${s.soundMs === null ? '?' : s.soundMs + ' ms'}  ·  Load ${(s.loadMs / 1000).toFixed(1)} s`, note];
    this.pill(9 * u, y, 250 * u, 79 * u, 'rgba(18,28,48,.85)', 12 * u); lines.forEach((l, i) => this.text(l, 20 * u, y + 15 * u + i * 17 * u, 12.5 * u, i === 0 && s.lowFps < 45 ? '#ff9a9a' : '#fff', 'left', 0)); void W;
  }
}
