import { describe, expect, it } from 'vitest';
import { Sim, makeMonster, Monster } from '../src/sim/sim';
import { AIR, EARTH, FIRE, METAL, WATER } from '../src/data/elements';
import * as T from '../src/data/tuning';

/** A fresh world with one golem `dist` pixels from the hero, about to slam. */
function slamAt(dist: number, heroEl: number, golemEl = EARTH): { sim: Sim; golem: Monster } {
  const sim = new Sim();
  sim.events = [];
  sim.hero.x = 0; sim.hero.y = 0; sim.hero.el = heroEl;
  const golem = makeMonster('golem', golemEl, dist, 0, 99);
  golem.state = 'wind'; golem.atkKind = 'slam'; golem.t = golem.wind - 1;
  sim.monsters = [golem]; sim.shots = []; sim.waves = [];
  return { sim, golem };
}
/** Run until the attack is `lead` ticks from landing, tap, then run until it has landed. */
function tapAndResolve(sim: Sim, lead: number) {
  for (let i = 0; i < 600; i++) { const th = sim.threat(); if (!th || th.ticks <= lead) break; sim.tick(); }
  sim.shieldDown(); sim.shieldUp();
  for (let i = 0; i < lead + 4; i++) sim.tick();
}

describe('rule 1: the parry works anywhere', () => {
  for (const dist of [12, 60, 120]) {
    it(`parries a shockwave ${dist} px from the monster and stuns it on the same tick`, () => {
      const { sim, golem } = slamAt(dist, FIRE);            // Fire vs Earth: neutral
      for (let i = 0; i < 600; i++) { const th = sim.threat(); if (!th || th.ticks <= 3) break; sim.tick(); }
      sim.shieldDown(); sim.shieldUp();
      let stunnedOnHitTick = false;
      for (let i = 0; i < 8; i++) {
        const before = sim.waves.some(w => !w.hit);
        sim.tick();
        if (before && sim.waves.every(w => w.hit)) stunnedOnHitTick = golem.state === 'stun';
      }
      expect(sim.hero.hp).toBe(T.HERO_HEARTS);
      expect(stunnedOnHitTick).toBe(true);
      expect(sim.events.some(e => e.type === 'pulse')).toBe(true);
    });
  }

  it('the shockwave still hurts at 120 px when nobody parries', () => {
    const { sim } = slamAt(120, FIRE);
    for (let i = 0; i < 200; i++) sim.tick();
    expect(sim.hero.hp).toBe(T.HERO_HEARTS - 1);
  });

  it('a Perfect Parry (winning element) deals 3 and stuns for longer', () => {
    const { sim, golem } = slamAt(40, METAL);               // Metal beats Earth
    tapAndResolve(sim, 3);
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
    expect(golem.hp).toBe(golem.max - T.PERFECT_DAMAGE);
    expect(golem.stunDur).toBe(T.STUN_PERFECT);
  });

  it('a Guard (losing element) takes no damage and does not stun', () => {
    const { sim, golem } = slamAt(40, AIR);                 // Earth beats Air
    tapAndResolve(sim, 3);
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
    expect(golem.state).not.toBe('stun');
  });

  it('the whole parry window works, and a tap just outside it does not', () => {
    const inside = slamAt(60, FIRE); tapAndResolve(inside.sim, T.PARRY - 1);
    expect(inside.sim.hero.hp).toBe(T.HERO_HEARTS);
    const outside = slamAt(60, FIRE); tapAndResolve(outside.sim, T.PARRY + 6);
    expect(outside.sim.hero.hp).toBe(T.HERO_HEARTS - 1);
  });

  it('an early tap followed by a well-timed tap still parries', () => {
    const { sim } = slamAt(60, FIRE);
    for (let i = 0; i < 600; i++) { const th = sim.threat(); if (!th || th.ticks <= T.PARRY + 15) break; sim.tick(); }
    sim.shieldDown(); sim.shieldUp();                       // too early
    for (let i = 0; i < 12; i++) sim.tick();
    sim.shieldDown(); sim.shieldUp();                       // panic tap, on time
    for (let i = 0; i < 30; i++) sim.tick();
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
  });

  it('mashing triggers the wobble and the parry fails', () => {
    const { sim } = slamAt(60, FIRE);
    for (let i = 0; i < 600; i++) { const th = sim.threat(); if (!th || th.ticks <= 14) break; sim.tick(); }
    for (let k = 0; k < T.MASH_TAPS; k++) { sim.shieldDown(); sim.shieldUp(); sim.tick(); sim.tick(); }
    expect(sim.hero.wobble).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) sim.tick();
    expect(sim.hero.hp).toBe(T.HERO_HEARTS - 1);
  });

  it('a parried shot flies back and hurts the monster that fired it', () => {
    const sim = new Sim();
    sim.hero.x = 0; sim.hero.y = 0; sim.hero.el = WATER;    // Water beats Fire
    const imp = makeMonster('imp', FIRE, 100, 0, 77);
    imp.state = 'wind'; imp.atkKind = 'shot'; imp.t = imp.wind - 1;
    sim.monsters = [imp]; sim.shots = []; sim.waves = [];
    sim.tick();
    expect(sim.shots.length).toBe(1);
    imp.state = 'stun'; imp.stunDur = 9999;                 // hold it still for the test
    tapAndResolve(sim, 3);
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
    for (let i = 0; i < 120; i++) sim.tick();
    expect(imp.hp).toBe(imp.max - T.PERFECT_DAMAGE);
  });

  it('one tap parries a three-shot spread', () => {
    const sim = new Sim();
    sim.hero.x = 0; sim.hero.y = 0; sim.hero.el = FIRE;
    const boss = makeMonster('boss', EARTH, 30, 0, 55);
    boss.state = 'stun'; boss.stunDur = 9999;
    sim.monsters = [boss]; sim.waves = [];
    sim.shots = [-6, 0, 6].map(off => ({ x: 40 + Math.abs(off), y: off, vx: -T.SHOT_SPEED, vy: 0, el: EARTH, from: boss, friendly: false, dmg: 1, life: 300 }));
    tapAndResolve(sim, 3);
    for (let i = 0; i < 20; i++) sim.tick();
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
  });

  it('holding the shield blocks and spends a pip', () => {
    const { sim } = slamAt(60, FIRE);
    sim.shieldDown();
    for (let i = 0; i < 60; i++) sim.tick();                // the tap window has long passed: this is a block
    expect(sim.hero.hp).toBe(T.HERO_HEARTS);
    expect(sim.hero.stam).toBe(T.HERO_PIPS - 1);
  });
});
