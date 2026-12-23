// Effects: ground rings and shockwaves, the sword trail, sparks, dust, shots
// and the answer line of a parry. All pooled, nothing is created during play.

import * as THREE from 'three';
import { ELEMENTS } from '../data/elements';
import * as T from '../data/tuning';
import { Hero, Shockwave, Shot } from '../sim/sim';
import { TAU, clamp, smooth } from './kit';

const QUAD = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

const ringMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { col: { value: new THREE.Color() }, edge: { value: new THREE.Color() }, a: { value: 1 }, r: { value: 10 }, w: { value: 2 }, fill: { value: 0 }, size: { value: 12 } },
  vertexShader: 'varying vec2 p; uniform float size; void main(){ p = position.xz * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * size, position.y, position.z * size, 1.0); }',
  fragmentShader: `varying vec2 p; uniform vec3 col, edge; uniform float a, r, w, fill;
    void main(){ float d = length(p), core = smoothstep(w, w * 0.45, abs(d - r)), glow = exp(-abs(d - r) / (w * 1.9)) * 0.55, inside = fill * smoothstep(r, r * 0.35, d) * 0.6 + fill * step(d, r) * 0.4;
      float al = max(max(core, glow), inside) * a; if (al < 0.01) discard; gl_FragColor = vec4(mix(col, edge, core * 0.75), al);
      #include <colorspace_fragment>
    }`,
});

class Disc {
  mat = ringMat(); mesh = new THREE.Mesh(QUAD, this.mat);
  constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false; }
  show(x: number, z: number, r: number, w: number, col: string, edge: string, a: number, fill = 0, y = 0.9) {
    const u = this.mat.uniforms; u.col.value.set(col); u.edge.value.set(edge); u.a.value = a; u.r.value = r; u.w.value = w; u.fill.value = fill; u.size.value = r + w * 6;
    this.mesh.position.set(x, y, z); this.mesh.visible = true;
  }
}

function haloTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.35, 'rgba(255,255,255,.45)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; full: number; size: number; col: THREE.Color; dust: boolean }

export class Fx {
  group = new THREE.Group();
  private discs: Disc[] = []; private used = 0;
  private walls: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private halo = haloTexture();
  private orbs: { g: THREE.Group; core: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; glow: THREE.Sprite }[] = [];
  private bits: Bit[] = []; private sparks: THREE.InstancedMesh; private puffs: THREE.InstancedMesh;
  private slash: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private beams: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; x: number; z: number; tx: number; tz: number }[] = [];
  private bursts: { x: number; z: number; col: string; r: number; vr: number; life: number; t: number }[] = [];
  private folds: { x: number; z: number; r: number; col: string; t: number }[] = [];
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(); private P = new THREE.Vector3(); private SC = new THREE.Vector3();
  private trail = 0;

  constructor() {
    for (let i = 0; i < 26; i++) { const d = new Disc(); d.mesh.renderOrder = 2; this.discs.push(d); this.group.add(d.mesh); }
    const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true); wallGeo.translate(0, 0.5, 0);
    for (let i = 0; i < 5; i++) {
      const w = new THREE.Mesh(wallGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color() }, a: { value: 1 }, time: { value: 0 } },
        vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 q; uniform vec3 col; uniform float a, time;
          void main(){ float n = 0.72 + 0.28 * sin(q.x * 150.0 + time * 9.0) * sin(q.x * 63.0 - time * 5.0); float al = pow(1.0 - q.y, 1.7) * n * a; gl_FragColor = vec4(mix(col, vec3(1.0), pow(1.0 - q.y, 4.0) * 0.6), al);
            #include <colorspace_fragment>
          }` }));
      w.visible = false; w.renderOrder = 3; w.frustumCulled = false; this.walls.push(w); this.group.add(w);
    }
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12), new THREE.MeshBasicMaterial()), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.setScalar(13); g.add(core, glow); g.visible = false; this.orbs.push({ g, core, glow }); this.group.add(g);
    }
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), 80);
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8a8a80', emissiveIntensity: 0.5 }), 50);
    for (const m of [this.sparks, this.puffs]) { m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color('#fff')); this.group.add(m); }

    // the sword trail: a crescent whose bright edge follows the blade
    const n = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = 1.45 - t * 2.9; for (const [r, v] of [[7.5, 0], [18.5, 1]]) { pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); uv.push(t, v); } if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx);
    this.slash = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color() }, head: { value: 0 }, a: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 q; uniform vec3 col; uniform float head, a;
        void main(){ float back = head - q.x; float t = step(0.0, back) * smoothstep(0.75, 0.0, back); float ends = smoothstep(0.0, 0.12, q.x) * smoothstep(1.0, 0.9, q.x);
          float band = smoothstep(0.15 + 0.5 * clamp(back, 0.0, 1.0), 1.0, q.y) * smoothstep(1.0, 0.94, q.y); float al = min(1.0, t * band * a * ends * 1.8); if (al < 0.01) discard;
          gl_FragColor = vec4(mix(col, vec3(1.0), pow(q.y, 5.0) * 0.8), al);
          #include <colorspace_fragment>
        }` }));
    this.slash.renderOrder = 4; this.slash.frustumCulled = false; this.slash.visible = false; this.group.add(this.slash);
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ map: this.halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; this.beams.push({ m, t: 9, x: 0, z: 0, tx: 0, tz: 0 }); this.group.add(m); }
  }

  /* ---------- requests ---------- */
  burst(x: number, z: number, col: string, r: number, vr: number, life: number) { this.bursts.push({ x, z, col, r, vr, life, t: 0 }); }
  /** A parried shockwave folds in on itself and races back to whoever sent it. */
  fold(x: number, z: number, r: number, col: string) { this.folds.push({ x, z, r, col, t: 0 }); }
  beam(x: number, z: number, tx: number, tz: number, col: string) { const b = this.beams.find(q => q.t > 0.35) ?? this.beams[0]; Object.assign(b, { x, z, tx, tz, t: 0 }); b.m.material.color.set(col); }
  spray(x: number, z: number, y: number, col: string, n: number, speed: number) {
    for (let i = 0; i < n && this.bits.filter(b => !b.dust).length < 80; i++) {
      const a = Math.random() * TAU, v = (0.35 + Math.random() * 0.75) * speed, life = 0.35 + Math.random() * 0.4;
      this.bits.push({ x, y: y + Math.random() * 6, z, vx: Math.cos(a) * v, vy: 14 + Math.random() * 46, vz: Math.sin(a) * v, life, full: life, size: 0.7 + Math.random() * 0.9, col: new THREE.Color(Math.random() < 0.3 ? '#ffffff' : col), dust: false });
    }
  }
  dust(x: number, z: number, n: number, speed: number, size: number, r = 2) {
    for (let i = 0; i < n && this.bits.filter(b => b.dust).length < 50; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5, v = speed * (0.7 + Math.random() * 0.5), life = 0.35 + Math.random() * 0.3;
      this.bits.push({ x: x + Math.cos(a) * r, y: 1, z: z + Math.sin(a) * r, vx: Math.cos(a) * v, vy: 4 + Math.random() * 6, vz: Math.sin(a) * v, life, full: life, size: size * (0.6 + Math.random() * 0.6), col: new THREE.Color('#e8dfc8'), dust: true });
    }
  }

  /* ---------- per frame ---------- */
  begin() { this.used = 0; for (const d of this.discs) d.mesh.visible = false; }
  disc(x: number, z: number, r: number, w: number, col: string, edge: string, a: number, fill = 0, y = 0.9) { if (this.used < this.discs.length) this.discs[this.used++].show(x, z, r, w, col, edge, a, fill, y); }

  update(dt: number, time: number, h: Hero, shots: Shot[], waves: Shockwave[]) {
    for (const b of this.bursts) { b.t += dt; b.r += b.vr * dt; const k = 1 - b.t / b.life; if (k > 0) this.disc(b.x, b.z, b.r, 1.5 * k + 0.4, b.col, '#ffffff', k); }
    this.bursts = this.bursts.filter(b => b.t < b.life);

    for (const f of this.folds) { f.t += dt / 0.2; const k = Math.max(0, 1 - f.t * f.t); this.disc(f.x, f.z, Math.max(2, f.r * k), 3.4, f.col, '#ffffff', 1, 0.12); this.disc(f.x, f.z, Math.max(2, f.r * k + 7), 1.4, f.col, '#ffffff', 0.5); }
    this.folds = this.folds.filter(f => f.t < 1);

    this.walls.forEach((w, i) => {
      const s = waves[i]; w.visible = !!s; if (!s) return;
      const E = ELEMENTS[s.el], a = clamp(1.35 - s.r / s.max * 0.8, 0.7, 1) * (s.hit ? 0.45 : 1);
      w.position.set(s.x, 0.6, s.y); w.scale.set(s.r, 8.5, s.r); w.material.uniforms.col.value.set(E.c); w.material.uniforms.a.value = a; w.material.uniforms.time.value = time;
      this.disc(s.x, s.y, s.r, 2.1, E.c, '#ffffff', a);
    });

    this.trail += dt; const drop = this.trail > 0.035; if (drop) this.trail = 0;
    this.orbs.forEach((o, i) => {
      const s = shots[i]; o.g.visible = !!s; if (!s) return;
      const E = ELEMENTS[s.el], y = 8 + Math.sin(time * 9 + i) * 0.4;
      o.g.position.set(s.x, y, s.y); o.core.material.color.set(E.l); o.glow.material.color.set(E.c); o.g.scale.setScalar(s.friendly ? 1.7 : 1);
      this.disc(s.x, s.y, 2.6, 0.7, E.c, E.l, 0.55, 0.8);
      if (drop && this.bits.length < 110) this.bits.push({ x: s.x, y, z: s.y, vx: (Math.random() - 0.5) * 6, vy: 6, vz: (Math.random() - 0.5) * 6, life: 0.35, full: 0.35, size: 1.1, col: new THREE.Color(E.c), dust: false });
    });

    let ns = 0, np = 0;
    for (const b of this.bits) {
      b.life -= dt; if (b.life <= 0) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.dust) { b.vx *= Math.exp(-4 * dt); b.vz *= Math.exp(-4 * dt); } else { b.vy -= 130 * dt; if (b.y < 0.6) { b.y = 0.6; b.vy *= -0.45; } }
      const k = b.life / b.full, sz = b.dust ? b.size * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62) : b.size * smooth(k * 1.6);
      this.M.compose(this.P.set(b.x, b.y, b.z), this.Q.setFromEuler(this.E.set(time * 6 + b.full * 50, b.full * 90, 0)), this.SC.setScalar(Math.max(0.01, sz)));
      if (b.dust && np < 50) { this.puffs.setMatrixAt(np, this.M); this.puffs.setColorAt(np++, b.col); }
      else if (!b.dust && ns < 80) { this.sparks.setMatrixAt(ns, this.M); this.sparks.setColorAt(ns++, b.col); }
    }
    this.bits = this.bits.filter(b => b.life > 0);
    this.sparks.count = ns; this.puffs.count = np;
    for (const m of [this.sparks, this.puffs]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

    const k = h.cd > 0 ? 1 - h.cd / T.SWING_COOLDOWN : 1;
    this.slash.visible = k < 0.92;
    if (this.slash.visible) { const u = this.slash.material.uniforms; u.col.value.set(ELEMENTS[h.el].c); u.head.value = smooth(k / 0.42) * 1.02; u.a.value = 1 - smooth((k - 0.4) / 0.5); this.slash.position.set(h.x, 9.5, h.y); this.slash.rotation.set(0, -h.a, 0); }

    for (const b of this.beams) {
      b.t += dt; b.m.visible = b.t < 0.32; if (!b.m.visible) continue;
      const head = clamp(b.t / 0.1, 0, 1), tail = clamp((b.t - 0.1) / 0.22, 0, 1), dx = b.tx - b.x, dz = b.tz - b.z, len = Math.hypot(dx, dz), mid = (head + tail) / 2;
      b.m.position.set(b.x + dx * mid, 1.6, b.z + dz * mid); b.m.scale.set(Math.max(0.1, len * (head - tail)) * 1.25, 1, 7 * (1 - tail)); b.m.rotation.y = -Math.atan2(dz, dx);
    }
  }
}
