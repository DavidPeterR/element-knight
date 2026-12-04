# Setup before the first development session

For David. Do these once on the computer where Claude Code will run. The agent checks all of them in its Step 0 preflight and tells you what is missing.

## 1. Required software

| What | Why | How |
| --- | --- | --- |
| Godot 4, latest stable (standard build, not .NET) | The engine | godotengine.org/download |
| Godot export templates | Needed to export Web and Android builds | In Godot: Editor > Manage Export Templates > Download and Install |
| Git | Version control | git-scm.com |
| Node.js 18 or newer | Runs the Godot MCP server below | nodejs.org |
| Claude Code, model set to Opus 5.5 | The coding agent | `/model` inside Claude Code |

Make the `godot` command available in your terminal, or note the full path to the Godot executable. The agent runs Godot from the command line.

## 2. Required for the Android app (can wait until gate A)

The PWA needs none of this. The APK needs:

1. A Java JDK and the Android SDK. Installing Android Studio gives you the SDK. Use the JDK version Godot's Android export page asks for, for your Godot version.
2. In Godot: Editor > Editor Settings > Export > Android, set the Java SDK path and the Android SDK path.
3. On the tablet: enable Developer options and USB debugging, connect by cable, and accept the prompt.

Official guide: docs.godotengine.org > Tutorials > Export > Exporting for Android.

## 3. Recommended: Godot MCP server

This lets the agent start the Godot project, read its error output, and stop it. Without it the agent can still work through the command line, with more friction.

```
claude mcp add godot -e GODOT_PATH=/full/path/to/godot -- npx @coding-solo/godot-mcp
```

Restart Claude Code afterwards. This is a community project, not made by Godot or Anthropic.

## 4. Optional: a Godot skill

No skill is required. Opus 5.5 already writes GDScript. A Godot skill mainly helps it avoid Godot 3 habits and common parse errors. If you want one, this community skill covers typed GDScript for Godot 4:

```
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill godot-gdscript --agent claude-code
```

Run it inside the game's repository; it installs into `.claude/skills/`. Read the installed `SKILL.md` before the first session. Community skills are instructions the agent will follow, so treat one like any third-party dependency.

Install at most one Godot skill. Several overlapping ones give the agent conflicting advice.

## 5. Skills you already have that this plan uses

No install needed if your plugins are enabled in Claude Code: `tdd` (the core rules are test-first), `implement`, `qa`, `diagnosing-bugs`, `commit`.

## 6. Put the documents in the repository

```
element-knight/
  docs/DESIGN_BIBLE.md
  docs/DEVELOPMENT_PLAN.md
  docs/SETUP.md
```

Then `git init`, make a first commit, and create a private GitHub repository.

## 7. Kickoff prompt

Paste this as the first message in Claude Code, opened in the repository folder:

```
Read docs/DEVELOPMENT_PLAN.md and docs/DESIGN_BIBLE.md in full.
Run Step 0 (preflight) and show me the table. Install nothing yet.
After I confirm, start milestone M0 and stop at human gate A.
```

For every later session:

```
Read docs/DEVELOPMENT_PLAN.md, docs/DESIGN_BIBLE.md and docs/PROGRESS.md, then continue with the next unchecked ticket. Stop at the next human gate.
```
