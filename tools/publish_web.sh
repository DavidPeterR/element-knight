#!/usr/bin/env bash
# Export the Web (PWA) build and publish it to GitHub Pages.
# The site is served from the `gh-pages` branch of the `origin` remote.
# That branch holds only the latest build and is force-pushed each time,
# so the ~40 MB engine file does not pile up in the repository's history.
#
# Usage: tools/publish_web.sh            export, then publish
#        tools/publish_web.sh --no-export publish builds/web as it is
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILD_DIR="$PROJECT_DIR/builds/web"

if [ "${1:-}" != "--no-export" ]; then
	if [ -n "${GODOT_PATH:-}" ]; then
		GODOT="$GODOT_PATH"
	elif command -v godot >/dev/null 2>&1; then
		GODOT="godot"
	else
		echo "Godot not found. Set GODOT_PATH to the Godot 4 executable (see docs/SETUP.md)." >&2
		exit 1
	fi
	echo "== Exporting Web build =="
	mkdir -p "$BUILD_DIR"
	"$GODOT" --headless --path "$PROJECT_DIR" --export-release "Web" "$BUILD_DIR/index.html"
fi

[ -f "$BUILD_DIR/index.html" ] || { echo "No build in $BUILD_DIR" >&2; exit 1; }

REMOTE_URL="$(git -C "$PROJECT_DIR" remote get-url origin)"
SOURCE_SHA="$(git -C "$PROJECT_DIR" rev-parse --short HEAD)"
NAME="$(git -C "$PROJECT_DIR" config user.name)"
EMAIL="$(git -C "$PROJECT_DIR" config user.email)"

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R "$BUILD_DIR/." "$STAGE/"
rm -f "$STAGE"/*.import "$STAGE/.gdignore"
touch "$STAGE/.nojekyll"   # serve files as they are, no Jekyll processing

echo "== Publishing to gh-pages =="
git -C "$STAGE" init -q -b gh-pages
git -C "$STAGE" -c user.name="$NAME" -c user.email="$EMAIL" add -A
git -C "$STAGE" -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "Web build from $SOURCE_SHA"
git -C "$STAGE" push -q -f "$REMOTE_URL" gh-pages

echo "== Published build of $SOURCE_SHA. GitHub Pages updates within a minute or two. =="
