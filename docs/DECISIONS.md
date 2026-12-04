# Decisions

Choices the bible or the plan left open. One line each, newest at the bottom.

- 2026-12-04: GUT version pinned to 9.6.1 (latest tagged release compatible with Godot 4.7). The plan names the addon but not a version.
- 2026-12-04: David: the PWA is enough for now. Gate A is PWA-only; the Android preset stays in `export_presets.cfg` but the APK is not built unless Gate B shows the parry feels late in the browser.
- 2026-12-04: Web preset set to landscape and full screen (the plan's "landscape, full screen"). `addons/gut`, `tools` and `.gutconfig.json` excluded from both exports; `builds/.gdignore` stops Godot importing exported files.
