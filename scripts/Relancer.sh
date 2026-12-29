#!/usr/bin/env bash
# À exécuter dans le terminal de la session graphique qui héberge le jeu.
set -euo pipefail
cd "$(dirname "$0")/.."
unit=brumegarde.service
url=http://localhost:8787
node_bin=$(command -v node)
"$node_bin" -e 'import("./server/local.mts")'
test -s pages/dist/app.js && test -s pages/dist/app.css || { echo "Compile le client avec npm run build."; exit 1; }
if systemctl --user is-active --quiet "$unit"; then
  systemctl --user restart "$unit"
else
  if curl --silent --max-time 2 --output /dev/null "$url"; then
    echo "Le port 8787 est déjà utilisé. Arrête d’abord l’ancien serveur de jeu."
    exit 1
  fi
  systemd-run --user --unit="$unit" --collect --working-directory="$PWD" \
    --setenv=PORT=8787 "$node_bin" "$PWD/server/local.mts"
fi
for attempt in {1..50}; do
  if systemctl --user is-active --quiet "$unit" && curl -fsS --max-time 2 "$url" 2>/dev/null | grep -q 'Brumegarde'; then
    echo "Jeu disponible sur $url"
    "$node_bin" -e 'for(const url of require("./server/local.mts").addresses(8787)) console.log("Réseau local  "+url)'
    xdg-open "$url" >/dev/null 2>&1 || true
    exit 0
  fi
  sleep .2
done
echo "Démarrage non confirmé. Consulte journalctl --user -u $unit -n 30"
exit 1
