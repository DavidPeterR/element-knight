# Element Knight

A top-down, sprite-stacked action game for one 7-year-old player. The design
source is "Element Knight — Design Bible v2 (Sprite-Stack Edition)".

This branch is at **Milestone 0**: the arena prototype in TypeScript, with
Creative Director rule 1 (the parry works anywhere) built in. The `main`
branch holds the earlier Godot project, which this replaces.

## Run it

```
npm install
npm run dev        # play in a browser, reloads on save
npm test           # the automated checks
npm run check      # type-check + tests + production build into dist/
```

**Device check:** tap the hearts during play to show frames per second, the
worst recent frame, the sound delay the browser reports, and the load time.

Keyboard, for testing on a PC: WASD or arrows to move, J or Space for the
sword, K or Shift for the shield, 1 to 5 for elements, Q and E to turn the
camera, H to switch hero.

## Layout

| Path | What it holds |
| --- | --- |
| `src/data/elements.ts` | The one 5 x 5 element table. Nothing else decides who beats whom |
| `src/data/tuning.ts` | Every timing and speed, in ticks, mirroring the bible's timing table |
| `src/data/monsters.ts` | Monster stats, the five arena waves, solid scenery, level plans |
| `src/sim/sim.ts` | The rules. Fixed 60 ticks per second, no screen, no sound, no randomness |
| `src/render/stack.ts` | Sprite stacking: slices baked once into 16 directions |
| `src/render/vox.ts` | Reads MagicaVoxel `.vox` files into the baker |
| `src/render/models.ts` | Loads the sculpts, recolours them per element, and makes the scenery |
| `src/render/view.ts` | Drawing: world into a low-resolution buffer, interface on top |
| `src/audio.ts` | Synthesised sound effects |
| `src/main.ts` | Input and the game loop |
| `tests/` | Element table, counter-first rule, parry rules, smart and idle bots |

The simulation never touches the DOM. That is what lets `tests/bots.test.ts`
play the whole game in milliseconds.

## Art from MagicaVoxel

Characters are `.vox` sculpts at 3 voxels per world unit. `src/render/vox.ts`
reads any version-150 `.vox` file into the baker, which lights and outlines
it for 16 directions.

| Sculpts | Where | Made by |
| --- | --- | --- |
| Knight: 10 poses (stand, 4 walk frames, 3 swing frames, shield, hurt) for boy and girl, 39 x 35 x 50 | `src/assets/knight/` | `python3 tools/gen_knight.py` |
| Golem 43 x 43 x 52 (stand, attack, 2 walk frames), imp 41 x 41 x 40 (wings level, up, down, cast), Treant 75 x 75 x 92 (stand, attack) | `src/assets/monsters/` | `python3 tools/gen_monsters.py` |

- Both scripts need only Python 3 (add `--preview` and Pillow for PNG sheets).
  They refuse to write a model that has floating parts.
- Every model faces +X with Z up. The knight holds the sword at +Y.
- Palette slots 17, 18 and 19 are the element's dark, primary and light
  colours. Each sculpt is baked once and recoloured per element.
- To change a sculpt by hand, open its file in MagicaVoxel, save, and rebuild.
  Re-running a script overwrites hand edits to the files it makes.
- Trees, rocks, crystals and shots are still made by formulas in
  `src/render/models.ts`, sampled at the same resolution.

## Motion

Sculpt frames are only half of the animation. `drawHero` and `drawMonster` in
`src/render/view.ts` add a motion layer that costs no art: each sprite is
moved, scaled and sheared about its feet (lean, bob, hop, breathing, rearing
up, squash on landing, stun wobble, white hit flash), and the hero's facing
eases through the in-between directions. The rules also emit `stop` events;
the loop in `src/main.ts` holds the frame for a few ticks so blows have weight.

## Rules worth knowing before changing code

- Numbers live in `src/data`. Change tuning there, never inline.
- Timers count ticks, not seconds.
- A timed parry must never take damage, at any distance, from any attack. `tests/parry.test.ts` holds this.
- The stun from a parry lands on the same tick as the parry. The pulse on screen is only a picture of it.

## Not built yet

Rooms and doors, hand-drawn stacks and the bake script, the Charger, Swooper
and Guard, Barnaby and gold, saving, the pause menu and assist options,
element signatures, hit-stop, Overdrive, the bow, music. See the bible,
section 12.
