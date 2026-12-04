# Progress

## Milestone M0: Skeleton

- [x] M0-1 Project. Godot project with the fixed setup and repository layout. Opens headless with zero errors or warnings.
- [x] M0-2 Tight loop. GUT 9.6.1 vendored into `addons/gut`. `tools/check.sh` imports, parse-checks every script, runs GUT headless. Verified green / red / green.
- [x] M0-3 Exports. Web (PWA) and Android presets in `export_presets.cfg`.
- [x] M0-4 Docs. This file and `docs/DECISIONS.md` created.

**Milestone M0 is done.**

**State of `tools/check.sh`:** green (no tests yet; M1 adds the first real ones).

**M0-3 detail:**
- Export templates 4.7.2.stable installed.
- Web (PWA): exports clean from the command line (`--export-release "Web"`). Verified in a real Chrome tab served from a local server: loads with zero console errors, shows "Tap to start", and the label disappears on first click/tap (`src/shell/boot.gd`). PWA manifest and service worker are generated.
- Android: preset is valid (Godot accepts it and gets to the SDK check, not a config error) but export itself is blocked, as expected: no Java JDK and no Android SDK (`platform-tools`/`build-tools`) on this machine. This was agreed to be skipped for now; the Web preset carries milestones M0 through M3.

**Waiting on David:**
- Human gate A: open the empty build on the tablet. The PWA exports with `godot --headless --export-release "Web" builds/web/index.html`, then serve `builds/web/` over HTTP (not `file://`) and open it on the tablet. The APK needs Java JDK + Android SDK installed first (see `docs/SETUP.md` section 2) — tell me when that's done and I'll export and verify it the same way.
