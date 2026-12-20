// Every model in the game, baked at 3 pixels per world unit. The knight,
// golem, imp and Treant are .vox sculpts (see tools/); trees, rocks, crystals
// and shots are still made by formulas.

import { ELEMENTS } from '../data/elements';
import { Baked, bake, hash, hexToRgb, makeModel, shade } from './stack';
import { dataUrlToBytes, parseVox, voxToModel } from './vox';

// Every .vox file under src/assets, inlined into the build as base64.
const VOX = import.meta.glob('../assets/**/*.vox', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
function vox(name: string): string {
  const url = VOX[`../assets/${name}.vox`];
  if (!url) throw new Error(`missing sculpt: ${name}.vox`);
  return url;
}

// Palette slots 17, 18 and 19 in the sculpts are the element's dark, primary
// and light colours. Each sculpt is baked ONCE with those three slots painted
// as pure green, red and blue markers. The lighting only scales a marker's
// brightness, so each baked pixel can then be recoloured per element with its
// shading intact.
const MARK = 200;
const MARKERS: Record<number, [number, number, number]> = { 17: [0, MARK, 0], 18: [MARK, 0, 0], 19: [0, 0, MARK] };

function tint(b: Baked, el: number): Baked {
  const E = ELEMENTS[el], primary = hexToRgb(E.c), dark = hexToRgb(E.d), light = hexToRgb(E.l);
  const frames = b.frames.map(src => {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d')!, id = src.getContext('2d')!.getImageData(0, 0, src.width, src.height), d = id.data;
    for (let o = 0; o < d.length; o += 4) {
      if (!d[o + 3]) continue;
      const r = d[o], g = d[o + 1], bl = d[o + 2];
      const col = r && !g && !bl ? primary : g && !r && !bl ? dark : bl && !r && !g ? light : null;
      if (!col) continue;
      const f = (r || g || bl) / MARK;
      d[o] = Math.min(255, col[0] * f); d[o + 1] = Math.min(255, col[1] * f); d[o + 2] = Math.min(255, col[2] * f);
    }
    x.putImageData(id, 0, 0);
    return c;
  });
  return { ...b, frames };
}

const bakeMarked = (name: string) => bake(voxToModel(parseVox(dataUrlToBytes(vox(name))), i => MARKERS[i] ?? null));

/** A set of named poses, baked once and recoloured per element only when that element is first shown. */
export class PoseSet<P extends string> {
  private base: Record<string, Baked> = {};
  private cache: (Record<string, Baked> | undefined)[] = [];
  constructor(prefix: string, readonly poses: readonly P[]) {
    for (const p of poses) this.base[p] = bakeMarked(prefix + p);
  }
  get(el: number, pose: P): Baked {
    let set = this.cache[el];
    if (!set) {
      set = {};
      for (const p of this.poses) set[p] = tint(this.base[p], el);
      this.cache[el] = set;
    }
    return set[pose];
  }
}

export const KNIGHT_POSES = ['stand', 'step_h', 'step', 'step2_h', 'step2', 'swing0', 'swing', 'swing2', 'shield', 'hurt'] as const;
export type KnightPose = (typeof KNIGHT_POSES)[number];
export const GOLEM_POSES = ['', '_attack', '_walk1', '_walk2'] as const;
export const IMP_POSES = ['', '_attack', '_up', '_down'] as const;
export type GolemPose = (typeof GOLEM_POSES)[number];
export type ImpPose = (typeof IMP_POSES)[number];

// Scenery is still made by formulas, but sampled at half steps so it has the
// same pixel size as the sculpts: fn sees the old coordinates, in steps of 0.5.
function fine(w: number, d: number, h: number, fn: (x: number, y: number, z: number) => string | null) {
  return makeModel(w * 2 - 1, d * 2 - 1, h * 2, (x, y, z) => fn(x / 2, y / 2, z / 2));
}

function tree(v: number) {
  const base = ['#3f8f3a', '#2f7f55', '#5a9a2e'][v % 3], light = shade(base, 1.3), dark = shade(base, 0.7);
  return fine(25, 25, 36, (x, y, z) => {
    const rr = x * x + y * y;
    if (z <= 2) { const lobe = 3 + 2.2 * Math.max(0, Math.cos(Math.atan2(y, x) * 4 + v)) - z * 0.5; return rr <= lobe * lobe ? '#5a3a20' : null; }
    if (z <= 15) return rr <= 7 ? (hash(x, y, z >> 1) % 4 === 0 ? '#4a2f18' : '#6b4526') : null;
    const blob = (cx: number, cy: number, cz: number, r: number) => { const dx = x - cx, dy = y - cy, dz = z - cz; return dx * dx + dy * dy + dz * dz * 1.2 <= r * r; };
    if (blob(0, 0, 25, 10) || blob(5, 4, 20, 6) || blob(-5, 3, 21, 6) || blob(1, -6, 20, 6) || blob(-3, -3, 29, 6)) {
      const k = hash((x + v) >> 1, y >> 1, z >> 1) % 7; return k === 0 ? light : k <= 2 ? dark : base;
    }
    return null;
  });
}

function pine() {
  return fine(21, 21, 38, (x, y, z) => {
    const rr = x * x + y * y;
    if (z <= 5) return rr <= 5 ? '#5a3a20' : null;
    const k = (z - 6) % 8, tier = Math.floor((z - 6) / 8), rad = 9.5 - tier * 2 - k * 0.9;
    return rad > 0 && rr <= rad * rad ? (hash(x >> 1, y >> 1, z) % 5 === 0 ? '#2f7350' : k === 0 ? '#174a30' : '#1f5a3c') : null;
  });
}

function rock() {
  return fine(19, 19, 10, (x, y, z) => {
    if ((x * x) / 72 + (y * y) / 56 + (z * z) / 81 > 1 || (x > 5 && y < -3) || (x < -6 && y > 4 && z > 4)) return null;
    if (z >= 6 && hash(x >> 1, y >> 1, 2) % 3 === 0) return '#6f8f4a';                         // moss
    const k = hash(x >> 1, y >> 1, z >> 1) % 6; return k === 0 ? '#9299a4' : k === 1 ? '#666d79' : '#7b838f';
  });
}

function crystal() {
  return fine(13, 13, 24, (x, y, z) => {
    const rad = z < 16 ? 4 : 4 - (z - 15) * 0.55;
    if (Math.abs(x) + Math.abs(y) <= rad) return ((Math.floor(x + y + z) % 3) + 3) % 3 === 0 ? '#c9fff5' : x + y > 0 ? '#3fc2b0' : '#5fe0cc';
    return z <= 2 && x * x + y * y <= 22 ? '#59616d' : null;
  });
}

function orb(el: number) {
  const E = ELEMENTS[el];
  return fine(9, 9, 9, (x, y, z) => { const dz = z - 4, r = x * x + y * y + dz * dz; return r <= 12 ? (r <= 4 ? '#ffffff' : r <= 8 ? E.l : E.c) : null; });
}

export interface Bakes {
  knight: PoseSet<KnightPose>[];      // [boy, girl]
  golem: PoseSet<GolemPose>;
  imp: PoseSet<ImpPose>;
  boss: Baked[];                      // [idle, attack]
  orb: Baked[]; trees: Baked[]; rock: Baked; crystal: Baked;
}

export function bakeAll(): Bakes {
  return {
    knight: [new PoseSet('knight/boy_', KNIGHT_POSES), new PoseSet('knight/girl_', KNIGHT_POSES)],
    golem: new PoseSet('monsters/golem', GOLEM_POSES),
    imp: new PoseSet('monsters/imp', IMP_POSES),
    boss: ['monsters/treant', 'monsters/treant_attack'].map(n => bake(voxToModel(parseVox(dataUrlToBytes(vox(n)))))),
    orb: [0, 1, 2, 3, 4].map(e => bake(orb(e))),
    trees: [tree(0), tree(1), tree(2), pine()].map(bake),
    rock: bake(rock()),
    crystal: bake(crystal()),
  };
}
