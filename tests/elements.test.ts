import { describe, expect, it } from 'vitest';
import { DAMAGE, SUPER, NORMAL, WEAK, beats, counterOf, WATER, FIRE, METAL, EARTH, AIR } from '../src/data/elements';
import { ARENA_PLAN, LevelPlan } from '../src/data/monsters';

describe('element table', () => {
  it('is 5 x 5 and holds only x3, x1 and x0.5', () => {
    expect(DAMAGE.length).toBe(5);
    for (const row of DAMAGE) {
      expect(row.length).toBe(5);
      for (const v of row) expect([SUPER, NORMAL, WEAK]).toContain(v);
    }
  });

  it('every element beats exactly one other and loses to exactly one other', () => {
    for (let a = 0; a < 5; a++) {
      expect(DAMAGE[a].filter(v => v === SUPER).length).toBe(1);
      expect(DAMAGE.filter(row => row[a] === SUPER).length).toBe(1);
    }
  });

  it('all 25 pairs match the bible', () => {
    const loop: [number, number][] = [[WATER, FIRE], [FIRE, METAL], [METAL, EARTH], [EARTH, AIR], [AIR, WATER]];
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
      const expected = loop.some(([x, y]) => x === a && y === b) ? SUPER      // a beats b
        : a === b ? WEAK                                                      // same element
        : loop.some(([x, y]) => x === b && y === a) ? WEAK                    // b beats a
        : NORMAL;
      expect(DAMAGE[a][b], `attacker ${a} on target ${b}`).toBe(expected);
    }
  });

  it('a monster hit with its own element takes x0.5', () => {
    for (let el = 0; el < 5; el++) expect(DAMAGE[el][el]).toBe(WEAK);
  });

  it('counterOf agrees with beats', () => {
    for (let el = 0; el < 5; el++) expect(beats(counterOf(el), el)).toBe(true);
  });
});

/** Walk a level's rooms in order: the hero must own each monster's counter on entering its room. */
export function counterFirstViolations(plan: LevelPlan): string[] {
  const owned = new Set(plan.startElements), out: string[] = [];
  plan.rooms.forEach((room, i) => {
    for (const el of room.monsters) if (!owned.has(counterOf(el))) out.push(`${plan.name} room ${i + 1}: no counter for element ${el}`);
    if (room.grants !== undefined) owned.add(room.grants);
  });
  return out;
}

describe('counter-first rule', () => {
  it('holds for every level plan in the build', () => {
    expect(counterFirstViolations(ARENA_PLAN)).toEqual([]);
  });
  it('catches a level that tests an element before granting its counter', () => {
    const bad: LevelPlan = { name: 'bad', startElements: [METAL], rooms: [{ monsters: [EARTH] }, { monsters: [METAL] }, { grants: FIRE, monsters: [] }] };
    expect(counterFirstViolations(bad).length).toBe(1);
  });
});
