import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { counterOf } from '../src/data/elements';
import { WAVES } from '../src/data/monsters';
import * as T from '../src/data/tuning';

const MINUTES = (n: number) => n * 60 * T.TICKS_PER_SECOND;

/** Picks the counter, walks up, swings, and taps Shield just before each attack lands. */
function smartBot(sim: Sim, lastTap: { at: number }) {
  const h = sim.hero;
  let target = null, bd = Infinity;
  for (const m of sim.monsters) { const d = Math.hypot(m.x - h.x, m.y - h.y); if (d < bd) { bd = d; target = m; } }
  if (target) {
    sim.setEl(counterOf(target.el));
    const dx = target.x - h.x, dy = target.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (d - target.r > 18) sim.setMove(dx / d, dy / d); else sim.setMove(0, 0);
    if (d - target.r <= T.SWING_REACH - 2) sim.attack();
  } else sim.setMove(0, 0);
  const th = sim.threat();
  if (th && th.ticks <= 5 && sim.now - lastTap.at > 20) { sim.shieldDown(); sim.shieldUp(); lastTap.at = sim.now; }
}

describe('bots', () => {
  it('smart bot clears all five waves without losing a heart', () => {
    const sim = new Sim(), lastTap = { at: -99 };
    let minHp = sim.hero.hp;
    for (let i = 0; i < MINUTES(6) && sim.mode !== 'win'; i++) {
      smartBot(sim, lastTap); sim.tick(); sim.events.length = 0;
      minHp = Math.min(minHp, sim.hero.hp);
      expect(sim.mode).not.toBe('down');
    }
    expect(sim.mode).toBe('win');
    expect(sim.wave).toBe(WAVES.length);
    expect(minHp).toBe(T.HERO_HEARTS);
    // The hook: even the best sword play must need the parry. If this fails, monsters die too fast to attack.
    expect(sim.best).toBeGreaterThanOrEqual(T.CHAIN_OVERDRIVE);
  });

  it('idle bot is defeated in every wave and the wave restarts cleanly', () => {
    for (let w = 0; w < WAVES.length; w++) {
      const sim = new Sim();
      sim.wave = w; sim.spawnWave();
      let sawDown = false, restarted = false;
      for (let i = 0; i < MINUTES(4) && !restarted; i++) {
        sim.tick(); sim.events.length = 0;
        if (sim.mode === 'down') sawDown = true;
        else if (sawDown && sim.mode === 'play') restarted = true;
      }
      expect(sawDown, `wave ${w + 1} never defeats an idle hero`).toBe(true);
      expect(restarted).toBe(true);
      expect(sim.wave).toBe(w);
      expect(sim.hero.hp).toBe(T.HERO_HEARTS);
      expect(sim.monsters.length).toBe(WAVES[w].list.length);
    }
  });

  it('the simulation is deterministic', () => {
    const run = () => {
      const sim = new Sim(), lastTap = { at: -99 };
      for (let i = 0; i < MINUTES(1); i++) { smartBot(sim, lastTap); sim.tick(); sim.events.length = 0; }
      return JSON.stringify([sim.hero.x, sim.hero.y, sim.wave, sim.monsters.map(m => [m.x, m.y, m.hp])]);
    };
    expect(run()).toBe(run());
  });
});
