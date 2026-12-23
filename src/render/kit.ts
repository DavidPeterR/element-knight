// The modelling kit. Characters and scenery are built from smooth primitives
// with colours stored per vertex, then merged, so one body part is one or two
// draw calls however many shapes it is made of.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent easing towards a target. */
export const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
/** Repeatable random numbers, so the world looks the same every time. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** matte: cloth, skin, bark. metal: armour. el: element colour. glow and elGlow: unlit. */
export type MatKey = 'matte' | 'metal' | 'el' | 'glow' | 'elGlow';

/** One character's materials. Each character owns a set, so it can flash or change element alone. */
export class Mats {
  matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });
  metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 });
  el = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 });
  glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  elGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
  setElement(c: string, l: string) { this.el.color.set(c); this.elGlow.color.set(l); }
  flash(k: number) {
    for (const m of [this.matte, this.metal, this.el]) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = k; }
  }
}

type V3 = [number, number, number];
export interface Place { p?: V3; r?: V3; s?: V3 | number; /** colour at the bottom, with the heights to blend between */ grad?: [string, number, number] }

const C = new THREE.Color(), C2 = new THREE.Color();

/** A rigid body part: add shapes, then build it into as few meshes as possible. */
export class Part {
  private bins = new Map<MatKey, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, color: string, mat: MatKey = 'matte', at: Place = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = at.s === undefined ? [1, 1, 1] : typeof at.s === 'number' ? [at.s, at.s, at.s] : at.s;
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...(at.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at.r ?? [0, 0, 0]))), new THREE.Vector3(s[0], s[1], s[2])));
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    C.set(color); if (at.grad) C2.set(at.grad[0]);
    for (let i = 0; i < pos.count; i++) {
      let r = C.r, gg = C.g, b = C.b;
      if (at.grad) { const t = smooth((pos.getY(i) - at.grad[1]) / (at.grad[2] - at.grad[1])); r = lerp(C2.r, r, t); gg = lerp(C2.g, gg, t); b = lerp(C2.b, b, t); }
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat)!.push(g);
    return this;
  }
  /** Merge into finished geometry. Keep the result to stamp out copies cheaply. */
  bake(): Baked { return [...this.bins].map(([key, list]) => [key, mergeVertices(mergeGeometries(list)!, 1e-3)]); }
  build(mats: Mats, into = new THREE.Group()): THREE.Group { return assemble(this.bake(), mats, into); }
}
export type Baked = [MatKey, THREE.BufferGeometry][];
export function assemble(parts: Baked, mats: Mats, into = new THREE.Group()): THREE.Group {
    for (const [key, geo] of parts) {
      const mesh = new THREE.Mesh(geo, mats[key]);
      mesh.castShadow = key !== 'glow' && key !== 'elGlow'; mesh.receiveShadow = mesh.castShadow;
      into.add(mesh);
    }
    return into;
}

/* ------------------------------ shapes ------------------------------ */

export const ball = (r: number, detail = 20) => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7));
export const box = (w: number, h: number, d: number, r = 0.4) => new RoundedBoxGeometry(w, h, d, 2, r);
export const pill = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 5, 14);
export const cone = (r: number, h: number, n = 14) => new THREE.ConeGeometry(r, h, n);
export const tube = (r0: number, r1: number, h: number, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
export const ring = (r: number, t: number, arc = TAU) => new THREE.TorusGeometry(r, t, 10, 30, arc);
export const lathe = (pts: [number, number][], n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** A bent limb through the given points, thinning from r0 to r1. */
export function limb(points: V3[], r0: number, r1: number, segs = 14, sides = 9): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, segs, 1, sides, false), pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c); const r = lerp(r0, r1, i / segs);
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
const wobble = (x: number, y: number, z: number, s: number) =>
  Math.sin(x * 1.7 + s) * Math.sin(y * 1.9 + s * 1.3) * Math.sin(z * 1.6 + s * 0.7) + 0.5 * Math.sin(x * 3.7 + y * 3.1 + s) * Math.sin(z * 3.9 - s);
/** A chiselled boulder with crisp facets. */
export function boulder(r: number, seed: number, rough = 0.16, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); const k = r * (1 + rough * wobble(v.x * 2, v.y * 2, v.z * 2, seed) * 1.6);
    pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
/** A soft, lumpy ball for leaves. */
export function clump(r: number, seed: number, lump = 0.13, detail = 4): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); const k = r * (1 + lump * wobble(v.x * 3.4, v.y * 3.4, v.z * 3.4, seed));
    pos.setXYZ(i, v.x * k, v.y * k * 0.9, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function facet(g: THREE.BufferGeometry): THREE.BufferGeometry { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }
export { mergeGeometries };
