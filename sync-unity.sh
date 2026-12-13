#!/usr/bin/env bash
set -euo pipefail
SRC=/mnt/g/gacha/aial-ycha-unity
DST="$(cd "$(dirname "$0")" && pwd)/unity"
mkdir -p "$DST"
rsync -a --delete "$SRC/Assets/" "$DST/Assets/"
rsync -a --delete "$SRC/Packages/" "$DST/Packages/"
rsync -a --delete "$SRC/ProjectSettings/" "$DST/ProjectSettings/"
echo "Synced $SRC -> $DST"
