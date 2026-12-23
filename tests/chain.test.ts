import { describe, expect, it } from 'vitest';
import { Sim, makeMonster, Monster } from '../src/sim/sim';
import { AIR, EARTH, FIRE, METAL, WATER } from '../src/data/elements';
import { MonsterType } from '../src/data/monsters';
import * as T from '../src/data/tuning';

/** An empty world with the given monsters, none of which will act by themselves. */
function world(heroEl: number, list: [MonsterType, number, number, number][]): { sim: Sim; ms: Monster[] } {
  const sim = new Sim(); sim.events = [];
  sim.hero.x = 0; sim.hero.y = 0; sim.hero.el = heroEl;
  const ms = list.map(([t, el, x, y], i) => { const m = makeMonster(t, el, x, y, 100 + i); m.state = 'stun'; m.stunDur = 1e9; m.hp = m.max = 500; return m; });
  sim.monsters = ms; sim.shots = []; sim.waves = [];
  return { sim, ms };
}
/** Monster `m` slams, and the hero parries on time (or stands still). */
function slam(sim: Sim, m: Monster, parry = true) {
  m.state = 'wind'; m.atkKind = 'slam'; m.t = m.wind - 1; m.chill = 0;
  sim.hero.x = sim.hero.y = 0; sim.hero.inv = 0; sim.hero.grace = 0;
  for (let i = 0; i < 400; i++) {
    const th = sim.threat();
    if (parry && th && th.ticks <= 3) { sim.shieldDown(); sim.shieldUp(); parry = false; }
    const waiting = m.state === 'wind' || sim.waves.some(w => !w.hit);
    sim.tick();
    if (!waiting) break;
  }
  for (const o of sim.monsters) { o.state = 'stun'; o.t = 0; o.stunDur = 1e9; }
}
const events = (sim: Sim, type: string) => sim.events.filter(e => e.type === type);

describe('parry chain', () => {
  it('counts parries, plays a rising note, and remembers the best', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 40, 0]]);
    for (let i = 1; i <= 4; i++) { slam(sim, ms[0]); expect(sim.hero.chain).toBe(i); }
    expect(events(sim, 'note').map(e => (e as { n: number }).n)).toEqual([1, 2, 3, 4]);
    expect(sim.best).toBe(4);
  });
  it('a guard keeps the chain but adds nothing', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 40, 0]]);
    slam(sim, ms[0]); sim.hero.el = AIR; slam(sim, ms[0]);     // Earth beats Air
    expect(sim.hero.chain).toBe(1);
  });
  it('ends when the hero is hurt, but the best stays', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 40, 0]]);
    slam(sim, ms[0]); slam(sim, ms[0]); slam(sim, ms[0], false);
    expect(sim.hero.chain).toBe(0); expect(sim.best).toBe(2);
    expect(events(sim, 'chainEnd').length).toBe(1);
  });
  it('runs out after six quiet seconds, and a sword hit keeps it alive', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 18, 0]]);
    slam(sim, ms[0]);
    for (let i = 0; i < T.CHAIN_KEEP - 20; i++) sim.tick();
    sim.hero.x = ms[0].x - 18; sim.hero.y = ms[0].y; sim.attack();
    for (let i = 0; i < T.CHAIN_KEEP - 20; i++) sim.tick();
    expect(sim.hero.chain).toBe(1);
    for (let i = 0; i < 40; i++) sim.tick();
    expect(sim.hero.chain).toBe(0);
  });
  it('waits between waves, when there is nobody to parry', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 40, 0]]);
    slam(sim, ms[0]); const left = sim.hero.chainT;
    ms[0].state = 'spawn'; ms[0].t = -500;
    for (let i = 0; i < 400; i++) sim.tick();
    expect(sim.hero.chainT).toBe(left);
  });
  it('from 2 every answer deals 1 more, and only from 3 does an ordinary parry fire the signature', () => {
    const { sim, ms } = world(FIRE, [['golem', EARTH, 40, 0]]), g = ms[0];
    slam(sim, g); expect(g.hp).toBe(500); expect(g.burn).toBe(0);
    slam(sim, g); expect(g.hp).toBe(499); expect(g.burn).toBe(0);
    slam(sim, g); expect(g.hp).toBe(498); expect(g.burn).toBeGreaterThan(0);
  });
  it('every fifth parry starts Overdrive, when every parry is perfect and every hit is super', () => {
    const { sim, ms } = world(AIR, [['golem', FIRE, 40, 0]]), g = ms[0];
    for (let i = 0; i < 4; i++) slam(sim, g);
    expect(sim.hero.over).toBe(0);
    slam(sim, g); expect(sim.hero.over).toBeGreaterThan(T.OVERDRIVE - 10); expect(sim.hero.chain).toBe(5);
    sim.hero.el = METAL; g.crack = false; const hp = g.hp;      // Fire beats Metal: normally only a guard
    slam(sim, g); expect(g.hp).toBe(hp - T.PERFECT_DAMAGE - 1);
    sim.hero.x = g.x - 18; sim.hero.y = g.y; sim.hero.cd = 0; const before = g.hp; sim.attack(); expect(g.hp).toBe(before - 3);
    for (let i = 0; i < 3; i++) slam(sim, g);
    expect(sim.hero.chain).toBe(9); slam(sim, g); expect(sim.hero.over).toBeGreaterThan(T.OVERDRIVE - 10);
  });
});

describe('element signatures on a perfect parry', () => {
  it('Water chills nearby monsters to half speed, and the parry cue still tells the truth', () => {
    const { sim, ms } = world(WATER, [['golem', FIRE, 40, 0], ['golem', EARTH, -40, 0], ['golem', EARTH, 0, 140]]);
    slam(sim, ms[0]);
    expect(ms[0].chill).toBeGreaterThan(0); expect(ms[1].chill).toBeGreaterThan(0); expect(ms[2].chill).toBe(0);
    ms[1].state = 'wind'; ms[1].t = 0; ms[1].atkKind = 'slam';
    const said = sim.threat()!.ticks; let n = 0; const hearts = sim.hero.hp;
    while (sim.hero.hp === hearts && n < 500) { sim.tick(); n++; }
    expect(Math.abs(n - said)).toBeLessThanOrEqual(3); expect(said).toBeGreaterThan(ms[1].wind * 1.5);
  });
  it('Fire burns the attacker three times', () => {
    const { sim, ms } = world(FIRE, [['golem', METAL, 40, 0]]);
    slam(sim, ms[0]); for (let i = 0; i < T.BURN + 5; i++) sim.tick();
    expect(ms[0].hp).toBe(500 - T.PERFECT_DAMAGE - 3 * T.BURN_DAMAGE);
  });
  it('Metal pierces everything behind the attacker and nothing else', () => {
    const { sim, ms } = world(METAL, [['golem', EARTH, 40, 0], ['golem', EARTH, 90, 5], ['golem', EARTH, 0, 60], ['golem', EARTH, -60, 0]]);
    slam(sim, ms[0]);
    expect(ms.map(m => 500 - m.hp)).toEqual([3, T.PIERCE_DAMAGE, 0, 0]);
  });
  it('Metal also carries a returned shot through the first monster', () => {
    const { sim, ms } = world(METAL, [['imp', EARTH, 40, 0], ['imp', EARTH, 90, 0]]);
    sim.shots = [{ x: 14, y: 0, vx: -T.SHOT_SPEED, vy: 0, el: EARTH, from: ms[0], friendly: false, dmg: 1, life: 300 }];
    sim.shieldDown(); for (let i = 0; i < 90; i++) sim.tick();
    expect(ms.map(m => 500 - m.hp)).toEqual([3, T.PIERCE_DAMAGE]);
  });
  it('Earth makes the next hit on each nearby monster double, once', () => {
    const { sim, ms } = world(EARTH, [['golem', AIR, 40, 0], ['golem', FIRE, 18, 0]]);
    slam(sim, ms[0]); expect(ms[1].crack).toBe(true);
    const b = ms[1], hp = b.hp;
    for (const want of [2, 1]) { sim.hero.x = b.x - 16; sim.hero.y = b.y; sim.hero.cd = 0; const was = b.hp; sim.attack(); expect(was - b.hp).toBe(want); }
    expect(b.hp).toBe(hp - 3);
  });
  it('Air throws nearby monsters back and speeds the hero up', () => {
    const { sim, ms } = world(AIR, [['golem', WATER, 40, 0], ['golem', FIRE, -30, 0]]);
    slam(sim, ms[0]); for (let i = 0; i < 40; i++) sim.tick();
    expect(ms[1].x).toBeLessThan(-50); expect(sim.hero.haste).toBeGreaterThan(0);
  });
});
