# Progress

## Milestone M0: Skeleton

- [x] M0-1 Project. Godot project with the fixed setup and repository layout. Opens headless with zero errors or warnings.
- [x] M0-2 Tight loop. GUT 9.6.1 vendored into `addons/gut`. `tools/check.sh` imports, parse-checks every script, runs GUT headless. Verified green / red / green.
- [ ] M0-3 Exports. Web (PWA) and Android presets.
- [ ] M0-4 Docs. This file and `docs/DECISIONS.md` created.

**State of `tools/check.sh`:** green (no tests yet; M1 adds the first real ones).

**Waiting on David:**
- Preflight gaps: no Godot export templates, no Java JDK, no Android SDK, no `adb` on this machine. Per the plan, Android is being skipped for now; the Web (PWA) preset carries milestones M0 through M3. Export templates are being installed now (needed even for the Web preset). Android tooling can be installed later, before Gate A if David wants the APK too.
