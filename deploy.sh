#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
UNITY_OUT=/mnt/g/gacha/Builds/YchaWebGL

if [ "${SKIP_UNITY:-0}" != "1" ]; then
  if [ -d "$UNITY_OUT/Build" ]; then
    rm -rf public/unity && mkdir -p public/unity/Build
    cp "$UNITY_OUT"/Build/* public/unity/Build/
    python3 - <<PY
import glob, json, os, time
def one(pat):
    m = sorted(glob.glob(pat))
    return os.path.basename(m[0]) if m else None
d = "public/unity/Build"
json.dump({
    "loader": one(f"{d}/*.loader.js"),
    "framework": one(f"{d}/*.framework.js*"),
    "data": one(f"{d}/*.data*"),
    "code": one(f"{d}/*.wasm*"),
    "version": time.strftime("%Y%m%d%H%M%S"),
}, open("public/unity/build.json", "w"))
PY
    cat public/unity/build.json; echo
  else
    echo "Unity build not found at $UNITY_OUT (continuing with existing public/unity if any)"
  fi
fi

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  npm run build
fi

TS="$(date +%Y%m%d_%H%M%S)"
REMOTE="root@gem.silverruler.cloud"
PASS="${GEM_PASS:-$(cat ~/.config/aial/gem_pass 2>/dev/null || true)}"
REL="/var/www/ycha/releases/${TS}"
SSH_OPTS="-o StrictHostKeyChecking=no"
RSYNC_RSH="ssh $SSH_OPTS"
if [ -n "$PASS" ]; then
  run_ssh() { sshpass -p "$PASS" ssh $SSH_OPTS "$REMOTE" "$@"; }
  run_rsync() { sshpass -p "$PASS" rsync -az --delete -e "$RSYNC_RSH" "$1" "$2"; }
else
  run_ssh() { ssh $SSH_OPTS "$REMOTE" "$@"; }
  run_rsync() { rsync -az --delete -e "$RSYNC_RSH" "$1" "$2"; }
fi

run_ssh "mkdir -p '${REL}'"
run_rsync dist/ "${REMOTE}:${REL}/"
run_ssh "
  ln -sfn '${REL}' /var/www/ycha/current
  cd /var/www/ycha/releases && ls -1dt */ | tail -n +4 | xargs -r rm -rf
  echo 'Deployed /var/www/ycha/current -> ${REL}'
"
