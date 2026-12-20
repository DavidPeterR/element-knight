import struct
from pathlib import Path
from PIL import Image, ImageDraw

SX, SY, SZ = 39, 35, 50
CX, CY = 19, 17

# --- Flat Palette (1-indexed for MagicaVoxel .vox) ---
PALETTE = {
    1:  (56,  62,  76,  255),  # DARK_STEEL (boots, greaves)
    2:  (118, 128, 146, 255),  # STEEL (breastplate, helm, arms, legs)
    3:  (182, 194, 212, 255),  # LIGHT_STEEL (pauldrons, brim, shield rim)
    4:  (46,  50,  62,  255),  # DARK_CLOTH (under-tunic / leggings)
    5:  (36,  86,  188, 255),  # ROYAL_BLUE (tunic skirt, tabard, cape)
    6:  (20,  48,  118, 255),  # DARK_BLUE (cape hem)
    7:  (116, 72,  36,  255),  # LEATHER_BROWN (belt, sword grip)
    8:  (232, 184, 48,  255),  # GOLD (buckle, cross-guard, shield boss)
    9:  (238, 194, 152, 255),  # SKIN (face)
    10: (28,  28,  34,  255),  # DARK_EYE (eyes)
    11: (132, 74,  38,  255),  # HAIR_BROWN (girl ponytail & bangs)
    12: (245, 248, 255, 255),  # WHITE_EDGE (sword edge, eye glint)
    13: (190, 112, 96,  255),  # MOUTH
    14: (236, 160, 140, 255),  # BLUSH
    # Element slots strictly at 17, 18, 19
    17: (158, 56,  18,  255),  # ELEMENT_DARK
    18: (230, 102, 40,  255),  # ELEMENT_PRIMARY (plume, shield face)
    19: (255, 186, 92,  255),  # ELEMENT_LIGHT (sword blade)
}

DARK_STEEL      = 1
STEEL           = 2
LIGHT_STEEL     = 3
DARK_CLOTH      = 4
ROYAL_BLUE      = 5
DARK_BLUE       = 6
LEATHER_BROWN   = 7
GOLD            = 8
SKIN            = 9
DARK_EYE        = 10
HAIR_BROWN      = 11
WHITE_EDGE      = 12
MOUTH           = 13
BLUSH           = 14
ELEMENT_DARK    = 17
ELEMENT_PRIMARY = 18
ELEMENT_LIGHT   = 19


class VoxelGrid:
    def __init__(self, sx=SX, sy=SY, sz=SZ):
        self.sx, self.sy, self.sz = sx, sy, sz
        self.data = {}

    def set(self, x, y, z, c):
        x, y, z = int(round(x)), int(round(y)), int(round(z))
        if 0 <= x < self.sx and 0 <= y < self.sy and 0 <= z < self.sz:
            self.data[(x, y, z)] = c

    def box(self, x0, x1, y0, y1, z0, z1, c):
        for x in range(int(x0), int(x1) + 1):
            for y in range(int(y0), int(y1) + 1):
                for z in range(int(z0), int(z1) + 1):
                    self.set(x, y, z, c)

    def ellipsoid(self, cx, cy, cz, rx, ry, rz, c):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            for y in range(int(cy - ry - 1), int(cy + ry + 2)):
                for z in range(int(cz - rz - 1), int(cz + rz + 2)):
                    dx = (x - cx) / rx
                    dy = (y - cy) / ry
                    dz = (z - cz) / rz
                    if dx * dx + dy * dy + dz * dz <= 1.0:
                        self.set(x, y, z, c)

    def cylinder_y(self, cx, cz, y0, y1, r, c):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            for z in range(int(cz - r - 1), int(cz + r + 2)):
                if (x - cx) ** 2 + (z - cz) ** 2 <= r * r:
                    for y in range(int(y0), int(y1) + 1):
                        self.set(x, y, z, c)


def build_knight(variant="boy", pose="stand") -> VoxelGrid:
    g = VoxelGrid()

    # Pose offsets
    torso_z = 0
    head_x = 0
    left_leg_x = 0
    right_leg_x = 0
    left_leg_z = 0
    right_leg_z = 0
    sword_mode = "idle"
    shield_mode = "idle"

    if pose == "step":                 # full stride, rear foot lifting
        left_leg_x = 4
        right_leg_x = -3
        right_leg_z = 1
        torso_z = 1
    elif pose == "swing":
        sword_mode = "swing"
        head_x = 1
    elif pose == "shield":
        shield_mode = "block"
        torso_z = -1
    elif pose == "hurt":
        head_x = -3
        torso_z = -1
        sword_mode = "back"
    elif pose == "step2":
        left_leg_x = -3
        right_leg_x = 4
        left_leg_z = 1
        torso_z = 1
    elif pose == "step_h":             # in-between frames, so the legs do not jump
        left_leg_x = 2
        right_leg_x = -1
    elif pose == "step2_h":
        left_leg_x = -1
        right_leg_x = 2
    elif pose == "swing0":             # wind-up: sword raised, body rising
        sword_mode = "raise"
        torso_z = 1
    elif pose == "swing2":             # follow-through: sword swept across, body dipping
        sword_mode = "follow"
        head_x = 1
        torso_z = -1
    # arms swing against the legs while walking
    arm_l_x = {"step": -2, "step_h": -1, "step2": 2, "step2_h": 1}.get(pose, 0)
    arm_r_x = {"step": 1, "step2": -1}.get(pose, 0)

    # 1. Chunky Boots & Greaves (two legs with 2-voxel gap at Y=16,17)
    legs = [
        (11, 15, left_leg_x, left_leg_z),    # Left leg (-Y)
        (18, 22, right_leg_x, right_leg_z),  # Right leg (+Y)
    ]
    for y0, y1, lx, lz in legs:
        # Boots Z=0..5
        g.box(CX - 5 + lx, CX + 5 + lx, y0, y1, 0 + lz, 2 + lz, DARK_STEEL)
        g.box(CX - 5 + lx, CX + 4 + lx, y0, y1, 3 + lz, 5 + lz, DARK_STEEL)
        # Upper legs Z=6..11
        g.box(CX - 4 + lx, CX + 4 + lx, y0, y1, 6 + lz, 11 + lz, DARK_CLOTH)
        # Knee plates
        g.box(CX + 2 + lx, CX + 4 + lx, y0, y1, 7 + lz, 10 + lz, STEEL)

    # 2. Chunky Tunic skirt (Z=10..15)
    g.box(CX - 7, CX + 6, CY - 8, CY + 8, 10 + torso_z, 12 + torso_z, ROYAL_BLUE)
    g.box(CX - 6, CX + 6, CY - 8, CY + 8, 13 + torso_z, 14 + torso_z, ROYAL_BLUE)

    # 3. Leather belt & Gold buckle
    g.box(CX - 7, CX + 6, CY - 8, CY + 8, 14 + torso_z, 16 + torso_z, LEATHER_BROWN)
    g.box(CX + 5, CX + 7, CY - 2, CY + 2, 14 + torso_z, 16 + torso_z, GOLD)

    # 4. Chunky Torso (15 deep x 17 wide)
    g.box(CX - 7, CX + 7, CY - 8, CY + 8, 17 + torso_z, 25 + torso_z, STEEL)
    # Front royal blue tabard
    g.box(CX + 6, CX + 7, CY - 2, CY + 2, 17 + torso_z, 25 + torso_z, ROYAL_BLUE)

    # 5. Cape on back (-X side)
    g.box(CX - 10, CX - 7, CY - 8, CY + 8, 17 + torso_z, 25 + torso_z, ROYAL_BLUE)
    g.box(CX - 11, CX - 7, CY - 8, CY + 8, 13 + torso_z, 16 + torso_z, DARK_BLUE)

    # 6. Rounded Pauldrons (wider than torso)
    g.ellipsoid(CX, CY + 10, 24 + torso_z, 5.2, 4.0, 3.6, LIGHT_STEEL)
    g.ellipsoid(CX, CY - 10, 24 + torso_z, 5.2, 4.0, 3.6, LIGHT_STEEL)

    # 7. Chunky Arms
    # Right arm (+Y)
    g.box(CX - 3 + arm_r_x, CX + 3 + arm_r_x, CY + 9, CY + 12, 17 + torso_z, 23 + torso_z, STEEL)
    # Left arm (-Y)
    g.box(CX - 3 + arm_l_x, CX + 3 + arm_l_x, CY - 12, CY - 9, 17 + torso_z, 23 + torso_z, STEEL)

    # 8. Head & Helmet (~40% height: Z=26..45)
    hz = 26 + torso_z
    # Solid skin head core
    g.box(CX - 6 + head_x, CX + 6 + head_x, CY - 7, CY + 7, hz, hz + 12, SKIN)
    # Helm dome (solid chunky oval)
    g.ellipsoid(CX + head_x, CY, hz + 10, 9.2, 9.2, 9.2, STEEL)
    # Cut open face at front (+X)
    for x in range(CX + 5 + head_x, CX + 11 + head_x):
        for y in range(CY - 5, CY + 6):
            for z in range(hz + 2, hz + 9):
                g.data.pop((x, y, z), None)
    # Re-fill skin & eyes cleanly
    g.box(CX + 4 + head_x, CX + 6 + head_x, CY - 5, CY + 5, hz + 2, hz + 8, SKIN)
    g.box(CX + 6 + head_x, CX + 7 + head_x, CY - 4, CY - 2, hz + 4, hz + 6, DARK_EYE)
    g.box(CX + 6 + head_x, CX + 7 + head_x, CY + 2, CY + 4, hz + 4, hz + 6, DARK_EYE)
    # Light-steel brim above face
    g.box(CX + 5 + head_x, CX + 9 + head_x, CY - 7, CY + 7, hz + 9, hz + 10, LIGHT_STEEL)
    # Neck guard at back (-X)
    g.box(CX - 10 + head_x, CX - 6 + head_x, CY - 8, CY + 8, hz, hz + 4, STEEL)

    # 9. Variant Details: Boy Plume vs Girl Real Ponytail + Plume
    # Element crest along top of helmet (2-3 wide, using 17/18)
    g.box(CX - 6 + head_x, CX + 6 + head_x, CY - 1, CY + 1, hz + 17, hz + 20, ELEMENT_PRIMARY)
    g.box(CX - 8 + head_x, CX + 2 + head_x, CY - 1, CY + 1, hz + 19, hz + 22, ELEMENT_DARK)

    if variant == "girl":
        # Hair bangs peeking under brim
        g.box(CX + 5 + head_x, CX + 7 + head_x, CY - 5, CY + 5, hz + 7, hz + 8, HAIR_BROWN)
        # Sculpted ponytail sweeping out from back (-X) of helmet
        g.ellipsoid(CX - 10 + head_x, CY, hz + 9, 3.2, 3.2, 2.8, HAIR_BROWN)
        g.ellipsoid(CX - 13 + head_x, CY, hz + 5, 2.8, 3.4, 4.2, HAIR_BROWN)
        g.ellipsoid(CX - 14 + head_x, CY, hz + 1, 2.2, 2.8, 3.2, HAIR_BROWN)

    # 10. Sword (Right hand, +Y)
    sy_h = CY + 11
    if sword_mode == "idle":
        g.box(CX + 3 + arm_r_x, CX + 7 + arm_r_x, sy_h, sy_h + 1, 17 + torso_z, 19 + torso_z, LEATHER_BROWN)
        g.box(CX + 7 + arm_r_x, CX + 8 + arm_r_x, sy_h - 2, sy_h + 3, 16 + torso_z, 20 + torso_z, GOLD)
        for i in range(10):
            bx = CX + 9 + i + arm_r_x
            bz = 18 + torso_z - (i // 3)
            g.box(bx, bx, sy_h, sy_h + 1, bz - 1, bz + 1, ELEMENT_LIGHT)
            g.box(bx, bx, sy_h, sy_h + 1, bz + 1, bz + 1, WHITE_EDGE)
    elif sword_mode == "swing":
        # Wide forward arc
        g.box(CX + 4, CX + 8, sy_h - 1, sy_h + 1, 17 + torso_z, 19 + torso_z, LEATHER_BROWN)
        g.box(CX + 8, CX + 9, sy_h - 3, sy_h + 2, 16 + torso_z, 20 + torso_z, GOLD)
        for i in range(11):
            bx = CX + 10 + i
            by = sy_h - (i // 2)
            g.box(bx, bx, by, by + 1, 17 + torso_z, 19 + torso_z, ELEMENT_LIGHT)
            g.box(bx, bx, by, by, 17 + torso_z, 19 + torso_z, WHITE_EDGE)
    elif sword_mode == "raise":
        # Wind-up: sword lifted over the right shoulder, blade pointing up and back
        g.box(CX, CX + 3, sy_h, sy_h + 1, 21 + torso_z, 25 + torso_z, LEATHER_BROWN)
        g.box(CX - 2, CX + 5, sy_h, sy_h + 1, 26 + torso_z, 27 + torso_z, GOLD)
        for i in range(12):
            bx = CX + 1 - (i // 3)
            bz = 28 + torso_z + i
            g.box(bx, bx + 2, sy_h, sy_h + 1, bz, bz, ELEMENT_LIGHT)
            g.box(bx + 2, bx + 2, sy_h, sy_h + 1, bz, bz, WHITE_EDGE)
    elif sword_mode == "follow":
        # Follow-through: blade swept across the front of the body
        g.box(CX + 4, CX + 8, sy_h - 1, sy_h + 1, 17 + torso_z, 19 + torso_z, LEATHER_BROWN)
        g.box(CX + 8, CX + 9, sy_h - 3, sy_h + 2, 16 + torso_z, 20 + torso_z, GOLD)
        for i in range(13):
            bx = CX + 10 + (i // 4)
            by = sy_h - 2 - int(i * 1.3)
            g.box(bx, bx + 1, by, by + 1, 17 + torso_z, 19 + torso_z, ELEMENT_LIGHT)
            g.box(bx + 1, bx + 1, by, by + 1, 17 + torso_z, 19 + torso_z, WHITE_EDGE)
    elif sword_mode == "back":
        g.box(CX - 3, CX + 1, sy_h, sy_h + 1, 20 + torso_z, 22 + torso_z, LEATHER_BROWN)
        g.box(CX - 4, CX - 3, sy_h - 2, sy_h + 3, 19 + torso_z, 23 + torso_z, GOLD)
        for i in range(9):
            bx = CX - 5 - i
            bz = 21 + torso_z + (i // 3)
            g.box(bx, bx, sy_h, sy_h + 1, bz - 1, bz + 1, ELEMENT_LIGHT)
            g.box(bx, bx, sy_h, sy_h + 1, bz + 1, bz + 1, WHITE_EDGE)

    # 11. Shield (Left arm, -Y): 13 across (r=6), light-steel rim, ELEMENT_PRIMARY face, GOLD boss
    if shield_mode == "idle":
        sh_cx, sh_cz = CX + 1, 20 + torso_z
        sh_y0, sh_y1 = CY - 14, CY - 13
        g.cylinder_y(sh_cx, sh_cz, sh_y0, sh_y1, 6.4, LIGHT_STEEL)
        g.cylinder_y(sh_cx, sh_cz, sh_y0, sh_y1, 4.8, ELEMENT_PRIMARY)
        g.cylinder_y(sh_cx, sh_cz, sh_y0 - 1, sh_y0, 2.0, GOLD)
    elif shield_mode == "block":
        # Raised squarely in front (+X)
        # FIX: left forearm reaches forward to hold the shield, so it is not floating
        g.box(CX + 3, CX + 8, CY - 11, CY - 5, 18 + torso_z, 21 + torso_z, STEEL)
        for y in range(CY - 6, CY + 7):
            for z in range(15 + torso_z, 28 + torso_z):
                d2 = (y - CY) ** 2 + (z - (21 + torso_z)) ** 2
                if d2 <= 6.4 ** 2:
                    c = LIGHT_STEEL if d2 > 4.8 ** 2 else ELEMENT_PRIMARY
                    g.box(CX + 9, CX + 10, y, y, z, z, c)
                if d2 <= 2.0 ** 2:
                    g.set(CX + 11, y, z, GOLD)

    retouch(g, pose, torso_z, head_x)
    return g

def retouch(g, pose, tz, hx):
    """
    The detail pass: what a sculptor would touch up by hand in MagicaVoxel.
    Face, armour edges, cape, boots and shield, applied the same way to every
    pose so the knight looks like one character.
    """
    d = g.data
    hz = 26 + tz
    NB = ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))

    def is_face(x, y, z):
        return x >= CX + 4 + hx and abs(y - CY) <= 5 and z >= hz + 2

    # --- helmet: no bare skin except the face; a gorget under the chin ---
    for (x, y, z), c in list(d.items()):
        if c == SKIN and not is_face(x, y, z):
            d[(x, y, z)] = STEEL if z >= hz + 2 else DARK_STEEL
    # dark frame around the face opening
    for (x, y, z), c in list(d.items()):
        if c == STEEL and any(d.get((x + a, y + b, z + e)) == SKIN for a, b, e in NB):
            d[(x, y, z)] = DARK_STEEL
    # a rim line above the brim and a bright ridge under the plume
    for (x, y, z), c in list(d.items()):
        if c != STEEL or z < hz + 5:
            continue
        exposed = any((x + a, y + b, z + e) not in d for a, b, e in NB)
        if exposed and z == hz + 11:
            d[(x, y, z)] = DARK_STEEL
        elif exposed and z >= hz + 15 and abs(y - CY) <= 2:
            d[(x, y, z)] = LIGHT_STEEL

    # --- face: glints, cheeks, mouth; eyes squeeze shut when hurt ---
    fx = CX + 6 + hx
    if pose == "hurt":
        for y0 in (CY - 4, CY + 2):
            for y in range(y0, y0 + 3):
                for z in (hz + 4, hz + 6):
                    d[(fx, y, z)] = SKIN
                    d.pop((fx + 1, y, z), None)
        g.box(fx, fx, CY - 1, CY + 1, hz + 2, hz + 3, DARK_EYE)        # open mouth
    else:
        d[(fx + 1, CY - 4, hz + 6)] = WHITE_EDGE
        d[(fx + 1, CY + 2, hz + 6)] = WHITE_EDGE
        g.box(fx, fx, CY - 1, CY + 1, hz + 2, hz + 2, MOUTH)
    for y in (CY - 5, CY + 5):
        g.box(fx, fx, y, y, hz + 3, hz + 3, BLUSH)

    # --- breastplate: bright collar, dark hem and corners, a seam, two rivets ---
    for (x, y, z), c in list(d.items()):
        if c != STEEL or not (17 + tz <= z <= 25 + tz) or abs(y - CY) > 8 or abs(x - CX) > 7:
            continue
        edge_x, edge_y = abs(x - CX) == 7, abs(y - CY) == 8
        if z == 25 + tz:
            d[(x, y, z)] = LIGHT_STEEL
        elif z == 17 + tz or (edge_x and edge_y):
            d[(x, y, z)] = DARK_STEEL
        elif z == 21 + tz and (x == CX + 7 or edge_y):
            d[(x, y, z)] = DARK_STEEL
    for y0 in (CY - 6, CY + 5):
        g.box(CX + 7, CX + 7, y0, y0 + 1, 22 + tz, 23 + tz, GOLD)
    # pauldrons get a darker underside; arms get gauntlets
    for (x, y, z), c in list(d.items()):
        if abs(y - CY) >= 9 and 17 + tz <= z <= 28 + tz:
            if c == LIGHT_STEEL and z <= 21 + tz:
                d[(x, y, z)] = STEEL
            elif c == STEEL and z <= 18 + tz:
                d[(x, y, z)] = DARK_STEEL

    # --- cape: flared, folded, with a scalloped hem and gold clasps ---
    for (x, y, z), c in list(d.items()):
        if x <= CX - 8 and c in (ROYAL_BLUE, DARK_BLUE) and z >= 12 + tz and z <= 26 + tz:
            del d[(x, y, z)]
    top, bottom = 26 + tz, 11 + tz
    for z in range(bottom, top + 1):
        t = (top - z) / (top - bottom)
        back = CX - 8 - int(round(t * 3))                 # swings further back towards the hem
        half = 7 + int(round(t * 3))                      # and wider
        for y in range(CY - half, CY + half + 1):
            fold = (y - CY) % 4 == 0
            if z == bottom and (y - CY) % 4 in (1, 2):
                continue                                  # scalloped hem
            col = DARK_BLUE if fold or z <= bottom + 1 or abs(y - CY) == half else ROYAL_BLUE
            for x in range(back - 1, CX - 7):
                if (x, y, z) not in d:
                    d[(x, y, z)] = col
    for y0 in (CY - 8, CY + 7):
        g.box(CX - 8, CX - 7, y0, y0 + 1, 25 + tz, 26 + tz, GOLD)

    # --- boots: lighter toe caps and cuffs ---
    for (x, y, z), c in list(d.items()):
        if c == DARK_STEEL and z <= 5 and 11 <= y <= 22:
            if z == 5 or (z in (1, 2) and (x + 2, y, z) not in d):
                d[(x, y, z)] = STEEL

    # --- shield: a darker ring between the rim and the face ---
    for (x, y, z), c in list(d.items()):
        if c != ELEMENT_PRIMARY or z > 30 + tz:
            continue
        if y <= CY - 13:
            r2 = (x - (CX + 1)) ** 2 + (z - (20 + tz)) ** 2
        elif x >= CX + 9:
            r2 = (y - CY) ** 2 + (z - (21 + tz)) ** 2
        else:
            continue
        if r2 >= 3.9 ** 2:
            d[(x, y, z)] = ELEMENT_DARK


def floating_voxels(g):
    """Voxels not connected to the ground. Must be zero."""
    d = g.data
    start = [p for p in d if p[2] == 0]
    seen, stack = set(start), list(start)
    while stack:
        x, y, z = stack.pop()
        for a, b, e in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            q = (x + a, y + b, z + e)
            if q in d and q not in seen:
                seen.add(q)
                stack.append(q)
    return len(d) - len(seen)


def write_vox(grid: VoxelGrid, filepath: Path):
    voxels = bytearray()
    for (x, y, z), c in grid.data.items():
        voxels += struct.pack("<BBBB", x, y, z, c)

    def chunk(cid, content, children=b""):
        return cid + struct.pack("<II", len(content), len(children)) + content + children

    size_chunk = chunk(b"SIZE", struct.pack("<III", grid.sx, grid.sy, grid.sz))
    xyzi_chunk = chunk(b"XYZI", struct.pack("<I", len(grid.data)) + bytes(voxels))
    rgba_bytes = bytearray()
    for idx in range(1, 257):
        r, g, b, a = PALETTE.get(idx, (0, 0, 0, 255))
        rgba_bytes += struct.pack("<BBBB", r, g, b, a)
    rgba_chunk = chunk(b"RGBA", bytes(rgba_bytes))
    main_chunk = chunk(b"MAIN", b"", size_chunk + xyzi_chunk + rgba_chunk)
    filepath.write_bytes(b"VOX " + struct.pack("<I", 150) + main_chunk)


def render_review_sheet(grid: VoxelGrid, out_path: Path, scale: int = 3):
    views = [
        ("Front (+X)", lambda x, y, z: (y, SZ - 1 - z, x)),
        ("Right (+Y)", lambda x, y, z: (SX - 1 - x, SZ - 1 - z, y)),
        ("Back (-X)",  lambda x, y, z: (SY - 1 - y, SZ - 1 - z, -x)),
        ("Left (-Y)",  lambda x, y, z: (x, SZ - 1 - z, -y)),
        ("Top (+Z)",   lambda x, y, z: (y, SX - 1 - x, z)),
    ]
    pad = 12
    cw = max(SX, SY) * scale
    ch = max(SZ, SX) * scale + 18
    sheet = Image.new("RGBA", (len(views) * (cw + pad) + pad, ch + pad * 2), (24, 28, 36, 255))
    draw = ImageDraw.Draw(sheet)

    for i, (label, proj) in enumerate(views):
        ox = pad + i * (cw + pad)
        oy = pad + 18
        draw.text((ox, pad), label, fill=(220, 228, 240, 255))
        zbuf = {}
        for (x, y, z), c in grid.data.items():
            px, py, d = proj(x, y, z)
            if (px, py) not in zbuf or d > zbuf[(px, py)][0]:
                zbuf[(px, py)] = (d, c)
        for (px, py), (_, c) in zbuf.items():
            draw.rectangle([ox + px * scale, oy + py * scale, ox + (px + 1) * scale - 1, oy + (py + 1) * scale - 1], fill=PALETTE[c])
    sheet.save(out_path)


ROOT = Path(__file__).resolve().parent.parent
out_dir = ROOT / "src" / "assets" / "knight"
out_dir.mkdir(parents=True, exist_ok=True)
results = []

for variant in ["boy", "girl"]:
    for pose in ["stand", "step_h", "step", "step2_h", "step2", "swing0", "swing", "swing2", "shield", "hurt"]:
        model = build_knight(variant, pose)
        count = len(model.data)
        assert count >= 9000, f"{variant}_{pose} too thin: {count} voxels (need >= 9000)"
        for (x, y, z), c in model.data.items():
            assert 0 <= x < SX and 0 <= y < SY and 0 <= z < SZ, f"Out of bounds: {(x,y,z)}"
            assert c in PALETTE, f"Invalid palette index: {c}"
        loose = floating_voxels(model)
        assert loose == 0, f"{variant}_{pose}: {loose} floating voxels"
        vox_file = out_dir / f"{variant}_{pose}.vox"
        write_vox(model, vox_file)
        if "--preview" in __import__("sys").argv:
            render_review_sheet(model, ROOT / "tools" / f"preview_{variant}_{pose}.png")
        results.append((vox_file.name, count))

print(f"All {len(results)} .vox files passed assertions:")
for name, count in results:
    print(f"  {name}: {count:,} voxels")
