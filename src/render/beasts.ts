// The monsters, jointed and animated by code. +X is forward, +Y is up.

import * as THREE from 'three';
import { ELEMENTS } from '../data/elements';
import { MonsterType } from '../data/monsters';
import * as T from '../data/tuning';
import { Monster } from '../sim/sim';
import { Mats, Part, TAU, ball, boulder, box, clamp, clump, cone, ease, facet, lathe, lerp, limb, pill, rng, smooth, tube } from './kit';

/** Shared behaviour: placement, spawn, hit flash, stun stars, defeat. */
export abstract class Beast {
  root = new THREE.Group();
  protected body = new THREE.Group();
  mats = new Mats();
  private stars = new THREE.Group();
  private px = 0; private py = 0;
  protected speed = 0;
  protected wind = 0;          // 0 to 1 through a wind-up, easing back afterwards
  protected slam = 0;          // 1 at the moment of the strike, fading
  private jolt = 0;
  dying = -1;
  m: Monster | null = null;
  abstract readonly height: number;
  abstract readonly type: MonsterType;

  constructor() {
    this.root.add(this.body, this.stars); this.root.visible = false;
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(1.15), new THREE.MeshBasicMaterial({ color: '#ffe066' }));
      s.position.set(Math.cos((i * TAU) / 4) * 6, 0, Math.sin((i * TAU) / 4) * 6); this.stars.add(s);
    }
  }
  start(m: Monster) {
    this.m = m; this.dying = -1; this.px = m.x; this.py = m.y; this.wind = this.slam = this.jolt = 0;
    this.mats.setElement(ELEMENTS[m.el].c, ELEMENTS[m.el].l); this.root.visible = true; this.body.rotation.set(0, 0, 0);
  }
  /** Returns false once a defeated monster has finished its exit. */
  update(dt: number, time: number): boolean {
    const m = this.m!;
    if (this.dying >= 0) {
      this.dying += dt / (m.type === 'boss' ? 1.3 : 0.5);
      const d = Math.min(1, this.dying);
      this.stars.visible = false; this.mats.flash(clamp(1 - d * 3, 0, 1) * 0.9);
      this.body.rotation.z = smooth(d * 1.4) * 1.35; this.root.scale.setScalar(Math.max(0.001, 1 - smooth((d - 0.55) / 0.45)));
      if (this.dying >= 1) { this.root.visible = false; return false; }
      return true;
    }
    const v = Math.hypot(m.x - this.px, m.y - this.py) / Math.max(dt, 1e-3); this.px = m.x; this.py = m.y;
    this.speed = ease(this.speed, v > 2 && m.state === 'chase' ? 1 : 0, 7, dt);
    this.wind = m.state === 'wind' ? smooth(m.t / m.wind) : ease(this.wind, 0, 16, dt);
    this.slam = m.state === 'recover' ? (m.t < 3 ? 1 : ease(this.slam, 0, 5, dt)) : ease(this.slam, 0, 12, dt);
    this.jolt = m.blink > 0 ? m.blink / 15 : 0;
    this.root.position.set(m.x + Math.sin(time * 90) * this.jolt * 0.9, 0, m.y); this.root.rotation.y = -m.a;
    const born = m.state === 'spawn' ? m.t / T.SPAWN : 1, pop = born < 1 ? smooth(born) * (1 + 0.25 * Math.sin(born * Math.PI)) : 1;
    this.root.scale.setScalar(Math.max(0.01, pop));
    const stun = m.state === 'stun';
    this.stars.visible = stun; this.stars.rotation.y = time * 4; this.stars.position.y = this.height + 2;
    this.mats.flash(clamp((m.blink - 10) / 4, 0, 1) * 0.8);
    this.pose(dt, time + m.id * 1.7, stun);
    const sq = this.jolt * 0.12;
    this.body.scale.set(this.body.scale.x * (1 + sq), this.body.scale.y * (1 - sq), this.body.scale.z * (1 + sq));
    if (stun) {
      this.body.rotation.x += Math.sin(time * 9) * 0.12;
      // thrown off its feet: up, over backwards, and down with a thump
      const t = m.t / 26, big = m.type === 'boss' ? 0.3 : 1;
      if (t < 1) { const a = Math.sin(t * Math.PI); this.body.position.y += a * 9 * big; this.body.rotation.z += a * 1.15 * big; }
      else if (t < 1.35) { const q = Math.sin(((t - 1) / 0.35) * Math.PI) * 0.16; this.body.scale.y *= 1 - q; this.body.scale.x *= 1 + q; }
    }
    return true;
  }
  protected abstract pose(dt: number, time: number, stun: boolean): void;
}

/* ============================== GOLEM ============================== */
export class Golem extends Beast {
  readonly height = 21; readonly type = 'golem';
  private arms: THREE.Group[] = []; private legs: THREE.Group[] = []; private head = new THREE.Group();
  constructor() {
    super();
    const S = '#a9a292', SD = '#7b7468', SL = '#c6bfac', m = this.mats;
    new Part().add(boulder(6.9, 3, 0.13), S, 'matte', { p: [0, 10.6, 0], s: [0.92, 0.95, 1.12], grad: [SD, 4, 13] })
      .add(boulder(3.4, 8), SL, 'matte', { p: [0.2, 14.6, 6.4] }).add(boulder(3.4, 5), SL, 'matte', { p: [0.2, 14.6, -6.4] })
      .add(boulder(2.5, 1, 0.1, 0), SD, 'matte', { p: [4.3, 11, 0], s: [1, 1.15, 1.25] })
      .add(ball(1.75, 14), '#ffffff', 'elGlow', { p: [6.2, 11, 0], s: [0.55, 1, 1] })
      .add(boulder(4, 6, 0.2, 2), '#ffffff', 'el', { p: [-1.8, 15.2, 0], s: [1.1, 0.5, 1.5] })
      .build(m, this.body);
    const crystals = new Part(), r = rng(4);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const h = 3 + r() * 3.4, a = (r() - 0.5) * 1.1, b = s * (0.15 + r() * 0.6);
      crystals.add(facet(new THREE.CylinderGeometry(0.15, 0.95, h, 5)), '#ffffff', 'el', { p: [-1.6 + i * 1.1, 16.9 + h * 0.3, s * (6 + r() * 1.4)], r: [b, 0, a] });
    }
    crystals.build(m, this.body);
    this.head.position.set(2.6, 16.2, 0); this.body.add(this.head);
    const f = new Part().add(boulder(3.7, 11, 0.09), SL, 'matte', { p: [0.4, 1.5, 0], s: [1, 0.92, 1.12] })
      .add(box(1.6, 1.3, 6, 0.4), SD, 'matte', { p: [3.3, 2.9, 0], r: [0, 0, -0.2] })
      .add(box(1.6, 1.5, 4.6, 0.5), SD, 'matte', { p: [2.8, -0.9, 0] })
      .add(clump(2.5, 4), '#ffffff', 'el', { p: [-0.6, 4.2, 0], s: [1.2, 0.5, 1.3] });
    for (const s of [-1, 1]) f.add(ball(0.75, 12), '#ffffff', 'elGlow', { p: [3.75, 1.35, s * 1.5], s: [0.6, 0.85, 1.15] }).add(box(0.7, 0.9, 0.8, 0.15), '#f3ecd8', 'matte', { p: [3.5, -0.1, s * 1.2] });
    f.build(m, this.head);
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(0.3, 14.2, s * 8); arm.rotation.order = 'YZX'; this.body.add(arm); this.arms.push(arm);
      new Part().add(boulder(2.2, 2 + s), SD, 'matte', { p: [0, -2.8, s * 0.6] }).add(boulder(2.3, 7 + s), S, 'matte', { p: [0.3, -5.4, s * 0.8] })
        .add(boulder(3.5, 9 + s, 0.12), SL, 'matte', { p: [0.7, -8.8, s * 0.8], s: [1.08, 0.95, 1] }).add(boulder(1.8, 3, 0.2, 2), '#ffffff', 'el', { p: [0, -6.8, s * 2.2], s: [1, 1, 0.5] }).build(m, arm);
      const leg = new THREE.Group(); leg.position.set(0, 5.4, s * 3.4); this.body.add(leg); this.legs.push(leg);
      new Part().add(boulder(2.5, 5 + s), SD, 'matte', { p: [0, -1.6, 0] }).add(boulder(3, 12 + s, 0.1), S, 'matte', { p: [0.7, -3.7, 0], s: [1.2, 0.62, 1] }).build(m, leg);
    }
  }
  protected pose(_dt: number, t: number, stun: boolean) {
    const ph = t * 6.5, w = this.speed, st = Math.sin(ph) * w, k = this.wind, sl = this.slam;
    this.body.position.set(sl * 1.5, Math.abs(Math.cos(ph)) * w * 1.3 + k * 1.2 - sl * 1.4, 0);
    this.body.rotation.set(st * 0.1, st * 0.12, k * 0.26 - sl * 0.34 - w * 0.05);
    this.body.scale.set(1 + sl * 0.1, 1 + Math.sin(t * 2) * 0.012 + k * 0.05 - sl * 0.13, 1 + sl * 0.1);
    this.legs[0].rotation.z = st * 0.6; this.legs[1].rotation.z = -st * 0.6;
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, tremble = k > 0.6 && this.m!.state === 'wind' ? Math.sin(t * 60) * 0.04 : 0;
      a.rotation.set(s * -0.12 * (1 - k), s * 0.12 * (k + sl), lerp(s * st * 0.5 + (stun ? -0.2 : 0.1), 2.75, k) * (1 - sl) + 1.05 * sl + tremble);
    });
    this.head.rotation.set(0, stun ? Math.sin(t * 5) * 0.3 : -st * 0.12, -k * 0.2 + sl * 0.3 + (stun ? -0.3 : 0));
  }
}

/* ============================== IMP ============================== */
export class Imp extends Beast {
  readonly height = 21; readonly type = 'imp';
  private wings: THREE.Group[] = []; private arms: THREE.Group[] = []; private tail = new THREE.Group(); private orb = new THREE.Group(); private head = new THREE.Group();
  constructor() {
    super();
    const m = this.mats, BONE = '#fff1d6';
    new Part().add(ball(2.9, 18), '#ffffff', 'el', { p: [0, 6.8, 0], s: [0.95, 1.12, 1] })
      .add(ball(2.2, 16), '#fff4e2', 'matte', { p: [1.15, 6.5, 0], s: [0.85, 1.05, 0.9] })
      .add(limb([[0.4, 4.6, 1.2], [0.9, 3, 1.4], [0.3, 1.9, 1.5]], 0.85, 0.6), '#d0d0d0', 'el').add(limb([[0.4, 4.6, -1.2], [0.9, 3, -1.4], [0.3, 1.9, -1.5]], 0.85, 0.6), '#d0d0d0', 'el')
      .add(ball(0.85, 10), '#b0b0b0', 'el', { p: [0.6, 1.8, 1.5], s: [1.4, 0.7, 1] }).add(ball(0.85, 10), '#b0b0b0', 'el', { p: [0.6, 1.8, -1.5], s: [1.4, 0.7, 1] }).build(m, this.body);
    this.head.position.set(0.3, 9.2, 0); this.body.add(this.head);
    const f = new Part().add(ball(4.7, 26), '#ffffff', 'el', { p: [0, 3.6, 0], s: [0.96, 0.93, 1.06] })
      .add(ball(2.6, 16), '#ffffff', 'el', { p: [2.6, 2.4, 0], s: [0.85, 0.75, 1.1] });
    for (const s of [-1, 1]) f
      .add(ball(1.5, 16), '#ffffff', 'glow', { p: [3.55, 4.6, s * 1.75], s: [0.55, 1.05, 0.95] })
      .add(ball(0.72, 12), '#1f2133', 'matte', { p: [4.25, 4.45, s * 1.5], s: [0.45, 1.15, 1] })
      .add(box(0.8, 0.65, 2.7, 0.3), '#8d8d8d', 'el', { p: [4.1, 6.15, s * 1.75], r: [s * -0.42, 0, 0] })
      .add(limb([[0.2, 7.2, s * 2], [-0.4, 9, s * 3.1], [0.3, 10.8, s * 3.5], [1.2, 11.8, s * 3.2]], 1.15, 0.12), BONE, 'matte', { grad: ['#c9a87a', 7, 10] })
      .add(cone(1.35, 4), '#ffffff', 'el', { p: [-0.4, 4.4, s * 6], r: [s * 1.25, 0, 0], s: [0.5, 1, 1] })
      .add(cone(0.4, 1), '#ffffff', 'matte', { p: [4.35, 1.65, s * 0.95], r: [Math.PI, 0, 0] });
    f.add(box(0.5, 0.55, 3, 0.2), '#2c1b2b', 'matte', { p: [4.4, 2.15, 0] }).build(m, this.head);
    const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.quadraticCurveTo(3.5, 4.6, 9, 4.4); wing.quadraticCurveTo(7.6, 2.4, 7.9, 0.4); wing.quadraticCurveTo(6.2, 1.2, 5.3, -1.2); wing.quadraticCurveTo(3.8, 0.1, 2.6, -2.2); wing.quadraticCurveTo(1.4, -1.2, 0, -1.4);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(-2, 8.4, s * 1.6); this.body.add(w); this.wings.push(w);
      const ex = new THREE.ExtrudeGeometry(wing, { depth: 0.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1, curveSegments: 8 });
      new Part().add(ex, '#cfcfcf', 'el', { r: [0, -s * Math.PI / 2, 0] }).add(limb([[0, 0, 0], [0, 3, s * 3.6], [0, 4.4, s * 9]], 0.6, 0.25), '#8d8d8d', 'el').add(cone(0.4, 1.5), BONE, 'matte', { p: [0, 4.9, s * 9] }).build(m, w);
      const arm = new THREE.Group(); arm.position.set(0.8, 8.2, s * 2.5); arm.rotation.order = 'YZX'; this.body.add(arm); this.arms.push(arm);
      new Part().add(pill(0.7, 2.2), '#d8d8d8', 'el', { p: [0, -1.5, 0] }).add(ball(1.1, 12), '#ffffff', 'el', { p: [0, -3.2, 0] }).build(m, arm);
    }
    this.tail.position.set(-2.4, 5.6, 0); this.body.add(this.tail);
    new Part().add(limb([[0, 0, 0], [-2.6, -1.4, 0], [-4.8, -0.4, 0], [-5.6, 2.4, 0]], 0.75, 0.35), '#d8d8d8', 'el').add(facet(cone(1.5, 2.6, 4)), '#8d8d8d', 'el', { p: [-5.7, 3.7, 0], s: [1, 1, 0.45] }).build(m, this.tail);
    this.orb.position.set(5, 6.6, 0); this.body.add(this.orb);
    new Part().add(ball(1.5, 16), '#ffffff', 'elGlow').build(m, this.orb);
  }
  protected pose(_dt: number, t: number, stun: boolean) {
    const k = this.wind, sl = this.slam, flap = Math.sin(t * (stun ? 6 : 15));
    this.body.position.set(sl * 2.4 - k * 1.2, 2.6 + Math.sin(t * 3.4) * 1.1 - flap * 0.35 - (stun ? 2 : 0), 0);
    this.body.rotation.set(Math.sin(t * 1.9) * 0.08, 0, -this.speed * 0.16 + k * 0.22 - sl * 0.4); this.body.scale.set(1, 1, 1);
    this.wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * (0.12 + flap * 0.55); w.rotation.y = (i ? 1 : -1) * 0.35; });
    this.arms.forEach((a, i) => a.rotation.set(0, (i ? 1 : -1) * 0.35, 1.0 + k * 0.7 + sl * 0.4 + Math.sin(t * 3 + i) * 0.1));
    this.tail.rotation.set(Math.sin(t * 2.7) * 0.35, 0, Math.sin(t * 3.3) * 0.18);
    this.head.rotation.set(0, stun ? Math.sin(t * 6) * 0.4 : Math.sin(t * 1.3) * 0.08, k * 0.15 - sl * 0.2);
    this.orb.scale.setScalar(sl > 0.25 ? 0.01 : 0.55 + k * 1.15 + Math.sin(t * 9) * 0.06);
  }
}

/* ============================== TREANT ============================== */
export class Treant extends Beast {
  readonly height = 46; readonly type = 'boss';
  private arms: { up: THREE.Group; low: THREE.Group }[] = []; private crown = new THREE.Group(); private jaw = new THREE.Group();
  constructor() {
    super();
    const m = this.mats, B = '#8a5a38', BD = '#573420', BL = '#b07a4c', L = '#5fb548', LD = '#2d7a3c', LL = '#a6df5e', r = rng(9);
    const trunk = lathe([[0, 0], [9.2, 0], [7.2, 2.5], [6.1, 7], [5.9, 14], [6.7, 20], [7.4, 24], [5.6, 28], [0, 29]], 40);
    const pos = trunk.attributes.position;                 // carve bark ridges
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), k = 1 + 0.075 * Math.sin(a * 9 + Math.sin(y * 0.35) * 1.2) + 0.05 * Math.sin(a * 4 + y * 0.2);
      pos.setXYZ(i, x * k, y, z * k);
    }
    trunk.computeVertexNormals();
    const p = new Part().add(trunk, B, 'matte', { grad: [BD, 0, 12] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, q = 13 + r() * 3.5; p.add(limb([[Math.cos(a) * 5, 4.2, Math.sin(a) * 5], [Math.cos(a) * 9, 1.8, Math.sin(a) * 9], [Math.cos(a + 0.18) * q, 0.3, Math.sin(a + 0.18) * q]], 2.7, 0.7, 10), i % 2 ? B : '#7b4f31', 'matte', { grad: [BD, 0, 4] }); }
    // face: hollow sockets, glowing eyes, heavy brow, a long nose
    for (const s of [-1, 1]) p.add(ball(2.1, 16), '#24130b', 'matte', { p: [5.3, 18.8, s * 2.9], s: [0.7, 1, 1.15] }).add(ball(1.35, 16), '#d7ff5a', 'glow', { p: [6.4, 18.6, s * 2.8], s: [0.6, 0.95, 1.2] }).add(ball(0.5, 10), '#2f5a12', 'matte', { p: [7.15, 18.5, s * 2.6], s: [0.4, 1.2, 0.9] })
      .add(limb([[7.3, 20, s * 0.7], [7.4, 21.2, s * 3], [5.4, 23.2, s * 5.6]], 1.5, 0.7), BL, 'matte');
    p.add(limb([[6.4, 18.6, 0], [8.4, 16.4, 0], [9.6, 14.6, 0.3]], 1.1, 0.75), BL, 'matte').add(ball(2.7, 18), '#24130b', 'matte', { p: [4.7, 11.4, 0], s: [0.75, 1, 1.7] })
      .add(clump(2.8, 3), L, 'matte', { p: [-5, 21.5, 4.2], s: [1, 0.5, 1] }).add(clump(2.4, 6), LL, 'matte', { p: [4, 2.6, -6.3], s: [1.2, 0.4, 1] });
    for (const [x, y, z, k] of [[-5.6, 9, 3.2, 1], [-6, 12, 1.4, 0.75], [2.2, 6, 6.1, 0.9]] as number[][]) p.add(tube(0.35, 0.5, 1.6 * k), '#fff2dd', 'matte', { p: [x, y, z] }).add(ball(1.5 * k, 14), '#e8574a', 'matte', { p: [x, y + 0.9 * k, z], s: [1, 0.6, 1] });
    for (let i = -2; i <= 2; i++) p.add(cone(0.55, 1.7, 8), '#f6ead0', 'matte', { p: [6.4 - Math.abs(i) * 0.35, 13.1 - Math.abs(i) * 0.1, i * 1.55], r: [Math.PI, 0, 0] });
    p.build(m, this.body);
    this.jaw.position.set(3.5, 9.6, 0); this.body.add(this.jaw);
    const j = new Part().add(ball(3, 18), BL, 'matte', { p: [1.6, -0.9, 0], s: [0.95, 0.6, 1.55], grad: [BD, -2.4, 0] }).add(limb([[2.5, -1.5, -1.6], [3.2, -5, -1], [2.5, -7, -1.2]], 0.9, 0.2), LL, 'matte').add(limb([[2.7, -1.5, 0.4], [3.7, -6, 0.3], [2.8, -8.4, 0.2]], 1.1, 0.2), L, 'matte').add(limb([[2.5, -1.5, 2], [3, -4.6, 1.8], [2.4, -6.4, 1.7]], 0.85, 0.2), LL, 'matte');
    for (const z of [-1.9, -0.6, 0.7, 2]) j.add(cone(0.5, 1.4, 8), '#f6ead0', 'matte', { p: [3.2, 0.7, z] });
    j.build(m, this.jaw);
    for (const s of [-1, 1]) {
      const up = new THREE.Group(), low = new THREE.Group(); up.position.set(0.5, 22.5, s * 6.6); up.rotation.order = 'YZX'; this.body.add(up); up.add(low); low.position.set(0, -9, s * 4.5);
      new Part().add(limb([[0, 0.6, -s * 1.5], [0, -2, s * 2.6], [0, -9, s * 4.5]], 2.9, 2, 12), B, 'matte', { grad: [BD, -9, 0] }).add(ball(2.35, 14), BL, 'matte', { p: [0, -9, s * 4.5] }).add(clump(3.6, 7 + s), L, 'matte', { p: [-0.4, 1.6, s * 1.6], grad: [LD, -2, 3] }).build(m, up);
      const claw = new Part().add(limb([[0, 0, 0], [1.6, -4, s * 0.5], [2.4, -9, 0]], 2, 2.3, 12), B, 'matte', { grad: [BD, -10, 0] }).add(ball(2.9, 16), B, 'matte', { p: [2.7, -10, 0] });
      for (const q of [-1.5, -0.5, 0.5, 1.5]) claw.add(limb([[3, -10.6, q * 1.3], [5.1, -13, q * 2], [4.7, -16, q * 1.9]], 0.95, 0.18, 8), BL, 'matte');
      claw.build(m, low); this.arms.push({ up, low });
    }
    this.crown.position.y = 27; this.body.add(this.crown);
    const c = new Part();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5; c.add(limb([[0, -1, 0], [Math.cos(a) * 4.5, 4, Math.sin(a) * 4.5], [Math.cos(a) * 8, 7, Math.sin(a) * 8]], 1.7, 0.6, 8), BD, 'matte'); }
    c.add(clump(10.5, 1), L, 'matte', { p: [-1, 11, 0], grad: [LD, 2, 16] }).add(clump(6.5, 2), LL, 'matte', { p: [-1.5, 18, 1], grad: [L, 13, 22] });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; c.add(clump(5.6 + r() * 1.6, i + 3), i % 3 ? L : '#76c653', 'matte', { p: [Math.cos(a) * 9.2 - 1.5, 8 + (i % 2) * 2.4, Math.sin(a) * 10], grad: [LD, 2, 12] }); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, q = 6 + r() * 6; c.add(ball(0.8, 10), '#ff6b57', 'matte', { p: [Math.cos(a) * q, 13 + r() * 4, Math.sin(a) * q] }); }
    c.build(m, this.crown);
  }
  protected pose(_dt: number, t: number, stun: boolean) {
    const k = this.wind, sl = this.slam, w = this.speed, st = Math.sin(t * 4) * w, spread = this.m!.atkKind === 'spread';
    this.body.position.set(sl * 2, Math.abs(Math.cos(t * 4)) * w * 1.2 + k * 1 - sl * 1.2, 0);
    this.body.rotation.set(st * 0.07 + Math.sin(t * 1.3) * 0.02, Math.sin(t * 1.1) * 0.05, k * 0.17 - sl * 0.24);
    this.body.scale.set(1 + sl * 0.06, 1 + Math.sin(t * 1.8) * 0.01 + k * 0.03 - sl * 0.08, 1 + sl * 0.06);
    this.arms.forEach(({ up, low }, i) => {
      const s = i ? 1 : -1, sway = Math.sin(t * 1.6 + i * 2) * 0.09;
      if (spread) { up.rotation.set(s * (-0.35 - k * 0.6), s * -k * 0.9 + s * sl * 0.7, 0.25 + k * 0.7 + sl * 0.6); low.rotation.z = 0.35 + k * 0.6; }
      else { up.rotation.set(s * (-0.14 + 0.1 * k), s * 0.18 * k, (lerp(0.1 + s * st * 0.35 + sway, 2.35, k)) * (1 - sl) + 0.95 * sl); low.rotation.z = lerp(0.32 + sway, 0.75, k) * (1 - sl) + 0.2 * sl; }
      if (stun) { up.rotation.z = -0.15 + sway; low.rotation.z = 0.1; }
    });
    this.crown.rotation.set(Math.sin(t * 1.5) * 0.04 + st * 0.05, 0, Math.cos(t * 1.2) * 0.03 + sl * 0.12 - k * 0.06);
    this.jaw.rotation.z = -Math.max(k * 0.55, sl * 0.4) - Math.sin(t * 2) * 0.03; this.jaw.position.y = 9.6 - k * 0.8;
  }
}

export function makeBeast(type: MonsterType): Beast { return type === 'golem' ? new Golem() : type === 'imp' ? new Imp() : new Treant(); }
