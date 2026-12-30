#!/usr/bin/env bash
# Ajoute à data/page-views.csv une ligne pour la veille : vues de l'accueil et du chat, et origine.
#   date,accueil,chat,humains,robots
#   2026-12-29,42,7,40,9
# humains + robots = accueil + chat. Les jours sont en UTC (heure du conteneur).
# Source : le journal des vues écrit par Nginx (volume page-views), qui n'est jamais modifié.
#
# À lancer depuis la racine du dépôt, chaque nuit par cron (sur le VPS, utilisateur deploy) :
#   5 0 * * * cd /srv/portfolio && bash deploy/stats/page-views.sh > /dev/null
# Rattraper un jour manqué (cron arrêté…) : bash deploy/stats/page-views.sh 2026-12-29
# Un jour déjà présent dans le fichier n'est pas ajouté une seconde fois.
set -euo pipefail

readonly OUT=data/page-views.csv
readonly DAY="${1:-$(date -u -d yesterday +%F)}"

if [[ ! "$DAY" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
  echo "date invalide : $DAY (attendu AAAA-MM-JJ)" >&2
  exit 2
fi

# Le jour en cours n'est pas fini : sa ligne serait incomplète, et figée (pas de doublon).
if [[ ! "$DAY" < "$(date -u +%F)" ]]; then
  echo "refusé : $DAY n'est pas encore terminé (UTC)" >&2
  exit 2
fi

mkdir -p data
[[ -f "$OUT" ]] || echo "date,accueil,chat,humains,robots" > "$OUT"

if grep -q "^$DAY," "$OUT"; then
  echo "déjà présent : $DAY"
  exit 0
fi

# Lignes du jour seulement (« 2026-12-29T10:12:01+00:00 /chat/ humain »).
# Pas encore de journal ou aucune vue ce jour-là : une ligne de zéros.
docker compose exec -T proxy sh -c "grep '^$DAY' /var/log/nginx/views/views.log 2>/dev/null || true" \
  | awk -v day="$DAY" '
      { vues[$2]++; origine[$3]++ }
      END { printf "%s,%d,%d,%d,%d\n", day, vues["/"], vues["/chat/"], origine["humain"], origine["robot"] }' \
  >> "$OUT"

tail -n 1 "$OUT"
