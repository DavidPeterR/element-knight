#!/usr/bin/env python3
"""
Generate the monster sculpts as MagicaVoxel .vox files (version 150), at the
same resolution as the knight: 3 voxels per world unit.

    python3 tools/gen_monsters.py            # writes src/assets/monsters/*.vox (an idle and an attack pose each)
    python3 tools/gen_monsters.py --preview  # also writes preview PNGs (needs Pillow)

Axes: +X is the monster's front, +Z is up, feet on Z = 0 (the imp floats).
Palette slots 17, 18, 19 are the element's DARK, PRIMARY and LIGHT colours;
the game recolours them. The Treant is always Earth and uses no element slots.

Every model is checked before it is written: inside the grid, one connected
piece (nothing floating), and no part thinner than the engine can show.
"""
import math
import struct
import sys
from pathlib import Path

EL_D, EL_P, EL_L = 17, 18, 19


def h3(x, y, z):
    """Small deterministic hash for texture."""
    n = (int(x) * 73856093) ^ (int(y) * 19349663) ^ (int(z) * 83492791)
    n &= 0xFFFFFFFF
    n ^= n >> 13
    n = (n * 1274126177) & 0xFFFFFFFF
    return n ^ (n >> 16)


class Grid:
    """Voxel grid addressed with centred x and y; z is absolute."""

    def __init__(self, sx, sy, sz):
        self.sx, self.sy, self.sz = sx, sy, sz
        self.cx, self.cy = sx // 2, sy // 2
        self.d = {}

    def put(self, x, y, z, c):
        if c is None:
            return
        X, Y, Z = int(round(x)) + self.cx, int(round(y)) + self.cy, int(round(z))
        if 0 <= X < self.sx and 0 <= Y < self.sy and 0 <= Z < self.sz:
            self.d[(X, Y, Z)] = c

    def cut(self, x, y, z):
        self.d.pop((int(round(x)) + self.cx, int(round(y)) + self.cy, int(round(z))), None)

    def has(self, x, y, z):
        return (int(round(x)) + self.cx, int(round(y)) + self.cy, int(round(z))) in self.d

    def ell(self, cx, cy, cz, rx, ry, rz, col):
        """Solid ellipsoid. `col` is a palette index or a function (x, y, z) -> index or None."""
        for x in range(int(math.floor(cx - rx)), int(math.ceil(cx + rx)) + 1):
            for y in range(int(math.floor(cy - ry)), int(math.ceil(cy + ry)) + 1):
                for z in range(int(math.floor(cz - rz)), int(math.ceil(cz + rz)) + 1):
                    if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1.0:
                        self.put(x, y, z, col(x, y, z) if callable(col) else col)

    def box(self, x0, x1, y0, y1, z0, z1, col):
        for x in range(int(x0), int(x1) + 1):
            for y in range(int(y0), int(y1) + 1):
                for z in range(int(z0), int(z1) + 1):
                    self.put(x, y, z, col(x, y, z) if callable(col) else col)

    def capsule(self, p0, p1, r0, r1, col):
        """A limb: spheres strung from p0 to p1, radius easing from r0 to r1."""
        n = max(2, int(math.dist(p0, p1) * 2))
        for i in range(n + 1):
            t = i / n
            r = r0 + (r1 - r0) * t
            self.ell(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t, r, r, r, col)

    # ---- post-processing -------------------------------------------------
    NB = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))

    def surface(self):
        return [p for p in self.d if any((p[0] + a, p[1] + b, p[2] + c) not in self.d for a, b, c in self.NB)]

    def hollow(self):
        """Drop voxels two or more layers below the surface. They can never be seen, and it keeps files small."""
        surf = set(self.surface())
        near = set(surf)
        for p in surf:
            for a, b, c in self.NB:
                q = (p[0] + a, p[1] + b, p[2] + c)
                if q in self.d:
                    near.add(q)
        self.d = {p: c for p, c in self.d.items() if p in near}

    def floating(self, from_ground=True):
        start = [p for p in self.d if p[2] == 0] if from_ground else [max(self.d, key=lambda p: -abs(p[0] - self.cx) - abs(p[1] - self.cy))]
        seen, stack = set(start), list(start)
        while stack:
            p = stack.pop()
            for a, b, c in self.NB:
                q = (p[0] + a, p[1] + b, p[2] + c)
                if q in self.d and q not in seen:
                    seen.add(q)
                    stack.append(q)
        return len(self.d) - len(seen)


# ============================================================================
# GOLEM  —  43 x 43 x 52.  A walking boulder with an element crust and core.
# ============================================================================
G_STONE, G_STONE_D, G_STONE_L, G_CRACK = 1, 2, 3, 4
GOLEM_PALETTE = {
    1: (143, 139, 124), 2: (104, 100, 90), 3: (172, 168, 150), 4: (66, 62, 56),
    17: (74, 122, 34), 18: (121, 179, 58), 19: (201, 229, 138),
}


def golem(attack=False, step=0):
    g = Grid(43, 43, 52)       # tall enough for the raised fists of the attack pose

    def rock(x, y, z):
        k = h3(x // 3, y // 3, z // 3) % 10
        return G_STONE_D if k < 2 else G_STONE_L if k == 2 else G_STONE

    for s in (-1, 1):                                    # feet and legs; `step` swings them for the walk
        fwd = step * s * 3
        up = 1 if step * s < 0 else 0                    # the rear foot lifts
        g.ell(1 + fwd, s * 7, 2.5 + up, 7, 5.5, 3, rock)
        g.capsule((fwd, s * 7, 4 + up), (0, s * 7, 13), 5, 5.5, rock)
    g.ell(0, 0, 22, 12.5, 13.5, 12, rock)                # body
    for s in (-1, 1):
        g.ell(0, s * 14.5, 29, 6.5, 6, 6, rock)          # shoulder boulders
        if attack:                                       # both fists raised, about to slam
            g.capsule((0, s * 15.5, 31), (3, s * 16.5, 41), 4, 4.2, rock)
            g.ell(5, s * 16.5, 45, 5.5, 4.4, 5, rock)
            g.box(8, 10, s * 16.5 - 3, s * 16.5 + 3, 44, 45, G_CRACK)
        else:
            g.capsule((0, s * 16.5, 27), (1, s * 16.5, 14), 4, 4.2, rock)   # arms
            g.ell(3, s * 16.5, 9, 6, 4.4, 5.5, rock)     # fists
            g.box(6, 8, s * 16.5 - 3, s * 16.5 + 3, 8, 9, G_CRACK)          # knuckle line
    g.ell(2, 0, 37, 7, 7.5, 6.5, rock)                   # head

    # cracks across the front of the body
    for (x, y, z) in g.surface():
        cx, cy = x - g.cx, y - g.cy
        if cx > 2 and 12 < z < 32 and g.d[(x, y, z)] in (G_STONE, G_STONE_D, G_STONE_L):
            if (cy + 2 * z) % 17 == 0 or (cy - 2 * z) % 23 == 0:
                g.d[(x, y, z)] = G_CRACK

    # face: heavy brow, glowing eyes, a cracked jaw
    g.box(6, 9, -6, 6, 39, 40, G_STONE_D)
    for s in (-1, 1):
        g.box(7, 9, min(s * 2, s * 5), max(s * 2, s * 5), 36, 38, EL_L)
        g.box(8, 9, min(s * 3, s * 4), max(s * 3, s * 4), 37, 37, EL_L)
    g.box(6, 8, -4, 4, 33, 33, G_CRACK)
    for y in (-3, 0, 3):
        g.box(7, 8, y, y + 1, 32, 32, G_STONE_L)

    # glowing core set into the chest
    g.ell(11.5, 0, 21, 4.5, 5, 5, G_CRACK)
    g.ell(12.5, 0, 21, 3.2, 3.4, 3.4, EL_L)
    g.ell(13.5, 0, 21, 1.6, 1.8, 1.8, G_STONE_L if attack else EL_P)   # the core flares when it attacks

    # element crystals growing from the shoulders
    for s in (-1, 1):
        g.capsule((0, s * 14.5, 33), (-1, s * 17, 41), 2.8, 1.3, EL_P)
        g.ell(-1, s * 17, 42, 1.4, 1.4, 1.6, EL_L)
        g.capsule((-3, s * 12, 33), (-5, s * 12.5, 39), 2.2, 1.2, EL_D)

    # element crust on everything that faces up
    for (x, y, z) in list(g.d):
        if z >= 27 and (x, y, z + 1) not in g.d and g.d[(x, y, z)] in (G_STONE, G_STONE_D, G_STONE_L):
            k = h3((x - g.cx) // 2, (y - g.cy) // 2, 5) % 6
            if k < 4:
                c = EL_P if k < 3 else EL_D
                g.d[(x, y, z)] = c
                if (x, y, z - 1) in g.d and g.d[(x, y, z - 1)] in (G_STONE, G_STONE_D, G_STONE_L):
                    g.d[(x, y, z - 1)] = c
    return g, GOLEM_PALETTE, True


# ============================================================================
# IMP  —  41 x 41 x 40.  A floating caster: big head, horns, bat wings, an orb.
# ============================================================================
I_BONE, I_BONE_D, I_WHITE, I_DARK = 1, 2, 3, 4
IMP_PALETTE = {
    1: (239, 233, 216), 2: (201, 192, 164), 3: (255, 255, 255), 4: (28, 28, 38),
    17: (111, 185, 201), 18: (189, 238, 245), 19: (255, 255, 255),
}


def imp(attack=False, flap=0):
    g = Grid(41, 41, 40)

    def skin(x, y, z):
        return EL_D if h3(x // 2, y // 2, z // 2) % 9 == 0 else EL_P

    # bat wings first, so the body covers their roots
    for s in (-1, 1):
        for dy in range(0, 12):
            y = s * (5 + dy)
            top = 30 - dy * 0.35 + flap * dy * 0.42          # `flap` lifts or drops the wing tips
            bottom = 15 + dy * 0.7 + (dy % 4) * 1.4 + flap * dy * 0.42
            for z in range(int(bottom), int(top) + 1):
                bone = dy % 4 == 0 or z >= top - 1
                g.box(-6, -5, y, y, z, z, EL_P if bone else EL_D)
        g.ell(-5.5, s * 16.5, 26.5 + flap * 4.6, 1.3, 1.3, 1.6, I_BONE)   # wing claw

    g.ell(0, 0, 12, 6, 6, 7, skin)                                   # body
    g.ell(3.5, 0, 11.5, 3.5, 4, 5, EL_L)                             # pale belly
    g.ell(1, 0, 24, 9, 9, 9, skin)                                   # head
    for s in (-1, 1):
        for k in range(4):                                           # pointed ears
            g.box(-1, 1, min(s * (9 + k), s * (10 + k)), max(s * (9 + k), s * (10 + k)), 23 + k, 25 + k, skin)
        g.ell(0, s * 5, 32, 2.6, 2.6, 2.6, I_BONE_D)                 # horns curling up and out
        g.ell(-1, s * 6.5, 35, 2.1, 2.1, 2.1, I_BONE)
        g.ell(-1, s * 7.5, 37.5, 1.5, 1.5, 1.5, I_BONE)
        g.box(-1, 2, min(s * 2, s * 4), max(s * 2, s * 4), 3, 7, skin)   # dangling legs
        g.box(3, 8, min(s * 4, s * 6), max(s * 4, s * 6), 11, 14, skin)  # arms reaching forward

    # face: big angry eyes, a fanged grin
    for s in (-1, 1):
        for y in range(2, 6):
            for z in range(22, 28):
                if z <= 27 - (5 - y) * 0.7:                          # brows slant down to the middle
                    g.box(8, 10, s * y, s * y, z, z, I_WHITE)
        g.box(9, 10, min(s * 2, s * 3), max(s * 2, s * 3), 23, 24, I_DARK)   # pupils
        for y in range(1, 7):                                        # brow line
            z = 28 - int((6 - y) * 0.7)
            g.box(8, 10, s * y, s * y, z, z, EL_D)
    g.box(8, 9, -4, 4, 17 if attack else 18, 19, I_DARK)             # mouth opens wider to cast
    for y in (-3, 2):
        g.box(9, 10, y, y + 1, 19, 20, I_WHITE)

    # the orb it casts with, held between the hands
    orb = 4.8 if attack else 3.4                                      # the orb swells as it casts
    g.ell(10 + (1 if attack else 0), 0, 12.5, orb, orb, orb, EL_L)
    g.ell(11 + (2 if attack else 0), 0, 12.5, orb * 0.55, orb * 0.55, orb * 0.55, I_WHITE)

    # tail curling up behind
    path = [(-6, 0, 9), (-9, 0, 7), (-12, 0, 7), (-14, 0, 9), (-15, 0, 12)]
    for a, b in zip(path, path[1:]):
        g.capsule(a, b, 1.6, 1.6, skin)
    g.ell(-15, 0, 14.5, 2.4, 2.4, 2.6, EL_D)
    return g, IMP_PALETTE, False


# ============================================================================
# BRAMBLE-CLAW TREANT  —  75 x 75 x 92.  The Level 1 boss.
# ============================================================================
(T_BARK, T_BARK_D, T_BARK_L, T_DEEP, T_LEAF, T_LEAF_L, T_LEAF_D, T_LEAF_XL,
 T_GLOW, T_MOUTH, T_TEETH, T_MOSS, T_THORN, T_GLOW_L) = range(1, 15)
TREANT_PALETTE = {
    1: (122, 82, 48), 2: (85, 53, 25), 3: (150, 104, 60), 4: (52, 32, 14),
    5: (79, 154, 50), 6: (134, 199, 79), 7: (47, 107, 34), 8: (179, 224, 112),
    9: (182, 255, 90), 10: (36, 18, 6), 11: (239, 230, 200), 12: (95, 138, 54),
    13: (58, 38, 18), 14: (235, 255, 190),
}


def treant(attack=False):
    g = Grid(75, 75, 92)

    def bark(x, y, z):
        k = h3(x // 2, y // 2, z // 3) % 7
        return T_BARK_D if k < 2 else T_BARK_L if k == 2 else T_BARK

    def leaf(x, y, z):
        k = h3(x // 3, y // 3, z // 3) % 12
        if k == 11 and z > 74:
            return T_LEAF_XL
        return T_LEAF_L if k < 2 else T_LEAF_D if k < 5 else T_LEAF

    def trunk_r(z):
        if z < 8:
            return 13.5 - z * 0.35
        if z < 30:
            return 10.7 - (z - 8) * 0.03
        if z < 52:
            return 10.0 + (z - 30) * 0.09
        return 12.0 - (z - 52) * 0.5

    # roots
    for k in range(7):
        a = k * math.tau / 7 + 0.3
        g.capsule((math.cos(a) * 8, math.sin(a) * 8, 5), (math.cos(a) * 21, math.sin(a) * 21, 1.5), 4.5, 2.2, bark)

    # trunk with vertical ridges
    for z in range(0, 59):
        r = trunk_r(z)
        for x in range(-16, 17):
            for y in range(-16, 17):
                ridge = math.sin(math.atan2(y, x) * 6 + z * 0.12)
                if x * x + y * y <= (r + 1.3 * ridge) ** 2:
                    g.put(x, y, z, T_DEEP if ridge < -0.55 else T_BARK_L if ridge > 0.75 else bark(x, y, z))

    # arms: shoulder, elbow, forearm, hand, four claws
    for s in (-1, 1):
        g.ell(0, s * 12, 48, 6, 6, 5.5, bark)
        g.capsule((0, s * 13, 48), (2, s * 24, 37), 5, 4.6, bark)
        g.ell(2, s * 24.5, 37, 5.2, 5.2, 5, bark)
        if attack:                                                   # claws swung up and forward
            g.capsule((2, s * 24.5, 37), (16, s * 23, 43), 4.6, 4.2, bark)
            g.ell(19, s * 22.5, 44, 5.5, 5.5, 5, bark)
            for dy in (-4.5, -1.5, 1.5, 4.5):
                tip = (29, s * 22.5 + dy * 1.3, 37)
                g.capsule((22, s * 22.5 + dy, 44), tip, 1.9, 1.2, T_BARK_D)
                g.ell(tip[0], tip[1], tip[2], 1.3, 1.3, 1.3, T_TEETH)
        else:
            g.capsule((2, s * 24.5, 36), (9, s * 26, 17), 4.6, 4.2, bark)
            g.ell(11, s * 26, 13, 5.5, 5.5, 5, bark)
            for dy in (-4.5, -1.5, 1.5, 4.5):
                tip = (18, s * 26 + dy * 1.25, 3)
                g.capsule((13, s * 26 + dy, 12), tip, 1.9, 1.2, T_BARK_D)
                g.ell(tip[0], tip[1], tip[2], 1.3, 1.3, 1.3, T_TEETH)
        g.ell(-1, s * 14, 53, 5, 5, 3.5, leaf)                       # leaves on the shoulders

    # brambles spiralling up the trunk, with thorns
    for t in range(0, 165):
        z = 9 + t * 0.25
        a = t * 0.09 + 2.2
        front = abs(math.atan2(math.sin(a), math.cos(a))) < 0.85
        if front and 19 < z < 46:
            continue                                                  # keep the face clear
        r = trunk_r(z) + 1.6
        g.ell(math.cos(a) * r, math.sin(a) * r, z, 1.8, 1.8, 1.5, T_THORN)
        if t % 9 == 0:
            g.capsule((math.cos(a) * r, math.sin(a) * r, z), (math.cos(a) * (r + 3.5), math.sin(a) * (r + 3.5), z + 1.5), 1.4, 1.0, T_BARK_L)

    # face on the front (+X): mouth, eyes, brow, nose
    for y in range(-7, 8):
        lo, hi = (20 if attack else 23) + abs(y) * 0.3, 29.5 - abs(y) * 0.2      # the mouth gapes in a roar
        for z in range(int(lo), int(hi) + 1):
            for x in range(9, 17):
                g.cut(x, y, z)
            g.put(8, y, z, T_MOUTH)
            g.put(7, y, z, T_MOUTH)
    for y in range(-6, 6, 3):
        g.box(9, 10, y, y + 1, 27, 29, T_TEETH)                       # upper teeth
        g.box(9, 10, y + 1, y + 2, 20 if attack else 23, 21 if attack else 24, T_TEETH)   # lower teeth
    for s in (-1, 1):
        for ay in range(3, 9):
            y = s * ay
            top = 38 + (ay - 3) * 0.6
            for z in range(35, int(top) + 1):
                for x in range(10, 17):
                    g.cut(x, y, z)
                g.put(9, y, z, T_GLOW)
                g.put(10, y, z, T_GLOW_L if 5 <= ay <= 6 and 36 <= z <= 37 else T_GLOW)
            for z in range(int(top) + 1, int(top) + 4):               # angry brow, low in the middle
                g.box(10, 13, y, y, z, z, T_BARK_D)
    g.ell(12, 0, 33, 2.5, 2.5, 2.5, T_BARK_L)

    # canopy: one big crown, a ring of clumps, a top tuft, and low tufts
    blobs = [(0, 0, 70, 20, 20, 17), (0, 0, 82, 11, 11, 9)]
    for k in range(6):
        a = k * math.tau / 6 + 0.4
        blobs.append((math.cos(a) * 16, math.sin(a) * 16, 63 + 3 * (k % 2), 12, 12, 10.5))
    for k in range(4):
        a = k * math.tau / 4 + 0.9
        blobs.append((math.cos(a) * 9, math.sin(a) * 9, 56, 7, 7, 5))
    for b in blobs:
        g.ell(*b, leaf)
    return g, TREANT_PALETTE, True


# ============================================================================
# .vox writer, checks, previews
# ============================================================================
def write_vox(g, palette, path):
    def chunk(cid, content, children=b""):
        return cid + struct.pack("<II", len(content), len(children)) + content + children

    body = bytearray()
    for (x, y, z), c in g.d.items():
        body += struct.pack("<BBBB", x, y, z, c)
    rgba = bytearray()
    for i in range(1, 257):
        r, gg, b = palette.get(i, (0, 0, 0))
        rgba += struct.pack("<BBBB", r, gg, b, 255)
    kids = (chunk(b"SIZE", struct.pack("<III", g.sx, g.sy, g.sz))
            + chunk(b"XYZI", struct.pack("<I", len(g.d)) + bytes(body))
            + chunk(b"RGBA", bytes(rgba)))
    path.write_bytes(b"VOX " + struct.pack("<I", 150) + chunk(b"MAIN", b"", kids))


def preview(g, palette, path, scale=3):
    from PIL import Image, ImageDraw
    views = [("Front (+X)", lambda x, y, z: (y, g.sz - 1 - z, x)),
             ("Right (+Y)", lambda x, y, z: (g.sx - 1 - x, g.sz - 1 - z, y)),
             ("Back (-X)", lambda x, y, z: (g.sy - 1 - y, g.sz - 1 - z, -x)),
             ("Top (+Z)", lambda x, y, z: (y, g.sx - 1 - x, z))]
    cw, ch, pad = max(g.sx, g.sy) * scale, max(g.sz, g.sx) * scale + 18, 12
    sheet = Image.new("RGB", (len(views) * (cw + pad) + pad, ch + pad * 2), (24, 28, 36))
    draw = ImageDraw.Draw(sheet)
    for i, (label, proj) in enumerate(views):
        ox, oy = pad + i * (cw + pad), pad + 18
        draw.text((ox, pad), label, fill=(220, 228, 240))
        zbuf = {}
        for (x, y, z), c in g.d.items():
            px, py, depth = proj(x, y, z)
            if (px, py) not in zbuf or depth > zbuf[(px, py)][0]:
                zbuf[(px, py)] = (depth, c)
        for (px, py), (_, c) in zbuf.items():
            draw.rectangle([ox + px * scale, oy + py * scale, ox + (px + 1) * scale - 1, oy + (py + 1) * scale - 1], fill=palette[c])
    sheet.save(path)


def main():
    out = Path(__file__).resolve().parent.parent / "src" / "assets" / "monsters"
    out.mkdir(parents=True, exist_ok=True)
    jobs = [
        ("golem", golem, {}), ("golem_attack", golem, {"attack": True}),
        ("golem_walk1", golem, {"step": 1}), ("golem_walk2", golem, {"step": -1}),
        ("imp", imp, {}), ("imp_attack", imp, {"attack": True}),
        ("imp_up", imp, {"flap": 1}), ("imp_down", imp, {"flap": -1}),
        ("treant", treant, {}), ("treant_attack", treant, {"attack": True}),
    ]
    for name, build, kwargs in jobs:
        g, palette, grounded = build(**kwargs)
        solid = len(g.d)
        loose = g.floating(grounded)
        assert loose == 0, f"{name}: {loose} floating voxels"
        assert all(c in palette for c in g.d.values()), f"{name}: colour outside its palette"
        if grounded:
            assert any(p[2] == 0 for p in g.d), f"{name}: does not stand on the ground"
        xs, ys, zs = [p[0] for p in g.d], [p[1] for p in g.d], [p[2] for p in g.d]
        assert min(xs) >= 1 and max(xs) <= g.sx - 2 and min(ys) >= 1 and max(ys) <= g.sy - 2, f"{name}: touches the grid edge and may be clipped"
        g.hollow()
        assert g.floating(grounded) == 0, f"{name}: hollowing broke it apart"
        write_vox(g, palette, out / f"{name}.vox")
        if "--preview" in sys.argv:
            preview(g, palette, out.parent.parent.parent / "tools" / f"preview_{name}.png")
        print(f"{name}: {g.sx} x {g.sy} x {g.sz}, {solid:,} voxels solid, {len(g.d):,} written, "
              f"x {min(xs)}..{max(xs)} y {min(ys)}..{max(ys)} z {min(zs)}..{max(zs)}")


if __name__ == "__main__":
    main()
