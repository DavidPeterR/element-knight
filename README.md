# Element Knight

A top-down action game about turning attacks back on whoever threw them. The
design source is "Element Knight — Design Bible v3 (Public Release)".

This is the **`polished-3d`** branch: the same rules as `sprite-stack-ts`
at first, now with the parry chain, drawn as smooth, softly lit 3D instead of 16-bit sprite
stacks. Play still happens on a flat plane from a fixed, tilted camera.

| Branch | What it holds |
| --- | --- |
| `polished-3d` | This look: jointed 3D characters, Three.js |
| `sprite-stack-ts` | The 16-bit sprite-stack look and its `.vox` sculpts |
| `main` | The earlier Godot project |

## Run it

```
npm install
npm run dev        # play in a browser, reloads on save
npm test           # the automated checks
npm run check      # type-check + tests + production build into dist/
```

**Device check:** tap the hearts during play for frames per second, sound
delay, load time and the current picture quality.

Keyboard: WASD or arrows to move, J or Space for the sword, K or Shift for the
shield, 1 to 5 for elements, Q and E to turn the camera, H to switch hero.

## Layout

| Path | What it holds |
| --- | --- |
| `src/data/` | Element table, tuning in ticks, monsters and waves |
| `src/sim/sim.ts` | The rules. Fixed 60 ticks per second, no screen, no sound, no randomness |
| `src/render/kit.ts` | Modelling kit: smooth shapes, per-vertex colour, merging |
| `src/render/hero.ts` | The knight, boy and girl, and all their movement |
| `src/render/beasts.ts` | Golem, imp and Treant, and shared monster behaviour |
| `src/render/world.ts` | The clearing: paving, grass, trees, pillars, crystals |
| `src/render/fx.ts` | Shockwaves, sword trail, sparks, dust, shots |
| `src/render/hud.ts` | The interface, on a 2D canvas above the 3D view |
| `src/render/view.ts` | Scene, light, camera, and matching models to the rules |
| `tests/` | Element table, counter-first rule, parry rules, parry chain, element signatures, bots |

## Rules worth knowing before changing code

- Numbers live in `src/data`. Timers count ticks, not seconds.
- A timed parry must never take damage, at any distance, from any attack.
- Slow motion and the camera push belong to the display loop. The rules only ever advance in whole ticks.
- Even the best sword play must need the parry: the smart bot has to finish with a chain of 5 or more.
- The view only reads the simulation. All animation is code in `hero.ts` and
  `beasts.ts`: there are no model or animation files.
- Every model is built while loading. Nothing is created during a fight.
- The element colour comes from the `el` materials, one set per character.
- On a slow device the view lowers its own resolution, up to three steps.
- Ground colours stay muted, so characters and attack markers stand out.
