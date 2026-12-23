// The knight: a jointed model animated by code. Local axes: +X is forward,
// +Y is up, +Z is the knight's right hand.

import * as THREE from 'three';
import { ELEMENTS } from '../data/elements';
import * as T from '../data/tuning';
import { Hero, Mode, angDiff } from '../sim/sim';
import { Mats, Part, ball, box, clamp, ease, facet, lathe, lerp, limb, pill, ring, smooth, tube } from './kit';

const STEEL = '#c3cddd', STEEL_D = '#7f8ba3', STEEL_L = '#eef3fb', BLUE = '#2f6fe0', BLUE_D = '#1d489f', GOLD = '#ffc53d',
      SKIN = '#ffd2a8', LEATHER = '#8a5430', DARK = '#2b3044', HAIR = '#b5532a', HAIR_B = '#6b4226';

const SHIELD_IDLE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

export class HeroRig {
  root = new THREE.Group();
  mats = new Mats();
  private body = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private legs: THREE.Group[] = [];
  private armR = new THREE.Group();
  private armL = new THREE.Group();
  private hand = new THREE.Group();
  private shield = new THREE.Group();
  private boy = new THREE.Group();
  private girl = new THREE.Group();
  private tail = new THREE.Group();
  private eyes = new THREE.Group();
  private cape: THREE.Mesh;
  private a = -Math.PI / 2;
  private raise = 0; private speed = 0; private swing = 0; private flinch = 0; private el = -1; private q = new THREE.Quaternion();

  constructor() {
    const m = this.mats;
    this.root.add(this.body); this.body.add(this.torso);

    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(0, 5.2, s * 1.9);
      new Part().add(pill(1.25, 2), DARK, 'matte', { p: [0, -1.4, 0] })
        .add(ball(1.55, 14), STEEL, 'metal', { p: [0.35, -2.1, 0], s: [1, 0.85, 1] })
        .add(tube(1.45, 1.7, 1.8), STEEL_D, 'metal', { p: [0, -3.3, 0] })
        .add(ball(1.9, 16), STEEL_D, 'metal', { p: [0.7, -4.4, 0], s: [1.35, 0.72, 0.95] }).build(m, leg);
      this.body.add(leg); this.legs.push(leg);
    }

    this.torso.position.y = 4.6;
    new Part()
      .add(lathe([[0, 0.2], [3.9, 0], [4.1, 0.5], [3.3, 2.2], [2.9, 3], [0, 3]]), BLUE, 'matte', { grad: [BLUE_D, 0, 2.2] })
      .add(ring(3.95, 0.24), GOLD, 'metal', { p: [0, 0.35, 0], r: [Math.PI / 2, 0, 0] })
      .add(lathe([[0, 2.6], [2.9, 2.6], [3.35, 4], [3.5, 5.6], [2.9, 7.1], [1.6, 7.8], [0, 7.9]]), STEEL, 'metal')
      .add(ring(3.05, 0.5), LEATHER, 'matte', { p: [0, 2.8, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.25] })
      .add(box(0.7, 1.5, 1.7, 0.3), GOLD, 'metal', { p: [3.35, 2.8, 0] })
      .add(box(0.5, 4, 2.1, 0.25), BLUE, 'matte', { p: [3.3, 5.1, 0], r: [0, 0, 0.06] })
      .add(ball(0.75, 12), GOLD, 'metal', { p: [3.55, 5.6, 0], s: [0.5, 1, 1] })
      .add(tube(1.9, 2.2, 1.2), STEEL_D, 'metal', { p: [0, 7.8, 0] }).build(m, this.torso);
    for (const s of [-1, 1]) new Part()
      .add(ball(2.15, 18), STEEL_L, 'metal', { p: [0, 6.7, s * 3.9], s: [1.05, 0.86, 1] })
      .add(ring(2.0, 0.24), GOLD, 'metal', { p: [0, 6.15, s * 4.05], r: [Math.PI / 2 - s * 0.3, 0, 0] }).build(m, this.torso);

    // arms hang along -Y from the shoulder
    for (const [arm, s] of [[this.armL, -1], [this.armR, 1]] as [THREE.Group, number][]) {
      arm.position.set(0, 6.2, s * 4.1); arm.rotation.order = 'YZX'; this.torso.add(arm);
      new Part().add(pill(1.0, 2.2), BLUE_D, 'matte', { p: [0, -1.4, 0] })
        .add(tube(1.25, 1.05, 1.7), STEEL, 'metal', { p: [0, -2.6, 0] })
        .add(ball(1.4, 14), LEATHER, 'matte', { p: [0, -4, 0] }).build(m, arm);
    }

    // sword, pointing along the hand's +X
    this.hand.position.set(0, -4, 0); this.armR.add(this.hand);
    const blade = facet(new THREE.CylinderGeometry(0.72, 1.0, 8.6, 4));
    new Part().add(tube(0.42, 0.42, 2.4), LEATHER, 'matte', { r: [0, 0, Math.PI / 2] })
      .add(ball(0.7, 12), GOLD, 'metal', { p: [-1.5, 0, 0] })
      .add(box(0.8, 0.9, 4, 0.35), GOLD, 'metal', { p: [1.5, 0, 0] })
      .add(blade, '#ffffff', 'metal', { p: [6.1, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.42, 1, 1.15] })
      .add(facet(new THREE.CylinderGeometry(0, 0.72, 1.8, 4)), '#ffffff', 'metal', { p: [11.3, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.42, 1, 1.15] })
      .add(box(7, 0.75, 0.5, 0.2), '#ffffff', 'elGlow', { p: [5.6, 0, 0] }).build(m, this.hand);

    // shield: a dome facing the shield's own +X
    this.shield.position.set(0, -3.6, 0); this.armL.add(this.shield);
    const lay: [number, number, number] = [0, 0, -Math.PI / 2];
    new Part().add(lathe([[0, 1.5], [1.6, 1.35], [3.2, 0.75], [3.9, 0.2], [0, 0.1]], 30), '#ffffff', 'el', { r: lay, p: [0.6, 0, 0] })
      .add(ring(3.95, 0.48), STEEL_L, 'metal', { r: [0, Math.PI / 2, 0], p: [0.75, 0, 0] })
      .add(ball(1.15, 16), GOLD, 'metal', { p: [2, 0, 0], s: [0.7, 1, 1] })
      .add(box(0.3, 6.4, 0.7, 0.14), STEEL_L, 'metal', { p: [1.55, 0, 0] })
      .add(box(0.3, 0.7, 6.4, 0.14), STEEL_L, 'metal', { p: [1.55, 0, 0] }).build(m, this.shield);

    // head: an open helmet around a round face
    this.head.position.set(0, 7.9, 0); this.torso.add(this.head);
    const tilt = -0.42;                                   // the face opening looks slightly down
    new Part()
      .add(ball(5.0, 30), STEEL, 'metal', { p: [-0.35, 4.6, 0], s: [1, 1.02, 1], grad: [STEEL_D, 0, 5] })
      .add(ball(4.55, 28), SKIN, 'matte', { p: [1.05, 3.95, 0], s: [0.98, 0.94, 0.97] })
      .add(ring(4.4, 0.5).rotateY(Math.PI / 2), STEEL_L, 'metal', { p: [1.89, 3.57, 0], r: [0, 0, tilt] })
      .add(box(1.3, 0.8, 8.2, 0.35), GOLD, 'metal', { p: [3.7, 7.35, 0], r: [0, 0, -0.5] })
      .add(ring(5.02, 0.32, Math.PI), GOLD, 'metal', { p: [-0.35, 4.7, 0] })
      .add(lathe([[4.5, 0], [4.9, -0.9], [5.2, -1.2], [4.6, 0.4]], 26), STEEL_D, 'metal', { p: [-0.6, 1.9, 0], s: [0.95, 1, 0.95] }).build(m, this.head);
    const face = new Part();
    for (const s of [-1, 1]) face
      .add(ball(0.7, 12), '#ff9a86', 'matte', { p: [4.75, 2.35, s * 2.55], s: [0.4, 0.6, 0.9] })
      .add(ball(0.7, 12), SKIN, 'matte', { p: [2.4, 3.6, s * 4.3], s: [0.9, 1.2, 0.5] });
    const eyes = new Part();                              // their own joint, so they can blink
    for (const s of [-1, 1]) eyes.add(ball(0.82, 16), '#26293a', 'matte', { p: [5.15, 0, s * 1.65], s: [0.5, 1.35, 0.9] }).add(ball(0.3, 10), '#ffffff', 'glow', { p: [5.5, 0.55, s * 1.65 - 0.25] });
    eyes.build(m, this.eyes); this.eyes.position.y = 3.75; this.head.add(this.eyes);
    face.add(ring(0.6, 0.15, Math.PI), '#a3443c', 'matte', { p: [5.35, 2.5, 0], r: [Math.PI, Math.PI / 2, 0] }).build(m, this.head);

    // boy: a crest in the element's colour. girl: a ponytail and fringe.
    const crest = new Part();
    { // one smooth fin, tallest at the back of the crown
      const s = new THREE.Shape(), n = 26, at = (t: number, r: number) => { const a = lerp(0.62, 3.0, t); return [-0.35 + Math.cos(a) * r, 4.7 + Math.sin(a) * r] as const; };
      for (let i = 0; i <= n; i++) { const [x, y] = at(i / n, 4.8); (i ? s.lineTo(x, y) : s.moveTo(x, y)); }
      for (let i = n; i >= 0; i--) { const t = i / n, [x, y] = at(t, 5.1 + 2.7 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) + 0.28 * Math.sin(t * 34)); s.lineTo(x, y); }
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.45, bevelSegments: 3 }); g.translate(0, 0, -0.35); crest.add(g, '#ffffff', 'el');
    }
    crest.build(m, this.boy);
const tuft = new Part(); for (const [z, y] of [[-2.1, 6.35], [-0.7, 6.55], [0.7, 6.5], [2, 6.3]]) tuft.add(ball(0.7, 10), HAIR_B, 'matte', { p: [4.45 - Math.abs(z) * 0.12, y, z], s: [0.55, 0.6, 1.25], r: [z * 0.16, 0, 0] }); tuft.build(m, this.boy);
    const fringe = new Part();
    for (const z of [-3, -1.8, -0.5, 0.9, 2.2, 3.2]) fringe.add(ball(1, 12), HAIR, 'matte', { p: [4.75 - Math.abs(z) * 0.24, 5.9 - Math.abs(z) * 0.16, z], s: [0.6, 0.8, 0.95], r: [z * 0.12, 0, 0] });
    for (const s of [-1, 1]) fringe.add(limb([[2.9, 5, s * 4.2], [3.3, 2.6, s * 4.4], [2.9, 0.6, s * 3.9]], 0.85, 0.3), HAIR, 'matte');
    fringe.add(ball(1.3, 14), '#ffffff', 'el', { p: [-4.4, 7.9, 0] }).build(m, this.girl);
    this.tail.position.set(-4.6, 7.9, 0); this.girl.add(this.tail);
    new Part().add(limb([[0, 0, 0], [-2.6, 0.7, 0], [-4.2, -1.8, 0], [-3.9, -5.4, 0], [-4.7, -7.4, 0]], 1.5, 0.35, 18), HAIR, 'matte', { grad: ['#8a3a1c', -8, 0] })
      .add(ball(1.75, 14), HAIR, 'matte', { p: [-3.7, -1.9, 0], s: [0.95, 1.5, 0.95] }).build(m, this.tail);
    this.head.add(this.boy, this.girl);

    const g = new THREE.PlaneGeometry(1, 1, 8, 7);
    this.cape = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.75, side: THREE.DoubleSide }));
    this.cape.castShadow = true; this.cape.position.set(-2.5, 7.1, 0); this.torso.add(this.cape);
    new Part().add(ball(0.8, 12), GOLD, 'metal', { p: [-1.5, 7.4, 2.7] }).add(ball(0.8, 12), GOLD, 'metal', { p: [-1.5, 7.4, -2.7] }).build(m, this.torso);
  }

  private waveCape(time: number) {
    const pos = this.cape.geometry.attributes.position, sp = this.speed, sw = this.swing;
    for (let j = 0; j <= 7; j++) for (let i = 0; i <= 8; i++) {
      const u = i / 4 - 1, v = j / 7;
      const back = 0.5 + v * 3.1 + sp * v * v * 5.2 + Math.sin(time * (4 + sp * 6) - v * 4 + u * 1.6) * v * (0.25 + sp * 0.75) + Math.cos(u * 9) * 0.22 * v;
      pos.setXYZ(j * 9 + i, -back + u * u * (1.5 - v * 0.5), -v * (8.6 - sp * 1.6), u * (3.1 + v * 1.9) + Math.sin(sw * Math.PI) * v * 1.8);
    }
    pos.needsUpdate = true; this.cape.geometry.computeVertexNormals();
  }

  update(h: Hero, mode: Mode, modeT: number, girl: boolean, dt: number, time: number, viewer: number) {
    if (this.el !== h.el) { this.el = h.el; this.mats.setElement(ELEMENTS[h.el].c, ELEMENTS[h.el].l); }
    this.boy.visible = !girl; this.girl.visible = girl;
    this.a += clamp(angDiff(mode === 'win' ? viewer : h.a, this.a)       /* a winner turns to the player */, -dt * 16, dt * 16);
    this.root.position.set(h.x, 0, h.y); this.root.rotation.y = -this.a;

    const won = mode === 'win', down = mode === 'down';
    this.speed = ease(this.speed, h.moving && !won && !down ? (h.shield ? 0.45 : 1) : 0, 14, dt);
    this.raise = ease(this.raise, (h.shield || h.grace > 0) && !down && !won ? 1 : 0, 26, dt);
    this.flinch = ease(this.flinch, h.inv > T.INVINCIBLE - 18 ? 1 : 0, 18, dt);
    // the swing runs over the whole cooldown: a fast cut, then a settle
    const k = h.cd > 0 ? 1 - h.cd / T.SWING_COOLDOWN : 1; this.swing = h.cd > 0 ? k : 0;
    const cut = h.cd > 0 ? smooth(k / 0.42) : 1, hold = h.cd > 0 ? 1 - smooth((k - 0.55) / 0.45) : 0;

    const ph = h.walk * 0.24, st = Math.sin(ph) * this.speed, bounce = Math.abs(Math.cos(ph)) * this.speed;
    const breath = Math.sin(time * 2.4) * (1 - this.speed);
    this.legs[0].rotation.z = st * 0.95 - this.raise * 0.25; this.legs[1].rotation.z = -st * 0.95 + this.raise * 0.3 + hold * 0.35;
    this.legs[0].position.y = 5.2 + Math.max(0, Math.cos(ph)) * this.speed * 0.9; this.legs[1].position.y = 5.2 + Math.max(0, -Math.cos(ph)) * this.speed * 0.9;

    this.body.position.set(hold * 1.8 - this.raise * 0.4, bounce * 0.9 - this.raise * 0.45, 0);
    this.body.rotation.set(0, 0, -this.speed * 0.13 - hold * 0.14 + this.flinch * 0.42);
    this.body.scale.set(1 + this.flinch * 0.08, 1 - this.flinch * 0.1 + breath * 0.008, 1 + this.flinch * 0.08);
    this.torso.rotation.set(st * 0.06, hold * lerp(-0.55, 0.55, cut) - st * 0.16, 0);
    this.torso.position.y = 4.6 + breath * 0.12;
    this.head.rotation.set(-st * 0.05, -this.torso.rotation.y * 0.7, this.speed * 0.08 + breath * 0.02 + this.flinch * 0.25);
    this.tail.rotation.set(Math.sin(ph) * 0.25 * this.speed, 0, -0.1 - this.speed * 0.5 - Math.sin(time * 3) * 0.05 + bounce * 0.2);

    // sword arm: hangs, or sweeps right to left at chest height
    const idleZ = 0.32 - st * 0.65;
    this.armR.rotation.set(lerp(-0.18, 0, hold), hold * lerp(-1.75, 1.55, cut), lerp(idleZ, 1.45, hold));
    this.hand.rotation.z = lerp(0.12 + st * 0.3, -1.5, hold);
    // shield arm: hangs at the side, or comes across the front with the shield facing forward
    this.armL.rotation.set(lerp(0.2, 0, this.raise), lerp(0, -0.72, this.raise), lerp(0.22 + st * 0.65, 1.35, this.raise));
    this.armL.rotation.order = 'YZX';
    this.q.copy(this.armL.quaternion).invert(); this.shield.quaternion.copy(SHIELD_IDLE).slerp(this.q, this.raise);
    this.shield.position.set(lerp(0, 0.6, this.raise), lerp(-3.6, -4.4, this.raise), lerp(-0.9, 0, this.raise));

    // the parry itself: the shield is driven forward and the whole knight behind it
    if (h.grace > 0 && h.graceKind !== 'guard') { const g = clamp((h.grace - T.GRACE + 14) / 14, 0, 1); this.body.position.x += g * 3.2; this.body.rotation.z -= g * 0.24; this.armL.rotation.z += g * 0.25; this.shield.scale.setScalar(1 + g * 0.3); } else this.shield.scale.setScalar(1);

    if (won) {                                            // hop with the sword held high
      this.armR.rotation.set(0, 0, 2.9); this.hand.rotation.z = -1.4;
      this.body.position.y = Math.abs(Math.sin(time * 5)) * 3; this.armL.rotation.z = 0.8;
    }
    if (down) {                                           // spin once and sit down
      const f = smooth(modeT / 36);
      this.root.rotation.y = -this.a - f * Math.PI * 4; this.body.rotation.z = f * 1.35; this.body.position.y = -f * 1.5;
      this.armR.rotation.set(-0.9 * f, 0, 0.3); this.armL.rotation.set(0.9 * f, 0, 0.3);
    }
    const shut = this.flinch > 0.4 || down || time % 3.4 < 0.11; this.eyes.scale.y = shut ? 0.14 : 1;
    this.waveCape(time);
    this.mats.flash(h.inv > T.INVINCIBLE - 7 ? 0.8 : 0);
    this.root.visible = !(h.inv > 0 && h.inv < T.INVINCIBLE - 18 && !down && Math.floor(time * 14) % 2 === 0);
  }
}
