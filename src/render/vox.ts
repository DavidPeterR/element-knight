// Reads MagicaVoxel .vox files (version 150) into the same Model the baker
// uses, so a knight sculpted in MagicaVoxel is lit, outlined and turned
// exactly like the code-made placeholders.

import { Model } from './stack';

export interface VoxFile { w: number; d: number; h: number; voxels: Uint8Array; palette: [number, number, number][] }

/** Decode the base64 data URL that Vite's `?inline` import produces. */
export function dataUrlToBytes(url: string): Uint8Array {
  const bin = atob(url.slice(url.indexOf(',') + 1)), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function parseVox(bytes: Uint8Array): VoxFile {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const id = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (id(0) !== 'VOX ') throw new Error('not a .vox file');
  let w = 0, d = 0, h = 0, voxels: Uint8Array = new Uint8Array(0);
  const palette: [number, number, number][] = [];
  let o = 8;
  if (id(o) !== 'MAIN') throw new Error('.vox file has no MAIN chunk');
  o += 12;                                            // MAIN has no content of its own, only children
  while (o + 12 <= bytes.length) {
    const cid = id(o), n = dv.getUint32(o + 4, true), kids = dv.getUint32(o + 8, true), c = o + 12;
    if (cid === 'SIZE') { w = dv.getUint32(c, true); d = dv.getUint32(c + 4, true); h = dv.getUint32(c + 8, true); }
    else if (cid === 'XYZI' && !voxels.length) voxels = bytes.subarray(c + 4, c + 4 + dv.getUint32(c, true) * 4);   // first model only
    else if (cid === 'RGBA') for (let i = 0; i < 255; i++) palette[i + 1] = [bytes[c + i * 4], bytes[c + i * 4 + 1], bytes[c + i * 4 + 2]];
    o = c + n + kids;
  }
  if (!w || !voxels.length) throw new Error('.vox file has no model');
  return { w, d, h, voxels, palette };
}

/**
 * Turn a .vox file into a Model. `recolour` may replace a voxel's colour,
 * given its position and palette index: that is how one sculpt becomes five
 * elements, or a boy and a girl.
 */
export function voxToModel(v: VoxFile, recolour?: (index: number, x: number, y: number, z: number) => [number, number, number] | null): Model {
  const vox = new Uint16Array(v.w * v.d * v.h), pal: [number, number, number][] = [], seen = new Map<string, number>();
  for (let i = 0; i < v.voxels.length; i += 4) {
    const x = v.voxels[i], y = v.voxels[i + 1], z = v.voxels[i + 2], ci = v.voxels[i + 3];
    if (x >= v.w || y >= v.d || z >= v.h) continue;
    const col = (recolour && recolour(ci, x, y, z)) || v.palette[ci] || [255, 0, 255];
    const key = col.join(',');
    let p = seen.get(key);
    if (p === undefined) { p = pal.length; pal.push(col); seen.set(key, p); }
    vox[(z * v.d + y) * v.w + x] = p + 1;
  }
  return { w: v.w, d: v.d, h: v.h, vox, pal };
}
