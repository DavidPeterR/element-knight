// The simulation: pure game rules, advanced one fixed tick at a time.
// It knows nothing about the screen, touch or sound. The renderer reads its
// state and drains `events`. That separation is what lets tests and bots play
// the game without a display.

import { AIR, DAMAGE, EARTH, FIRE, METAL, SUPER, WATER, WEAK, beats } from '../data/elements';
import * as T from '../data/tuning';
import { MONSTERS, WAVES, SOLIDS, IMP_NEAR, IMP_FAR, BOSS_SPREAD_MIN, MonsterType } from '../data/monsters';

export const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const turn = (a: number, target: number, step: number) => a + clamp(angDiff(target, a), -step, step);

export type Mode = 'play' | 'down' | 'win';
export type MonsterState = 'spawn' | 'chase' | 'wind' | 'recover' | 'stun';
export type ParryKind = 'perfect' | 'parry' | 'guard';
export type AttackKind = 'slam' | 'shot';
export type Tone = 'gold' | 'white' | 'grey' | 'red' | 'green';

export interface Hero {
  x: number; y: number; a: number;
  hp: number; max: number; stam: number; stamT: number; el: number;
  atk: number; cd: number; inv: number;
  shield: boolean; pressTick: number; grace: number; graceKind: ParryKind | ''; wobble: number;
  kx: number; ky: number; moving: boolean; walk: number;
  chain: number; chainT: number;   // parries in a row, and ticks left to keep them
  over: number; haste: number;     // ticks of Overdrive and of Air's speed left
}
export interface Monster {
  id: number; type: MonsterType; el: number;
  x: number; y: number; a: number;
  state: MonsterState; t: number; hp: number; max: number;
  r: number; speed: number; reach: number; wind: number; waveMax: number; coolBase: number;
  cool: number; side: number; stunDur: number; blink: number;
  atkKind: 'slam' | 'shot' | 'spread';
  chill: number; burn: number; crack: boolean; kx: number; ky: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number; el: number; from: Monster | null; friendly: boolean; dmg: number; life: number; sig?: number; struck?: number[] }
export interface Shockwave { x: number; y: number; r: number; max: number; el: number; from: Monster; hit: boolean }

export type GameEvent =
  | { type: 'say'; x: number; y: number; h: number; text: string; tone: Tone; long?: boolean; count?: number }
  | { type: 'sfx'; name: string }
  | { type: 'puff'; x: number; y: number; el: number; light: boolean; n: number; speed: number }
  | { type: 'ring'; x: number; y: number; el: number; white?: boolean; r0: number; vr: number; life: number }
  | { type: 'pulse'; x: number; y: number; tx: number; ty: number; el: number }
  | { type: 'note'; n: number; perfect: boolean }                          // a parry's note: the longer the chain, the higher
  | { type: 'fold'; x: number; y: number; r: number; el: number }         // a parried shockwave races home
  | { type: 'slow'; perfect: boolean }                                    // show the next moment in slow motion
  | { type: 'overdrive' } | { type: 'chainEnd'; count: number }
  | { type: 'shake'; amount: number }
  | { type: 'stop'; ticks: number }        // hit-stop: the loop freezes this many ticks so a blow has weight
  | { type: 'banner'; title: string; tip: string };

export function makeMonster(type: MonsterType, el: number, x: number, y: number, id = 0): Monster {
  const d = MONSTERS[type];
  return {
    id, type, el, x, y, a: 0, state: 'spawn', t: 0, hp: d.hp, max: d.hp,
    r: d.r, speed: d.speed, reach: d.reach, wind: d.wind, waveMax: d.waveMax, coolBase: d.cool,
    cool: 36, side: 1, stunDur: 0, blink: 0, atkKind: 'slam', chill: 0, burn: 0, crack: false, kx: 0, ky: 0,
  };
}
const HERO_H = 22, monsterH = (m: Monster) => (m.type === 'boss' ? 38 : 21);

export class Sim {
  now = 0;
  mode: Mode = 'play';
  modeT = 0;
  wave = 0;
  hero: Hero = this.newHero();
  monsters: Monster[] = [];
  shots: Shot[] = [];
  waves: Shockwave[] = [];
  events: GameEvent[] = [];
  /** Successful parries per attack type: drives the "learning" gold cue. */
  parries: Record<AttackKind, number> = { slam: 0, shot: 0 };
  /** Monsters beaten per element: drives the advice arrows. */
  beaten = [0, 0, 0, 0, 0];

  /** The longest parry chain since the game began: the number to brag about. */
  best = 0;

  private nextT = -1;
  private taps: number[] = [];
  private mvx = 0;
  private mvy = 0;
  private ids = 1;

  constructor() { this.start(); }

  private newHero(): Hero {
    return { x: 0, y: 40, a: -Math.PI / 2, hp: T.HERO_HEARTS, max: T.HERO_HEARTS, stam: T.HERO_PIPS, stamT: 0, el: 2,
             atk: 0, cd: 0, inv: 0, shield: false, pressTick: -999, grace: 0, graceKind: '', wobble: 0,
             kx: 0, ky: 0, moving: false, walk: 0, chain: 0, chainT: 0, over: 0, haste: 0 };
  }
  private resetHero() { const el = this.hero.el; this.hero = this.newHero(); this.hero.el = el; this.taps = []; }

  start() {
    this.wave = 0; this.mode = 'play'; this.modeT = 0; this.hero = this.newHero(); this.taps = [];
    this.parries = { slam: 0, shot: 0 }; this.beaten = [0, 0, 0, 0, 0]; this.best = 0;
    this.spawnWave();
  }

  spawnWave(title?: string) {
    const w = WAVES[this.wave], h = this.hero;
    this.monsters = []; this.shots = []; this.waves = []; this.nextT = -1;
    const base = Math.atan2(h.y, h.x) + Math.PI;            // opposite side from the hero
    w.list.forEach(([type, el], i) => {
      const a = base + (i - (w.list.length - 1) / 2) * 0.9, rad = type === 'boss' ? 70 : 105;
      const m = makeMonster(type, el, Math.cos(a) * rad, Math.sin(a) * rad, this.ids++);
      m.a = a + Math.PI; m.side = i % 2 ? 1 : -1;
      m.cool = type === 'imp' ? 84 + i * 54 : type === 'boss' ? 90 : 36 + i * 42;
      this.monsters.push(m);
    });
    this.ev({ type: 'banner', title: title ?? (this.wave === WAVES.length - 1 ? 'BOSS!' : 'WAVE ' + (this.wave + 1)), tip: w.tip });
  }

  private ev(e: GameEvent) { this.events.push(e); }
  private say(x: number, y: number, h: number, text: string, tone: Tone, long = false, count = 0) { this.ev({ type: 'say', x, y, h, text, tone, long, count }); }

  /* ------------------------------ player actions ------------------------------ */

  /** Movement wish in world space; length is clamped to 1. */
  setMove(x: number, y: number) {
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    this.mvx = x; this.mvy = y;
  }

  setEl(i: number) {
    if (i < 0 || i > 4 || this.hero.el === i) return;
    this.hero.el = i;
    this.ev({ type: 'sfx', name: 'el' });
    this.ev({ type: 'ring', x: this.hero.x, y: this.hero.y, el: i, r0: 4, vr: 60, life: 0.3 });
  }

  attack() {
    const h = this.hero;
    if (h.cd > 0 || this.mode !== 'play') return;
    let best: Monster | null = null, bd = T.AIM_ASSIST;           // aim assist: face the nearest monster
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.state === 'spawn') continue;
      const d = Math.hypot(m.x - h.x, m.y - h.y) - m.r;
      if (d < bd) { bd = d; best = m; }
    }
    if (best) h.a = Math.atan2(best.y - h.y, best.x - h.x);
    h.atk = T.SWING_ACTIVE; h.cd = T.SWING_COOLDOWN;
    this.ev({ type: 'sfx', name: 'swing' });
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.state === 'spawn') continue;
      const dx = m.x - h.x, dy = m.y - h.y, d = Math.hypot(dx, dy);
      if (d - m.r > T.SWING_REACH || Math.abs(angDiff(Math.atan2(dy, dx), h.a)) > T.SWING_ARC) continue;
      const mult = h.over > 0 ? SUPER : DAMAGE[h.el][m.el];
      if (h.chain > 0) h.chainT = T.CHAIN_KEEP;
      this.hurt(m, mult);
      if (mult === SUPER) { this.say(m.x, m.y, monsterH(m), 'SUPER!', 'gold'); this.ev({ type: 'sfx', name: 'sup' }); this.ev({ type: 'puff', x: m.x, y: m.y, el: h.el, light: true, n: 8, speed: 45 }); }
      else if (mult === WEAK) { this.say(m.x, m.y, monsterH(m), 'WEAK', 'grey'); this.ev({ type: 'sfx', name: 'weak' }); }
      else this.ev({ type: 'sfx', name: 'hit' });
      if (m.type !== 'boss' && d > 0.01) { m.x += (dx / d) * 5; m.y += (dy / d) * 5; }
      this.ev({ type: 'stop', ticks: mult === SUPER ? 5 : 3 });
    }
  }

  /** Shield pressed. Every tap opens a fresh parry window, unless the player is mashing. */
  shieldDown() {
    const h = this.hero;
    if (this.mode !== 'play') return;
    h.shield = true;
    if (h.wobble > 0) return;
    this.taps = this.taps.filter(t => this.now - t < T.MASH_WINDOW);
    this.taps.push(this.now);
    if (this.taps.length >= T.MASH_TAPS) {
      h.wobble = T.MASH_WOBBLE; h.pressTick = -999; this.taps = [];
      this.ev({ type: 'sfx', name: 'weak' });
      return;
    }
    h.pressTick = this.now;
  }
  shieldUp() { this.hero.shield = false; }

  /* ------------------------------ combat rules ------------------------------ */

  private stun(m: Monster, ticks: number) {
    if (m.hp <= 0) return;
    m.stunDur = m.type === 'boss' ? Math.round(ticks * 0.6) : ticks;
    m.state = 'stun'; m.t = 0;                               // also cancels any wind-up
  }

  private hurt(m: Monster, d: number, burn = false) {
    if (m.hp <= 0) return;
    if (m.crack && !burn) { m.crack = false; d *= 2; this.ev({ type: 'puff', x: m.x, y: m.y, el: EARTH, light: true, n: 10, speed: 50 }); }
    m.hp -= d; m.blink = 15;
    if (m.hp <= 0) {
      this.beaten[m.el]++;
      this.ev({ type: 'sfx', name: 'dead' });
      this.ev({ type: 'puff', x: m.x, y: m.y, el: m.el, light: false, n: m.type === 'boss' ? 60 : 18, speed: m.type === 'boss' ? 90 : 55 });
      this.ev({ type: 'ring', x: m.x, y: m.y, el: m.el, r0: 4, vr: 90, life: 0.5 });
      if (m.type === 'boss') { this.ev({ type: 'shake', amount: 8 }); this.ev({ type: 'stop', ticks: 12 }); }
    }
  }

  /**
   * An attack has reached the hero. Creative Director rule 1: a timed shield
   * tap beats it, wherever the hero stands and whatever is attacking.
   * The hero's element only decides how strong the answer is.
   */
  private incoming(el: number, src: Monster | null, shot: Shot | null, kind: AttackKind): ParryKind | '' {
    const h = this.hero;
    if (h.inv > 0 || this.mode !== 'play') return '';
    let pk: ParryKind | '' = '';
    const fresh = h.grace <= 0;
    if (!fresh) pk = h.graceKind;
    else if (h.wobble <= 0 && this.now - h.pressTick <= T.PARRY) {
      pk = h.over > 0 || beats(h.el, el) ? 'perfect' : beats(el, h.el) ? 'guard' : 'parry';
      h.pressTick = -999; h.grace = T.GRACE; h.graceKind = pk; this.parries[kind]++;
      if (pk !== 'guard') {
        this.ev({ type: 'stop', ticks: pk === 'perfect' ? 8 : 6 }); this.ev({ type: 'slow', perfect: pk === 'perfect' });
        this.link(pk === 'perfect');
      }
      if (pk === 'perfect') {
        this.say(h.x, h.y, HERO_H, 'PERFECT PARRY!', 'gold', true, h.chain);
        this.ev({ type: 'shake', amount: 4 });
        this.ev({ type: 'ring', x: h.x, y: h.y, el: h.el, r0: 6, vr: 130, life: 0.45 });
        this.ev({ type: 'puff', x: h.x, y: h.y, el: h.el, light: false, n: 16, speed: 80 });
      } else if (pk === 'parry') {
        this.say(h.x, h.y, HERO_H, 'PARRY!', 'white', false, h.chain);
        this.ev({ type: 'ring', x: h.x, y: h.y, el: h.el, white: true, r0: 6, vr: 80, life: 0.3 });
      } else {
        this.say(h.x, h.y, HERO_H, 'GUARD', 'grey'); this.ev({ type: 'sfx', name: 'block' });
      }
    }
    if (pk) {
      const bonus = h.chain >= T.CHAIN_BONUS ? 1 : 0, signs = pk === 'perfect' || (pk === 'parry' && h.chain >= T.CHAIN_SIGNATURE);
      if (shot) {
        if (pk === 'guard') shot.life = 0;
        else { this.reflect(shot, (pk === 'perfect' ? T.PERFECT_DAMAGE : 1) + bonus); if (signs) { shot.sig = h.el; if (fresh) this.signature(shot.from); } }
      } else if (src && src.hp > 0 && pk !== 'guard') {
        // The answer lands on this same tick, however far away the attacker is.
        this.ev({ type: 'pulse', x: h.x, y: h.y, tx: src.x, ty: src.y, el: h.el });
        if (pk === 'perfect') { this.hurt(src, T.PERFECT_DAMAGE + bonus); this.stun(src, T.STUN_PERFECT); }
        else { if (bonus) this.hurt(src, bonus); this.stun(src, T.STUN_PARRY); }
        this.knock(src, src.x - h.x, src.y - h.y, 1.5);
        if (signs && fresh) { this.signature(src); if (h.el === FIRE) src.burn = T.BURN; if (h.el === METAL) this.pierce(src); }
      }
      return pk;
    }
    if (shot) shot.life = 0;
    if (h.shield && h.stam > 0) {
      h.stam--; h.stamT = 0;
      this.say(h.x, h.y, HERO_H, 'BLOCK', 'grey'); this.ev({ type: 'sfx', name: 'block' });
      return '';
    }
    h.hp--; h.inv = T.INVINCIBLE; this.breakChain();
    this.ev({ type: 'shake', amount: 6 }); this.ev({ type: 'sfx', name: 'hurt' });
    this.say(h.x, h.y, HERO_H, 'OUCH!', 'red');
    const o = shot ?? src;
    if (o) { const dx = h.x - o.x, dy = h.y - o.y, d = Math.hypot(dx, dy) || 1; h.kx = (dx / d) * 1.5; h.ky = (dy / d) * 1.5; }
    if (h.hp <= 0) { this.mode = 'down'; this.modeT = 0; h.shield = false; }
    return '';
  }

  /** One more parry in the chain. */
  private link(perfect: boolean) {
    const h = this.hero;
    h.chain++; h.chainT = T.CHAIN_KEEP; this.best = Math.max(this.best, h.chain);
    this.ev({ type: 'note', n: h.chain, perfect });
    if (h.chain % T.CHAIN_OVERDRIVE === 0) { h.over = T.OVERDRIVE; this.ev({ type: 'overdrive' }); this.ev({ type: 'ring', x: h.x, y: h.y, el: h.el, white: true, r0: 6, vr: 200, life: 0.6 }); }
  }
  private breakChain() {
    const h = this.hero;
    if (h.chain > 1) this.ev({ type: 'chainEnd', count: h.chain });
    h.chain = 0; h.chainT = 0;
  }

  private knock(m: Monster, dx: number, dy: number, v: number) {
    const d = Math.hypot(dx, dy) || 1; if (m.type === 'boss') v *= 0.3;
    m.kx = (dx / d) * v; m.ky = (dy / d) * v;
  }

  /** The hero's element shows its power. Water, Earth and Air reach the attacker and everything near the hero. */
  private signature(src: Monster | null) {
    const h = this.hero;
    if (h.el === AIR) h.haste = T.HASTE;
    if (h.el === FIRE || h.el === METAL) return;             // these two land with the answer itself
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.state === 'spawn' || (m !== src && Math.hypot(m.x - h.x, m.y - h.y) > T.SIG_RADIUS)) continue;
      if (h.el === WATER) m.chill = T.CHILL;
      else if (h.el === EARTH) m.crack = true;
      else this.knock(m, m.x - h.x, m.y - h.y, 4);
      this.ev({ type: 'puff', x: m.x, y: m.y, el: h.el, light: true, n: 6, speed: 40 });
    }
  }
  /** Metal's answer carries on in a straight line through everything behind the attacker. */
  private pierce(src: Monster) {
    const h = this.hero, dx = src.x - h.x, dy = src.y - h.y, d = Math.hypot(dx, dy) || 1;
    for (const m of this.monsters) {
      if (m === src || m.hp <= 0 || m.state === 'spawn') continue;
      const ex = m.x - h.x, ey = m.y - h.y, along = (ex * dx + ey * dy) / d, side = Math.abs(ex * dy - ey * dx) / d;
      if (along <= d || side > m.r + T.PIERCE_WIDTH) continue;
      this.hurt(m, T.PIERCE_DAMAGE); this.stun(m, 72); this.ev({ type: 'pulse', x: src.x, y: src.y, tx: m.x, ty: m.y, el: h.el });
    }
  }

  private reflect(s: Shot, dmg: number) {
    const h = this.hero;
    s.friendly = true; s.dmg = dmg; s.el = h.el; s.life = 180;
    let a = Math.atan2(-s.vy, -s.vx);
    if (s.from && s.from.hp > 0) a = Math.atan2(s.from.y - s.y, s.from.x - s.x);
    s.vx = Math.cos(a) * T.REFLECT_SPEED; s.vy = Math.sin(a) * T.REFLECT_SPEED;
  }

  private strike(m: Monster, ang: number) {
    if (m.atkKind === 'slam') {
      this.ev({ type: 'sfx', name: 'slam' });
      this.ev({ type: 'shake', amount: m.type === 'boss' ? 5 : 2 });
      this.waves.push({ x: m.x, y: m.y, r: m.r, max: m.waveMax, el: m.el, from: m, hit: false });
    } else {
      this.ev({ type: 'sfx', name: 'shot' });
      const n = m.atkKind === 'spread' ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.34;
        this.shots.push({ x: m.x + Math.cos(a) * (m.r + 4), y: m.y + Math.sin(a) * (m.r + 4), vx: Math.cos(a) * T.SHOT_SPEED, vy: Math.sin(a) * T.SHOT_SPEED,
                          el: m.el, from: m, friendly: false, dmg: 1, life: 300 });
      }
    }
  }

  /**
   * Ticks until the next attack reaches the hero, and what kind it is.
   * Drives the gold cue, and lets a test bot parry on time.
   */
  threat(): { ticks: number; kind: AttackKind } | null {
    const h = this.hero;
    let best: { ticks: number; kind: AttackKind } | null = null;
    const consider = (ticks: number, kind: AttackKind) => { if (!best || ticks < best.ticks) best = { ticks, kind }; };
    for (const m of this.monsters) {
      if (m.hp <= 0 || m.state !== 'wind' || m.atkKind !== 'slam') continue;
      const d = Math.hypot(m.x - h.x, m.y - h.y);
      if (d <= m.waveMax) { const left = m.wind - m.t; consider(Math.min(left * 2, left + m.chill / 2) + Math.max(0, d - m.r) / T.WAVE_SPEED, 'slam'); }
    }
    for (const w of this.waves) {
      if (w.hit) continue;
      const d = Math.hypot(w.x - h.x, w.y - h.y);
      if (d <= w.max) consider(Math.max(0, d - w.r) / T.WAVE_SPEED, 'slam');
    }
    for (const s of this.shots) {
      if (s.friendly) continue;
      const dx = h.x - s.x, dy = h.y - s.y, d = Math.hypot(dx, dy), sp = Math.hypot(s.vx, s.vy) || 1;
      const along = (dx * s.vx + dy * s.vy) / sp;                  // distance still to travel towards the hero
      if (along <= 0) continue;
      const miss = Math.sqrt(Math.max(0, d * d - along * along));  // how far wide it will pass
      if (miss < T.SHOT_RADIUS + 2) consider(Math.max(0, along - T.SHOT_RADIUS) / sp, 'shot');
    }
    return best;
  }

  /* ------------------------------ movement ------------------------------ */

  private collide(o: { x: number; y: number }, rad: number) {
    for (const p of SOLIDS) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy), m = p.r + rad;
      if (d < m && d > 0.01) { o.x = p.x + (dx / d) * m; o.y = p.y + (dy / d) * m; }
    }
    const r = Math.hypot(o.x, o.y), lim = T.ARENA - rad - 6;
    if (r > lim) { o.x *= lim / r; o.y *= lim / r; }
  }

  private updateMonster(m: Monster) {
    const h = this.hero;
    if (m.blink > 0) m.blink--;
    if (Math.abs(m.kx) + Math.abs(m.ky) > 0.02) { m.x += m.kx; m.y += m.ky; m.kx *= 0.88; m.ky *= 0.88; this.collide(m, m.r); }
    if (m.burn > 0 && --m.burn % T.BURN_EVERY === 0) { this.hurt(m, T.BURN_DAMAGE, true); this.ev({ type: 'puff', x: m.x, y: m.y, el: FIRE, light: true, n: 6, speed: 30 }); if (m.hp <= 0) return; }
    if (m.chill > 0 && m.chill-- % 2 && (m.state === 'chase' || m.state === 'wind')) return;   // chilled: half speed
    m.t++;
    const dx = h.x - m.x, dy = h.y - m.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
    if (m.state === 'spawn') { if (m.t > T.SPAWN) { m.state = 'chase'; m.t = 0; } }
    else if (m.state === 'stun') { if (m.t > m.stunDur) { m.cool = 30; m.state = 'chase'; m.t = 0; } }
    else if (m.state === 'chase') {
      m.a = turn(m.a, ang, 5 / 60); m.cool--;
      if (m.type === 'imp') {
        const dir = dist > IMP_FAR ? 1 : dist < IMP_NEAR ? -1 : 0;   // stay close enough to be on a phone screen
        m.x += (Math.cos(ang) * dir - Math.sin(ang) * 0.5 * m.side) * m.speed;
        m.y += (Math.sin(ang) * dir + Math.cos(ang) * 0.5 * m.side) * m.speed;
        if (m.cool <= 0) { m.atkKind = 'shot'; m.state = 'wind'; m.t = 0; }
      } else {
        if (dist > m.reach) { m.x += Math.cos(ang) * m.speed; m.y += Math.sin(ang) * m.speed; }
        if (dist <= m.reach + 3 && m.cool <= 0) { m.atkKind = 'slam'; m.state = 'wind'; m.t = 0; }
        else if (m.type === 'boss' && dist > BOSS_SPREAD_MIN && m.cool <= 0) { m.atkKind = 'spread'; m.state = 'wind'; m.t = 0; }
      }
      this.collide(m, m.r);
    }
    else if (m.state === 'wind') {
      m.a = turn(m.a, ang, 3 / 60);
      if (m.t >= m.wind) { this.strike(m, ang); m.state = 'recover'; m.t = 0; }
    }
    else if (m.state === 'recover') {
      if (m.t > T.RECOVER) { m.cool = m.coolBase; m.state = 'chase'; m.t = 0; }
    }
  }

  private separate() {
    const h = this.hero, live = this.monsters.filter(m => m.hp > 0);
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
        if (d < m && d > 0.01) { const k = (m - d) / d / 2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
      const dx = h.x - a.x, dy = h.y - a.y, d = Math.hypot(dx, dy), m = a.r + T.HERO_RADIUS;
      if (d < m && d > 0.01) {
        const k = (m - d) / d;
        if (a.type === 'boss') { h.x += dx * k; h.y += dy * k; }
        else { a.x -= dx * k * 0.5; a.y -= dy * k * 0.5; h.x += dx * k * 0.5; h.y += dy * k * 0.5; }
      }
    }
  }

  /* ------------------------------ one tick ------------------------------ */

  tick() {
    this.now++; this.modeT++;
    const h = this.hero;
    if (this.mode === 'down') {
      if (this.modeT > T.DOWN_TICKS) { this.resetHero(); this.mode = 'play'; this.spawnWave('TRY AGAIN!'); }
      return;
    }
    if (this.mode !== 'play') return;

    if (h.cd > 0) h.cd--; if (h.atk > 0) h.atk--; if (h.inv > 0) h.inv--; if (h.grace > 0) h.grace--; if (h.wobble > 0) h.wobble--;
    if (h.over > 0) h.over--; if (h.haste > 0) h.haste--;
    // the chain waits while there is nobody to parry
    if (h.chain > 0 && this.monsters.some(m => m.state !== 'spawn') && --h.chainT <= 0) this.breakChain();
    const mag = Math.hypot(this.mvx, this.mvy);
    h.moving = mag > 0.05;
    if (h.moving) {
      const sp = (h.shield ? T.HERO_SHIELD_SPEED : T.HERO_SPEED) * Math.min(1, mag) * (h.haste > 0 ? T.HASTE_SPEED : 1);
      h.x += (this.mvx / mag) * sp; h.y += (this.mvy / mag) * sp; h.walk++;
      if (h.atk <= 0) h.a = Math.atan2(this.mvy, this.mvx);
    }
    h.x += h.kx; h.y += h.ky; h.kx *= 0.9; h.ky *= 0.9;
    if (!h.shield && h.stam < T.HERO_PIPS) { h.stamT++; if (h.stamT > T.PIP_REFILL) { h.stam++; h.stamT = 0; } }

    for (const m of this.monsters) if (m.hp > 0) this.updateMonster(m);
    this.separate(); this.collide(h, T.HERO_RADIUS);

    // Shockwaves travel outward and can be parried wherever they reach the hero.
    for (const w of this.waves) {
      w.r += T.WAVE_SPEED;
      if (!w.hit && Math.hypot(w.x - h.x, w.y - h.y) <= w.r) {
        w.hit = true; const pk = this.incoming(w.el, w.from, null, 'slam');
        if (pk === 'perfect' || pk === 'parry') { this.ev({ type: 'fold', x: w.x, y: w.y, r: w.r, el: h.el }); w.r = w.max; }
      }
    }
    this.waves = this.waves.filter(w => w.r < w.max);

    for (const s of this.shots) {
      s.life--; s.x += s.vx; s.y += s.vy;
      if (Math.hypot(s.x, s.y) > T.ARENA + 30) s.life = 0;
      if (s.life <= 0) continue;
      if (!s.friendly) { if (Math.hypot(s.x - h.x, s.y - h.y) < T.SHOT_RADIUS) this.incoming(s.el, s.from, s, 'shot'); }
      else for (const m of this.monsters) {
        if (m.hp <= 0 || m.state === 'spawn' || s.struck?.includes(m.id)) continue;
        if (Math.hypot(s.x - m.x, s.y - m.y) < m.r + 4) {
          this.hurt(m, s.dmg); this.stun(m, s.dmg >= T.PERFECT_DAMAGE ? 150 : 72);
          this.ev({ type: 'sfx', name: 'hit' }); this.ev({ type: 'puff', x: s.x, y: s.y, el: s.el, light: true, n: 8, speed: 50 });
          this.knock(m, s.vx, s.vy, 1.2);
          if (s.sig === FIRE) m.burn = T.BURN;
          if (s.sig === METAL) { (s.struck ??= []).push(m.id); s.dmg = T.PIERCE_DAMAGE; } else s.life = 0;
          break;
        }
      }
    }
    this.shots = this.shots.filter(s => s.life > 0);
    this.monsters = this.monsters.filter(m => m.hp > 0);

    if (!this.monsters.length && this.mode === 'play') {
      if (this.nextT < 0) { this.nextT = T.NEXT_WAVE; if (this.wave < WAVES.length - 1) this.say(h.x, h.y, HERO_H, 'WAVE CLEAR!', 'green', true); }
      this.nextT--;
      if (this.nextT <= 0) {
        this.wave++;
        if (this.wave >= WAVES.length) { this.mode = 'win'; this.modeT = 0; this.ev({ type: 'sfx', name: 'win' }); }
        else { h.hp = Math.min(h.max, h.hp + 1); this.spawnWave(); }
      }
    }
  }
}
