#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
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
