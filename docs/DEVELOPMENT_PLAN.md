# Element Knight: development plan

You are the engineer on a family game project. David (the producer) works part-time and reviews your work. His 7-year-old son is the Creative Director and the only player. Build the game in this repository, one ticket at a time, and stop at every human gate.

## Sources of truth

- `docs/DESIGN_BIBLE.md` is the design authority: every rule, number, control and limit. Read the whole file once per session before coding. This plan gives the build order and the done criteria only, and repeats no design values.
- `docs/PROGRESS.md` is the build state. You maintain it.
- `docs/DECISIONS.md` is the log of choices the bible left open. You maintain it.
- The Godot project itself (project settings, export presets, `--help` output) is the authority on tooling. Look things up there and in the official Godot docs for the installed version.

When the bible and this plan disagree, the bible wins. When the bible is silent, take the simplest option that serves its three pillars, record it in `docs/DECISIONS.md` in one line, and continue. When two bible sections contradict each other, stop and ask David.

## Scope of this plan

Build through the **vertical slice**: Level 1 complete and playable on an Android tablet by touch (bible section 10, phases 2 and 3). Levels 2 to 5 are planned only after Gate 3 passes.

## Fixed setup

- Godot 4, latest stable installed on this machine. GDScript with static typing on every variable, parameter and return.
- Compatibility renderer. Viewport, stretch, filter and tick settings exactly as bible section 9, "Pixel-perfect setup".
- Two export presets from the first milestone: Web (PWA enabled, landscape) and Android (APK, landscape).
- Tests with the GUT addon, vendored into `addons/gut`.
- All tunable numbers live in Godot resource files under `data/`. Code reads them and holds no gameplay constants.
- Every timer counts physics ticks.
- Placeholder art only: flat-colour rectangles and simple shapes you generate yourself at the bible's sprite sizes, one colour per element plus its icon. Final art arrives later from the family.

## Repository layout

```
project.godot
addons/gut/
data/            resources: elements, hero tuning, weapons, enemies, shop, helpers
src/core/        pure rules with no scene dependencies (damage, elements, stamina, parry, save)
src/hero/  src/enemies/  src/combat/  src/ui/  src/levels/  src/shell/
scenes/          one folder per area, mirrors src/
tests/           GUT tests, mirrors src/core/
tools/check.sh   the tight loop: import, parse-check, run all tests headless
docs/
```

## How you work

**The tight loop.** `tools/check.sh` imports the project, checks every script parses, and runs all GUT tests headless. It must be green before every commit. Build it in milestone M0 and confirm it goes red on a deliberately broken test before trusting it.

**Test-first for rules.** Everything in `src/core/` is written test-first: element multipliers, the damage path, stamina pips, the parry window, status timers, prices and save round-trips. Scene behaviour (movement, AI, UI) is verified by running the scene headless for errors, then by David on the device.

**What only a human can judge.** Feel, fun, readability on a small screen and comfort of touch buttons. For these, your job is to make tuning easy: build the debug tuning panel in M4, expose every feel value in it, and hand David a short test script. Report feel as "ready for David to test", never as "done".

**One ticket, one commit.** Each ticket below is one small commit with a message naming the ticket ID. Work on a branch named for the milestone. David merges and pushes.

**Session protocol.** Start every session by reading this plan, the bible and `docs/PROGRESS.md`, then take the first unchecked ticket. End every session by updating `docs/PROGRESS.md`: tickets finished, the state of `tools/check.sh`, anything waiting on David.

**Ask David before:** installing or upgrading anything outside the repository, creating signing keys, adding any third-party addon or asset besides GUT, or changing a value in the bible.

## Step 0: preflight

Check the machine and print one table with a pass or fail per row: Godot version and its export templates, Git, Node.js, Java and the Android SDK paths in Godot's editor settings, `adb` and whether a device is attached, the Godot MCP server, and any Godot skill present in `.claude/skills`. Compare against `docs/SETUP.md`.

Done when the table is printed and David has confirmed every failed row is fixed or deliberately skipped. Android rows may be skipped; the Web preset then carries the early milestones.

## Milestones

Each ticket lists its done criterion. A milestone is done when every ticket is done and `tools/check.sh` is green.

### M0. Skeleton

- **M0-1 Project.** Godot project with the fixed setup and repository layout. Done: the project opens headless with zero errors or warnings.
- **M0-2 Tight loop.** GUT vendored, `tools/check.sh` written. Done: green on a passing sample test, red on a failing one, sample removed.
- **M0-3 Exports.** Web (PWA) and Android presets. Done: both export from the command line; the web build loads from a local server and shows a "Tap to start" screen that starts audio on first touch.
- **M0-4 Docs.** `docs/PROGRESS.md` and `docs/DECISIONS.md` created.

**Human gate A.** Stop. David opens the empty build on the tablet as an installed PWA (served over HTTPS) and confirms it runs in landscape, full screen. The APK is deferred: it is built only if Gate B shows the parry feels late in the browser (bible section 9, "PWA or Android app?").

### M1. Core rules (pure code, test-first)

- **M1-1 Elements.** Element table as a resource. Done: tests cover all 25 pairings and assert each element beats exactly one and loses to exactly one.
- **M1-2 Damage path.** One function takes a hit (amount, element, source, can-parry flag) and a target, and returns the outcome. Done: tests cover counter, neutral, wrong element, same element and riposte, matching the bible's "Starting numbers".
- **M1-3 Shield.** Stamina pips, block cost, refill, guard break. Done: tests cover every rule in "Shield stamina as pips".
- **M1-4 Parry.** Parry window and anti-mash rule on tick counts, plus Elemental Counter. Done: tests cover a hit on each edge of the window and a mashed press.
- **M1-5 Statuses.** Crack, Pierce and Gust (the three Level 1 needs). Done: tests cover apply, tick and expire.
- **M1-6 Save.** Save file per slot with a version number. Done: a round-trip test and a test that an unknown or damaged file loads as a fresh save.

### M2. Hero movement

- **M2-1 State machine.** Hero states from bible section 9. Done: every transition is listed in one table in the code and exercised in a headless scene run.
- **M2-2 Movement.** Run, variable jump, coyote time, jump buffer, corner nudge, all tuned from one resource. Done: a grey test room with platforms and ledges runs with no errors.
- **M2-3 Hero choice.** Boy and girl placeholders sharing one body, switchable at any time. Done: switching mid-jump keeps state.
- **M2-4 Debug overlay.** Hitboxes, state name, tick counter, frame-step. Done: toggles from a hidden key and a four-finger tap.

### M3. Touch controls

- **M3-1 Input layer.** Touch buttons, keyboard and gamepad all emit the same input actions. Done: gameplay code references actions only.
- **M3-2 Layout.** The buttons and positions in bible section 8, inside the device safe area, with three sizes and a left-handed mirror. Done: screenshots at 4:3, 16:10 and 20:9 show no overlap with the HUD.
- **M3-3 Touch behaviour.** Multi-touch, enlarged touch areas, sliding between the arrows, vibration hooks. Done: move, jump and attack register together in a scripted multi-touch test.
- **M3-4 Staged buttons.** A button is drawn only once its level flag is set. Done: one call reveals each button.

### M4. Combat feel

- **M4-1 Attack.** Three-hit combo with attack buffer, hitbox and hurtbox, hit-stop, white flash. Done: frame counts match the bible's frame data, asserted in a test that steps ticks.
- **M4-2 Defence.** Block, parry, riposte, guard break, dodge with invincible ticks, invincibility after a hit. Done: each wired to the M1 rules; tick-step tests pass.
- **M4-3 Training dummy.** A grey enemy that attacks on a visible rhythm with the bible's telegraph rule, including a red unblockable attack. Done: it can be parried, blocked, dodged and defeated.
- **M4-4 Tuning panel.** An in-game panel, opened from the debug overlay, with a slider for every feel value: parry window, riposte time, dodge ticks, button size, game speed. Changes apply live and save to a tuning file. Done: David can change the parry window on the tablet without a rebuild.

**Human gate B (the bible's Gate 2).** Stop. Give David a five-minute test script. He and his son play the dummy room on the tablet. Continue only when David says the parry is fun; apply the values he tuned to `data/`.

### M5. Enemies

- **M5-1 Enemy base.** Shared state machine (patrol, notice, wind-up, attack, recover, stunned), driven by an enemy resource. Done: a new enemy is one resource plus one palette.
- **M5-2 Bodies.** Walker and Hopper. Done: both obey the telegraph rule and die through the damage path.
- **M5-3 Level 1 roster.** Mud Boulder and Bramble Imp (Earth), Puff Wisp (Air), each showing its element by colour and icon. Done: counter, neutral and wrong-element hit counts match the bible in a scripted test.

### M6. Elements in play

- **M6-1 Element badge.** Tap to open the slow-motion picker; only owned elements show. Done: works by touch with the game at quarter speed.
- **M6-2 Hint arrow.** Points at the counter element until three enemies of that kind are beaten. Done: counter stored in the save.
- **M6-3 Elemental Counter.** Wired into parry with its own sound and flash. Done: tick-step test shows the doubled stun.

### M7. Level 1: Whispering Meadows

- **M7-1 Level kit.** Tilemap, camera, room transitions, checkpoint banners, death and respawn with nothing lost. Done: a two-room loop runs with respawn under two seconds.
- **M7-2 First half.** Rooms that introduce buttons one at a time, in the order the bible gives. Done: each new button's room can be cleared using only buttons already taught plus the new one.
- **M7-3 Guardian.** Stone Sentinel; defeating it grants Earth. Done: element badge appears on the win.
- **M7-4 Second half.** Rooms mixing Earth and Air enemies so the player must swap. Done: every room is beatable with either order of swaps.
- **M7-5 Boss.** Bramble-Claw Treant with health bar, telegraphed attacks, an opening after each chain, and Air wisp summons. Done: beatable in the bible's target fight length by a scripted input test; unlocks Overdrive on the win.
- **M7-6 Secrets.** One heart piece and gold chests, one needing Earth to reach. Done: all recorded in the save.

### M8. Barnaby and the economy

- **M8-1 Gold.** Drops, chests, HUD counter. Done: a full scripted Level 1 run pays within 10% of the bible's Level 1 budget.
- **M8-2 Camp and shop.** Barnaby at the level entrance, touch shop with icons first, the Level 1 stock, Barnaby's Gossip. Done: buy, equip and save round-trip.
- **M8-3 Items.** Potions, the three early upgrades, two charm slots. Done: each effect covered by a test or tick-step check.

### M9. Shell

- **M9-1 Screens.** Title, three save slots, pause, world map with Level 1. Done: reachable by touch only.
- **M9-2 Helpers.** The helpers in bible section 8, switchable any time. Done: each takes effect without a restart.
- **M9-3 Mobile lifecycle.** Pause and save on focus loss, back button, screen off. Done: killing the app mid-level resumes at the last checkpoint.
- **M9-4 Sound.** Placeholder chiptune effects, one hit sound per element, parry sound in low-latency mode on web. Done: no sound plays before the first tap on web.

### M10. Slice hardening

- **M10-1 Death log.** Each death position appended to a file, with a debug heat-map view. Done: positions from a test run display.
- **M10-2 Performance.** Done: a steady 60 fps on the tablet for a full Level 1 run, measured with Godot's monitor and reported for the PWA, and for the APK too if Gate B adopted it.
- **M10-3 Bug pass.** Play every room start to finish headless with scripted input. Done: zero errors or warnings in the log.

**Human gate C (the bible's Gate 3).** Stop. David runs the playtest in bible section 13. Write `docs/NEXT.md`: what the death log shows, what you would change, and a ticket list for Level 2 in this same format.

## Reporting at a gate

One short message: what is built, the state of `tools/check.sh`, the build to open, the test script for David, and the open questions. Then wait.
