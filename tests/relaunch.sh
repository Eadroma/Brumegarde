#!/usr/bin/env bash
# Vérifie les deux modes sans contacter le gestionnaire de services de la machine.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export BRUME_TEST="$tmp"
cat > "$tmp/systemctl" <<'STUB'
#!/usr/bin/env bash
if [[ $2 == is-active ]]; then test -f "$BRUME_TEST/active"; else echo "$*" >>"$BRUME_TEST/calls"; fi
STUB
cat > "$tmp/systemd-run" <<'STUB'
#!/usr/bin/env bash
touch "$BRUME_TEST/active"
echo "$*" >>"$BRUME_TEST/calls"
STUB
cat > "$tmp/curl" <<'STUB'
#!/usr/bin/env bash
test -f "$BRUME_TEST/active" || exit 7
echo Brumegarde
STUB
printf '#!/usr/bin/env bash\nexit 0\n' >"$tmp/xdg-open"
chmod +x "$tmp"/*
export PATH="$tmp:$PATH"
./scripts/Relancer.sh >/dev/null
./scripts/Relancer.sh >/dev/null
grep -q -- '--unit=brumegarde.service' "$tmp/calls"
grep -q -- 'restart brumegarde.service' "$tmp/calls"
