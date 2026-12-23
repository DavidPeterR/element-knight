import { WATER, FIRE, METAL, EARTH, AIR } from './elements';

export type MonsterType = 'golem' | 'imp' | 'boss';

export interface MonsterDef {
  hp: number;
  r: number;        // body radius
  speed: number;    // pixels per tick
  reach: number;    // golem/boss: slam when the hero is this close
  wind: number;     // wind-up ticks (bible: at least 45, bosses at least 66)
  waveMax: number;  // how far its shockwave travels
  cool: number;     // ticks between attacks
}

export const MONSTERS: Record<MonsterType, MonsterDef> = {
  golem: { hp: 12, r: 8,  speed: 24 / 60, reach: 24, wind: 57, waveMax: 150, cool: 60 },
  imp:   { hp: 7,  r: 6,  speed: 30 / 60, reach: 0,  wind: 45, waveMax: 0,   cool: 138 },
  boss:  { hp: 90, r: 14, speed: 13 / 60, reach: 38, wind: 69, waveMax: 320, cool: 78 },
};

export const IMP_NEAR = 44, IMP_FAR = 64, BOSS_SPREAD_MIN = 62;

export interface WaveDef { tip: string; list: [MonsterType, number][] }

/** The arena build: five waves. Rooms replace this in Milestone 3. */
export const WAVES: WaveDef[] = [
  { tip: 'METAL BEATS EARTH', list: [['golem', EARTH]] },
  { tip: 'WATER BEATS FIRE', list: [['imp', FIRE], ['imp', FIRE]] },
  { tip: 'FIRE BEATS METAL', list: [['golem', METAL], ['imp', AIR]] },
  { tip: 'AIR BEATS WATER', list: [['golem', WATER], ['imp', EARTH], ['golem', FIRE]] },
  { tip: 'PARRY HIS SHOCKWAVE', list: [['boss', EARTH]] },
];

/** Solid scenery the hero and monsters bump into: x, y, radius, kind. */
export const SOLIDS: { x: number; y: number; r: number; kind: 'rock' | 'crystal' | 'tree' }[] = [
  { x: -62, y: -34, r: 8, kind: 'rock' }, { x: 72, y: 18, r: 8, kind: 'rock' },
  { x: -22, y: -92, r: 4, kind: 'crystal' }, { x: 44, y: 96, r: 4, kind: 'crystal' },
  { x: 96, y: -74, r: 4, kind: 'tree' }, { x: -100, y: 62, r: 4, kind: 'tree' },
];

/** A level as the counter-first check sees it: what the hero owns, room by room. */
export interface LevelPlan { name: string; startElements: number[]; rooms: { grants?: number; monsters: number[] }[] }

export const ARENA_PLAN: LevelPlan = {
  name: 'Arena build',
  startElements: [WATER, FIRE, METAL, EARTH, AIR],
  rooms: WAVES.map(w => ({ monsters: w.list.map(([, el]) => el) })),
};
