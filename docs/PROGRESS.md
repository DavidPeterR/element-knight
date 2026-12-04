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

**Human gate A: passed (2026-12-04).** David installed the PWA on the tablet from https://davidpeterr.github.io/element-knight/ and launched it from the home screen: full screen (no browser bar), stays landscape when the tablet is turned upright, and "Tap to start" clears on a tap, leaving the empty grey screen. APK not tested; deferred (see DECISIONS.md).

**Next:** milestone M1 (core rules, test-first), starting with M1-1 Elements.

**Publishing:** the repository is public at https://github.com/DavidPeterR/element-knight. `tools/publish_web.sh` exports the Web build and force-pushes it to the `gh-pages` branch, which GitHub Pages serves over HTTPS. Commits use the GitHub no-reply email.
