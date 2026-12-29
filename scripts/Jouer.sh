#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null; then echo 'Node.js est requis pour héberger une table. Pour le solo, ouvre pages/index.html.'; exit 1; fi
( sleep 1; xdg-open "http://localhost:${PORT:-8787}/" >/dev/null 2>&1 || true ) &
exec node server/local.mts
