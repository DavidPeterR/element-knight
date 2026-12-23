// The clearing: a paved ring of stones, grass, trees, ruins. Built once from
// merged and instanced meshes, so the whole place is a few dozen draw calls.

import * as THREE from 'three';
import { ELEMENTS } from '../data/elements';
import { SOLIDS } from '../data/monsters';
import * as T from '../data/tuning';
import { Baked, Mats, Part, assemble, TAU, boulder, clump, cone, facet, limb, lerp, mergeGeometries, rng, tube } from './kit';

export const HAZE = '#9cc9b4';

/** A tree or pillar that fades when it stands between the camera and the hero. */
export interface Tall { x: number; z: number; h: number; mats: Mats; sway: THREE.Object3D | null; seed: number; fade: number }

const windTime = { value: 0 };

/** One curved paving stone, bevelled, lying flat with its top at y = 0. */
function paver(r0: number, r1: number, a0: number, a1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = Math.max(2, Math.ceil(((a1 - a0) * r1) / 9));
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); (i ? s.lineTo(Math.cos(a) * r1, Math.sin(a) * r1) : s.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)); }
  for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: true, bevelSize: 0.55, bevelThickness: 0.45, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(Math.PI / 2); g.deleteAttribute('uv');         // the front face becomes the underside, so lift by the bevel
  g.translate(0, -0.45, 0);
  return g;
}
function paint(g: THREE.BufferGeometry, c: THREE.Color) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

export class World {
  group = new THREE.Group();
  talls: Tall[] = [];
  private gems: THREE.MeshStandardMaterial[] = [];

  constructor() {
    const r = rng(21), G = this.group, still = new Mats();

    /* ---------- ground ---------- */
    const land = new THREE.CircleGeometry(620, 72, 0, TAU); land.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(new THREE.RingGeometry(0, 620, 64, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    land.dispose();
    const gp = ground.geometry.attributes.position, gc = new Float32Array(gp.count * 3), g1 = new THREE.Color('#4f9142'), g2 = new THREE.Color('#35743a'), g3 = new THREE.Color('#6aa849'), soil = new THREE.Color('#41592f'), c = new THREE.Color();
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z), n = Math.sin(x * 0.031 + 1) * Math.sin(z * 0.027) + 0.5 * Math.sin(x * 0.07 + z * 0.05);
      c.copy(g1).lerp(n > 0 ? g3 : g2, Math.min(1, Math.abs(n)) * 0.75); if (d < T.ARENA + 4) c.copy(soil).lerp(g2, 0.25 + n * 0.2);
      gc.set([c.r, c.g, c.b], i * 3);
      gp.setY(i, d < T.ARENA + 14 ? -0.75 : -0.75 + Math.min(1, (d - T.ARENA - 14) / 60) * (3 + n * 4));
    }
    ground.geometry.setAttribute('color', new THREE.BufferAttribute(gc, 3)); ground.geometry.computeVertexNormals(); ground.receiveShadow = true; G.add(ground);
    const heightAt = (d: number, x: number, z: number) => (d < T.ARENA + 14 ? -0.75 : -0.75 + Math.min(1, (d - T.ARENA - 14) / 60) * (3 + (Math.sin(x * 0.031 + 1) * Math.sin(z * 0.027) + 0.5 * Math.sin(x * 0.07 + z * 0.05)) * 4));

    /* ---------- paving: rings of curved stones with grass in the joints ---------- */
    const stones: THREE.BufferGeometry[] = [], tones = ['#8b8a7c', '#7f8175', '#979382', '#7a8070', '#88806f']   // muted, so characters stand out;
    const gaps: [number, number][] = [];
    let r0 = 25.6;
    for (let k = 0; r0 < T.ARENA - 6; k++) {
      const wide = 13 + (k % 3) * 1.6, r1 = Math.min(r0 + wide, T.ARENA - 3), n = Math.round((TAU * (r0 + r1)) / 2 / (17 + (k % 2) * 3)), off = r() * TAU;
      for (let i = 0; i < n; i++) {
        const j0 = (r() - 0.5) * 0.12, a0 = off + ((i + 0) / n) * TAU, a1 = off + ((i + 1) / n) * TAU, pad = 0.95 / r0, mid = (a0 + a1) / 2;
        if (r() < 0.035 + (r0 / T.ARENA) * 0.07) { gaps.push([Math.cos(mid) * (r0 + r1) / 2, Math.sin(mid) * (r0 + r1) / 2]); continue; }   // a missing stone, grown over
        const g = paver(r0 + 0.95, r1 - 0.95, a0 + pad, a1 - pad);
        c.set(tones[Math.floor(r() * tones.length)]).multiplyScalar(0.9 + r() * 0.17); if (r() < 0.16) c.lerp(new THREE.Color('#64804a'), 0.45);
        // the extrusion was rotated, so sim-space angle a runs the other way round: harmless for a ring
        g.translate(0, j0 - 0.05, 0); stones.push(paint(g, c));
      }
      r0 = r1;
    }
    // the kerb
    const kn = 58;
    for (let i = 0; i < kn; i++) { const a0 = (i / kn) * TAU, g = paver(T.ARENA - 1.5, T.ARENA + 6.5, a0 + 0.006, a0 + TAU / kn - 0.006); g.translate(0, 1.5 + r() * 0.5, 0); stones.push(paint(g, c.set('#aba595').multiplyScalar(0.9 + r() * 0.12))); }
    // the medallion: a disc, a ring, five gems
    const disc = facet(tube(24, 24.8, 1.6, 48)); disc.translate(0, -0.75, 0); disc.deleteAttribute('uv'); stones.push(paint(disc, c.set('#9c9789')));
    const inner = facet(tube(9, 9.4, 1.6, 40)); inner.translate(0, -0.45, 0); inner.deleteAttribute('uv'); stones.push(paint(inner, c.set('#77766c')));
    const paving = new THREE.Mesh(mergeGeometries(stones)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })); paving.receiveShadow = true; G.add(paving);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 5, mat = new THREE.MeshStandardMaterial({ color: ELEMENTS[k].c, roughness: 0.25, emissive: ELEMENTS[k].c, emissiveIntensity: 0.25 });
      const gem = new THREE.Mesh(facet(tube(2.4, 3.1, 0.9, 6)), mat); gem.position.set(Math.cos(a) * 17, 0.25, Math.sin(a) * 17); gem.receiveShadow = true; G.add(gem); this.gems.push(mat);
      const seat = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.5, 8, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9a93a', roughness: 0.35, metalness: 0.6 })); seat.position.copy(gem.position).setY(0.15); G.add(seat);
    }

    /* ---------- grass tufts and flowers, waving in the wind ---------- */
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, l = 0.5 + (i % 3) * 0.25, g = new THREE.BufferGeometry(), dx = Math.cos(a), dz = Math.sin(a), h = 2.6 + (i % 3) * 0.9;
      g.setAttribute('position', new THREE.Float32BufferAttribute([dx * l - dz * 0.35, 0, dz * l + dx * 0.35, dx * l + dz * 0.35, 0, dz * l - dx * 0.35, dx * (l + 1.2), h, dz * (l + 1.2)], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute([0.42, 0.55, 0.42, 0.42, 0.55, 0.42, 1, 1, 0.9], 3)); blades.push(g);
    }
    const wind = (m: THREE.MeshStandardMaterial) => {
      m.onBeforeCompile = s => {
        s.uniforms.uWind = windTime;
        s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float bend = sin(uWind * 2.1 + ip.x * 0.06 + ip.z * 0.045) * 0.16 * position.y;
           transformed.x += bend; transformed.z += bend * 0.6;`);
      };
      return m;
    };
    const NT = 900, tuft = new THREE.InstancedMesh(mergeGeometries(blades)!, wind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })), NT);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), greens = ['#63a944', '#82c152', '#4a923f', '#9ccf5e'];
    const put = (mesh: THREE.InstancedMesh, i: number, x: number, z: number, s: number, col: string) => { mesh.setMatrixAt(i, M.compose(new THREE.Vector3(x, heightAt(Math.hypot(x, z), x, z) + 0.1, z), Q.setFromAxisAngle(Y, r() * TAU), new THREE.Vector3(s, s, s))); mesh.setColorAt(i, c.set(col)); };
    for (let i = 0; i < NT; i++) {
      let x: number, z: number;
      if (i < gaps.length * 5) { const g = gaps[Math.floor(i / 5)]; x = g[0] + (r() - 0.5) * 10; z = g[1] + (r() - 0.5) * 10; }
      else { const a = r() * TAU, d = T.ARENA + 9 + Math.pow(r(), 1.5) * 170; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      put(tuft, i, x, z, 0.9 + r() * 1.1, greens[Math.floor(r() * 4)]);
    }
    tuft.receiveShadow = true; tuft.frustumCulled = false; G.add(tuft);
    const petals: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) { const g = new THREE.OctahedronGeometry(0.66); g.scale(1, 0.3, 0.8); g.translate(0.75, 0, 0); g.rotateY((i / 5) * TAU); g.translate(0, 2.5, 0); g.deleteAttribute('uv'); petals.push(paint(g, c.set('#ffffff'))); }
    { const g = new THREE.OctahedronGeometry(0.55); g.translate(0, 2.7, 0); g.deleteAttribute('uv'); petals.push(paint(g, c.set('#ffd24a'))); }
    const NF = 130, flower = new THREE.InstancedMesh(mergeGeometries(petals)!, wind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), NF);
    for (let i = 0; i < NF; i++) { const g = i < gaps.length ? gaps[i] : null, a = r() * TAU, d = T.ARENA + 12 + r() * 90; put(flower, i, g ? g[0] : Math.cos(a) * d, g ? g[1] : Math.sin(a) * d, 0.8 + r() * 0.5, ['#ffffff', '#ffb3d1', '#c9b6ff', '#ffe07a'][Math.floor(r() * 4)]); }
    flower.frustumCulled = false; G.add(flower);

    /* ---------- solid things inside the arena, matching the rules' collision circles ---------- */
    const rocks = new Part();
    SOLIDS.forEach((s, i) => {
      if (s.kind === 'rock') this.rock(rocks, s.x, s.y, s.r, i);
      else if (s.kind === 'crystal') this.crystal(rocks, s.x, s.y, i);
      else this.tree(s.x, s.y, 0, i, 0.86);
    });

    /* ---------- the woods and ruins around it ---------- */
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + (r() - 0.5) * 0.08, d = T.ARENA + 24 + (i % 3) * 30 + r() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(d, x, z), kind = r();
      if (i % 9 === 4) this.pillar(x * 0.93, z * 0.93, y, i);
      else if (kind < 0.36) this.pine(x, z, y, i, 0.95 + r() * 0.45);
      else this.tree(x, z, y, i, 0.95 + r() * 0.45);
    }
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = T.ARENA + 13 + r() * 70; this.rock(rocks, Math.cos(a) * d, Math.sin(a) * d, 2.5 + r() * 4, i + 20); }
    for (let i = 0; i < 30; i++) { const a = r() * TAU, d = T.ARENA + 14 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 2.6 + r() * 2.6; rocks.add(clump(s, i, 0.13, 2), ['#4f9a45', '#67b14c', '#3f8a4b'][i % 3], 'matte', { p: [x, s * 0.45, z], grad: ['#2b6b3a', -1, s] }); }
    rocks.build(still, G);
  }

  private rock(p: Part, x: number, z: number, r: number, i: number) {
    p.add(boulder(r, i * 3 + 1, 0.17), '#a5a89f', 'matte', { p: [x, r * 0.42, z], s: [1.02, 0.86, 0.96], r: [0, i, 0], grad: ['#6b7168', -1, r] })
      .add(boulder(r * 0.52, i + 4, 0.18), '#959a92', 'matte', { p: [x + r * 0.72, r * 0.2, z + r * 0.5], r: [0, i * 2, 0], grad: ['#6b7168', -1, r * 0.6] })
      .add(clump(r * 0.72, i, 0.13, 2), '#7fb551', 'matte', { p: [x - r * 0.12, r * 1.04, z], s: [1.05, 0.3, 0.95] });
  }
  private crystal(p: Part, x: number, z: number, i: number) {
    const r = rng(i + 50);
    p.add(boulder(4.2, i, 0.2), '#7d8590', 'matte', { p: [x, 0.4, z], s: [1.15, 0.5, 1.1] });
    for (let k = 0; k < 6; k++) { const a = (k / 5) * TAU, main = k === 5, h = main ? 15 : 6 + r() * 4, q = main ? 0 : 2.1, w = main ? 2.1 : 1.15; const g = facet(tube(w * 0.8, w, h, 6)), tip = facet(cone(w * 0.8, w * 1.6, 6)), lean: [number, number, number] = [main ? 0.05 : Math.sin(a) * 0.38, 0, main ? 0.04 : -Math.cos(a) * 0.38], P: [number, number, number] = [x + Math.cos(a) * q, 0, z + Math.sin(a) * q]; g.translate(0, h / 2, 0); tip.translate(0, h + w * 0.8, 0); p.add(g, k % 2 ? '#6fe9da' : '#a8fff0', 'metal', { p: P, r: lean, grad: ['#2a9aa0', 0, h] }).add(tip, '#dffffa', 'metal', { p: P, r: lean }); }
  }
  private moulds = new Map<string, { base: Baked; top: Baked | null }>();
  /** Stand a tree or pillar up. Each kind is modelled once and reused, turned and scaled. */
  private tall(kind: string, x: number, z: number, y: number, h: number, seed: number, size: number, topY: number, model: () => [Part, Part | null]) {
    let mould = this.moulds.get(kind);
    if (!mould) { const [b, t] = model(); mould = { base: b.bake(), top: t ? t.bake() : null }; this.moulds.set(kind, mould); }
    const mats = new Mats(), o = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(size); o.rotation.y = seed * 2.4; assemble(mould.base, mats, o);
    let sway: THREE.Object3D | null = null;
    if (mould.top) { sway = assemble(mould.top, mats); sway.position.y = topY; o.add(sway); }
    this.group.add(o); this.talls.push({ x, z, h: h + y, mats, sway, seed, fade: 1 });
  }
  private tree(x: number, z: number, y: number, i: number, size: number) {
    this.tall('tree' + (i % 6), x, z, y, 34 * size, i, size, 14, () => { const s = 1; i %= 6;
    const [hi, lo, top] = [['#6cc04e', '#2f7f41', '#a4dc5f'], ['#4fb06a', '#23704e', '#85d482'], ['#8cc447', '#467f30', '#c6e663']][i % 3], r = rng(i + 9);
    const t = new Part().add(limb([[0, -1, 0], [0.7 * s, 6 * s, 0.4], [0, 13 * s, 0], [0.3, 18 * s, 0]], 2.7 * s, 1.5 * s, 12, 10), '#96653f', 'matte', { grad: ['#5b3a24', 0, 12] });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i; t.add(limb([[0, 2.2 * s, 0], [Math.cos(a) * 2.8 * s, 0.9 * s, Math.sin(a) * 2.8 * s], [Math.cos(a) * 5 * s, -0.4, Math.sin(a) * 5 * s]], 1.4 * s, 0.4 * s, 6, 7), '#7d5233', 'matte'); }
    const c = new Part().add(clump(9 * s, i, 0.13, 3), hi, 'matte', { p: [0, 8 * s, 0], grad: [lo, 0, 13 * s] }).add(clump(5.6 * s, i + 2, 0.13, 3), top, 'matte', { p: [-0.6, 14 * s, 0.6], grad: [hi, 9 * s, 17 * s] });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + r(); c.add(clump((4.7 + r() * 1.3) * s, i + k, 0.13, 3), hi, 'matte', { p: [Math.cos(a) * 7 * s, (5 + r() * 3) * s, Math.sin(a) * 7 * s], grad: [lo, 0, 11 * s] }); }
    return [t, c]; });
  }
  private pine(x: number, z: number, y: number, i: number, size: number) {
    this.tall('pine', x, z, y, 40 * size, i, size, 7, () => { const s = 1;
    const t = new Part().add(tube(1.4 * s, 2.1 * s, 9 * s, 10), '#7b4f33', 'matte', { p: [0, 3.5 * s, 0] }), c = new Part();
    for (let k = 0; k < 4; k++) {
      const w = (10 - k * 2.1) * s, h = 11 * s, g = new THREE.ConeGeometry(w, h, 22, 3), p = g.attributes.position;
      for (let n = 0; n < p.count; n++) { const px = p.getX(n), py = p.getY(n), pz = p.getZ(n), a = Math.atan2(pz, px), low = (h / 2 - py) / h, f = 1 + 0.1 * Math.sin(a * 8 + k) * low; p.setXYZ(n, px * f, py - (Math.sin(a * 8 + k) * 0.5 + 0.5) * low * 1.4 * s, pz * f); }
      g.computeVertexNormals(); c.add(g, ['#3f9a66', '#48a86f', '#55b67a', '#74cc8e'][k], 'matte', { p: [0, (4.5 + k * 6.3) * s, 0], grad: ['#1f6148', (k * 6.3 - 1) * s, (k * 6.3 + 9) * s] });
    }
    return [t, c]; });
  }
  private pillar(x: number, z: number, y: number, i: number) {
    const h = 15 + (i % 4) * 5;
    this.tall('pillar' + (i % 4), x, z, y, h + 4, i, 1, 0, () => { const S = '#c9c3b1', p = new Part();
    p.add(tube(5, 5.4, 2, 24), S, 'matte', { p: [0, 0.6, 0] }).add(tube(4.4, 4.8, 1.4, 24), S, 'matte', { p: [0, 2.2, 0] });
    const g = tube(3.1, 3.6, h, 32), q = g.attributes.position;
    for (let n = 0; n < q.count; n++) { const a = Math.atan2(q.getZ(n), q.getX(n)), f = 1 - 0.07 * Math.abs(Math.sin(a * 8)); q.setX(n, q.getX(n) * f); q.setZ(n, q.getZ(n) * f); if (q.getY(n) > h / 2 - 0.1) q.setY(n, q.getY(n) - 1.6 + Math.sin(a * 2 + i) * 1.8); }
    g.computeVertexNormals();
    p.add(g, S, 'matte', { p: [0, 2.8 + h / 2, 0], grad: ['#a09a88', 2, 12] }).add(clump(3.3, i), '#7fb551', 'matte', { p: [0, h + 1.4, 0], s: [1, 0.35, 1] })
      .add(limb([[3.6, 1, 0], [2.2, 6, 2.9], [-1.4, 10, 3.3], [-3.3, 14, 0.4]], 0.5, 0.3), '#5b9a42', 'matte').add(clump(1.4, 3), '#7cc04f', 'matte', { p: [1.8, 7, 3.1] }).add(clump(1.2, 5), '#7cc04f', 'matte', { p: [-1.8, 10.5, 3.1] })
      .add(boulder(2.6, i, 0.15), S, 'matte', { p: [6.4, 0.8, 3] });
    return [p, null]; });
  }

  /** `cx, cz` is the camera, `hx, hz` the hero: anything tall between them turns to glass. */
  update(dt: number, time: number, cam: THREE.Vector3, hx: number, hz: number) {
    windTime.value = time;
    const dx = cam.x - hx, dz = cam.z - hz, len = Math.hypot(dx, dz) || 1;
    for (const t of this.talls) {
      const along = ((t.x - hx) * dx + (t.z - hz) * dz) / len, side = Math.abs((t.x - hx) * dz - (t.z - hz) * dx) / len;
      const line = 9 + (cam.y - 9) * (along / len);         // height of the line of sight above this spot
      const hide = along > 2 && side < 17 && t.h > line;
      t.fade += ((hide ? 0.22 : 1) - t.fade) * Math.min(1, dt * 8);
      const see = t.fade < 0.98;
      for (const m of [t.mats.matte, t.mats.metal]) { if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.opacity = see ? t.fade : 1; m.depthWrite = !see; }
      if (t.sway) t.sway.rotation.set(Math.sin(time * 1.2 + t.seed) * 0.022, 0, Math.cos(time * 0.9 + t.seed * 2) * 0.022);
    }
    this.gems.forEach((m, i) => { m.emissiveIntensity = 0.25 + 0.18 * Math.sin(time * 1.8 + i * 1.25); });
  }
}
