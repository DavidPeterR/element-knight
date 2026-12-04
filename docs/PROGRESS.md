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
- PWA manifest: landscape, full screen (`display: fullscreen`, `orientation: landscape`). Test addon and tools excluded from the export.
- Android: preset is valid (Godot accepts it and gets to the SDK check, not a config error) but export itself is blocked, as expected: no Java JDK and no Android SDK (`platform-tools`/`build-tools`) on this machine. Deferred by David on 2026-12-04: the PWA is enough unless Gate B shows the parry feels late in the browser.

**Waiting on David:**
- Human gate A: install the PWA on the tablet and confirm it runs in landscape, full screen. Export with `godot --headless --export-release "Web" builds/web/index.html`. The tablet needs the build served over **HTTPS** (GitHub Pages, itch.io or Netlify, for example): over plain `http://` on the home network it runs as a web page but cannot install or work offline. No APK for now (see DECISIONS.md).
