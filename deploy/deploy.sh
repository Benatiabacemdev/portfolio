#!/usr/bin/env bash
# Met en ligne une version du site sur le VPS. Lancé par GitHub Actions (workflow Deploy) en SSH.
#
# Installation (une fois, puis à chaque modification de ce fichier) : copie appartenant à root,
# hors du dépôt, pour que ni un « git checkout » ni l'utilisateur deploy ne puissent la modifier :
#   sudo install -o root -g root -m 755 /srv/portfolio/deploy/deploy.sh /usr/local/bin/portfolio-deploy
#
# La clé SSH de GitHub est liée à ce script par une commande forcée (~deploy/.ssh/authorized_keys) :
#   restrict,command="/usr/local/bin/portfolio-deploy" ssh-ed25519 AAAA… github-deploy
# Quelle que soit la commande demandée, seul ce script s'exécute ; elle arrive dans SSH_ORIGINAL_COMMAND
# et doit être le SHA complet d'un commit de main.
#
# Retour à une version précédente, à la main sur le VPS :
#   sudo -u deploy SSH_ORIGINAL_COMMAND=<sha complet> /usr/local/bin/portfolio-deploy
set -euo pipefail

readonly DIR=/srv/portfolio
readonly IMAGE_SOURCE=https://github.com/Benatiabacemdev/portfolio

# Tout le travail est dans une fonction : bash la lit en entier avant de l'exécuter.
main() {
  local sha="${SSH_ORIGINAL_COMMAND:-}"
  if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
    echo "refusé : attendu le SHA complet (40 caractères hexadécimaux) d'un commit de main" >&2
    exit 2
  fi

  # Un seul déploiement à la fois.
  exec 9>/tmp/portfolio-deploy.lock
  flock -n 9 || { echo "refusé : un déploiement est déjà en cours" >&2; exit 1; }

  cd "$DIR"
  # Dépôt public : pas d'identifiant. Seuls les commits de main peuvent être déployés.
  git fetch --quiet origin main
  if ! git merge-base --is-ancestor "$sha" origin/main; then
    echo "refusé : $sha n'est pas un commit de main" >&2
    exit 1
  fi

  local previous
  previous="$(git rev-parse HEAD)"
  # Fichiers Compose, Nginx et certbot de cette version. .env et content/ (gitignorés) ne bougent pas.
  git -c advice.detachedHead=false checkout --quiet --detach "$sha"

  # Images d'abord : si elles manquent, le site reste tel quel et le dépôt revient à la version en service.
  if ! IMAGE_TAG="$sha" docker compose pull --quiet proxy backend; then
    git -c advice.detachedHead=false checkout --quiet --detach "$previous"
    echo "échec : images introuvables sur GHCR pour $sha, rien n'a changé" >&2
    exit 1
  fi

  # La version en service est notée dans le .env : « docker compose » à la main reste cohérent.
  if grep -q '^IMAGE_TAG=' .env; then
    sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$sha/" .env
  else
    printf 'IMAGE_TAG=%s\n' "$sha" >> .env
  fi

  # --wait : attend que les conteneurs soient « healthy » ; échoue (et le workflow passe au rouge) sinon.
  docker compose up -d --remove-orphans --wait --wait-timeout 180

  # Anciennes images du projet, plus utilisées : on libère le disque.
  docker image prune -af --filter "label=org.opencontainers.image.source=$IMAGE_SOURCE" > /dev/null

  echo "en ligne : $sha"
}

main "$@"
