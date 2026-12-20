// Sprite stacking. A model is a small voxel grid cut into flat slices. Each
// stack is baked ONCE into 16 directions, so at run time every object is one
// ordinary sprite draw. (Design bible, section 3.)
//
// The bake also paints the light: because every direction is baked on its
// own, light can come from the same side of the SCREEN (upper left) at every
// camera angle, and each frame gets a dark one-pixel outline.
//
// In the full game the bake moves to build time and reads hand-drawn slice
// strips; here the models are made by code as placeholders.

export const TAU = Math.PI * 2;
export const PITCH = 0.6;   // the ground plane is squashed to 60% of its height
export const DIRS = 16;

export interface Model { w: number; d: number; h: number; vox: Uint16Array; pal: [number, number, number][] }
/** `sc` is how many screen pixels each baked pixel covers: 1 for full-resolution art, 2 for the older placeholders. */
export interface Baked { frames: HTMLCanvasElement[]; ax: number; ay: number; h: number; sc: number }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const hash = (x: number, y: number, z: number) => (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (r: number, g: number, b: number) =>
  '#' + ((1 << 24) | (clamp(Math.round(r), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255)).toString(16).slice(1);

export const hexToRgb = rgb;
export function shade(hex: string, f: number): string { const [r, g, b] = rgb(hex); return toHex(r * f, g * f, b * f); }
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** fn(x, y, z) uses centred x and y; +x is the model's FRONT, z is up. Return a #rrggbb colour or null. */
export function makeModel(w: number, d: number, h: number, fn: (x: number, y: number, z: number) => string | null): Model {
  const hw = (w - 1) / 2, hd = (d - 1) / 2;
  const vox = new Uint16Array(w * d * h), pal: [number, number, number][] = [], index = new Map<string, number>();
  for (let z = 0; z < h; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
    const col = fn(x - hw, y - hd, z);
    if (!col) continue;
    let i = index.get(col);
    if (i === undefined) { i = pal.length; pal.push(rgb(col)); index.set(col, i); }
    vox[(z * d + y) * w + x] = i + 1;
  }
  return { w, d, h, vox, pal };
}

const LIGHT_X = -0.85, LIGHT_Y = -0.5;      // towards the light, in screen space: upper left
const OUTLINE: [number, number, number] = [18, 24, 30];

/** Draw the slices bottom to top, each lifted 1 pixel, for 16 angles, lit and outlined. */
export function bake(m: Model): Baked {
  const { w, d, h, vox, pal } = m;
  const R = Math.ceil(Math.hypot(w, d)) + 4;
  const fw = R, fh = Math.ceil(R * PITCH) + h + 5;
  const ax = Math.floor(fw / 2), ay = fh - Math.ceil((R * PITCH) / 2) - 2;
  const at = (x: number, y: number, z: number) => (x < 0 || y < 0 || z < 0 || x >= w || y >= d || z >= h ? 0 : vox[(z * d + y) * w + x]);
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = d;
  const tctx = tmp.getContext('2d')!, img = tctx.createImageData(w, d), px = img.data;
  const frames: HTMLCanvasElement[] = [];
  // Most of a sculpt's grid is empty, so list the filled cells of each layer once.
  const layers: Int32Array[] = [];
  for (let z = 0; z < h; z++) {
    const cells: number[] = [];
    for (let j = 0; j < w * d; j++) if (vox[z * w * d + j]) cells.push(j);
    layers.push(Int32Array.from(cells));
  }

  for (let i = 0; i < DIRS; i++) {
    const c = document.createElement('canvas'); c.width = fw; c.height = fh;
    const x2 = c.getContext('2d', { willReadFrequently: true })!; x2.imageSmoothingEnabled = false;
    const a = (i * TAU) / DIRS, ca = Math.cos(a), sa = Math.sin(a);
    // the light direction turned into this model's own axes
    const lx = LIGHT_X * ca + LIGHT_Y * sa, ly = -LIGHT_X * sa + LIGHT_Y * ca;
    const sx = lx > 0.3 ? 1 : lx < -0.3 ? -1 : 0, sy = ly > 0.3 ? 1 : ly < -0.3 ? -1 : 0;
    const alx = Math.abs(lx), aly = Math.abs(ly);

    for (let z = 0; z < h; z++) {
      const cells = layers[z];
      if (!cells.length) continue;
      px.fill(0);
      for (let n = 0; n < cells.length; n++) {
        const j = cells[n], x = j % w, y = (j / w) | 0, o = j * 4, v = vox[z * w * d + j];
        let f = at(x, y, z + 1) ? 0.8 : 1.06;                     // tops catch the light, sides do not
        f *= 0.86 + 0.2 * (h > 1 ? z / (h - 1) : 1);               // lighter towards the top
        if (sx) { if (!at(x + sx, y, z)) f += 0.1 * alx; if (!at(x - sx, y, z)) f -= 0.14 * alx; }
        if (sy) { if (!at(x, y + sy, z)) f += 0.1 * aly; if (!at(x, y - sy, z)) f -= 0.14 * aly; }
        if (f > 1.22) f = 1.22;
        const p = pal[v - 1];
        px[o] = clamp(p[0] * f, 0, 255); px[o + 1] = clamp(p[1] * f, 0, 255); px[o + 2] = clamp(p[2] * f, 0, 255); px[o + 3] = 255;
      }
      tctx.putImageData(img, 0, 0);
      for (let s = 0; s < 2; s++) {
        x2.setTransform(1, 0, 0, 1, 0, 0);
        x2.translate(ax + 0.5, ay - z - s * 0.5);
        x2.scale(1, PITCH); x2.rotate(a);
        x2.drawImage(tmp, -w / 2, -d / 2);
      }
    }

    // dark one-pixel outline around the silhouette
    x2.setTransform(1, 0, 0, 1, 0, 0);
    const id = x2.getImageData(0, 0, fw, fh), src = id.data, out = new Uint8ClampedArray(src);
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < fw && y < fh && src[(y * fw + x) * 4 + 3] > 127;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const o = (y * fw + x) * 4;
      if (src[o + 3] > 127) { out[o + 3] = 255; continue; }
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) { out[o] = OUTLINE[0]; out[o + 1] = OUTLINE[1]; out[o + 2] = OUTLINE[2]; out[o + 3] = 255; }
      else out[o + 3] = 0;
    }
    x2.putImageData(new ImageData(out, fw, fh), 0, 0);
    frames.push(c);
  }
  return { frames, ax, ay, h, sc: 1 };
}
