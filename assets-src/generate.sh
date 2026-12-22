#!/usr/bin/env bash
# Generates one sheet with Codex from a reference image.
# Usage: assets-src/generate.sh <reference.png> <output.png> "<what to draw>"
set -euo pipefail
reference=$(realpath "$1")
output=$(realpath -m "$2")
name=$(basename "$output")
# An empty work directory keeps parallel runs from touching each other's files.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
timeout 900 codex exec -m gpt-6.3-astra --skip-git-repo-check --sandbox workspace-write -C "$work" -i "$reference" -- "Use your built-in image generation tool (do not draw it with code). The attached image is the visual reference from our original game Bastion Cero. $3 Do not imitate any existing game. Save the final PNG as $name in the current directory and create no other files. If image generation is unavailable, say so exactly and create nothing." < /dev/null > "$work/log.txt" 2>&1 || { tail -n 20 "$work/log.txt"; exit 1; }
test -s "$work/$name" || { tail -n 20 "$work/log.txt"; exit 1; }
mv "$work/$name" "$output"
echo "$output"
