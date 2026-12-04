#!/usr/bin/env bash
# The tight loop: import, parse-check every script, run all GUT tests headless.
# Must be green before every commit.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ -n "${GODOT_PATH:-}" ]; then
	GODOT="$GODOT_PATH"
elif command -v godot >/dev/null 2>&1; then
	GODOT="godot"
else
	echo "Godot not found. Set GODOT_PATH to the Godot 4 executable (see docs/SETUP.md)." >&2
	exit 1
fi

echo "== Importing project =="
"$GODOT" --headless --path "$PROJECT_DIR" --import --quit

echo "== Checking every script parses =="
"$GODOT" --headless --path "$PROJECT_DIR" -s res://tools/check_scripts.gd

echo "== Running GUT tests =="
"$GODOT" --headless --path "$PROJECT_DIR" -s res://addons/gut/gut_cmdln.gd -gconfig=res://.gutconfig.json

echo "== check.sh: all green =="
