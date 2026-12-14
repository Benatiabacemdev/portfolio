#!/bin/sh
# Lancé par l'image Nginx au démarrage (/docker-entrypoint.d/). En mode HTTPS seulement :
# recharge la configuration toutes les 6 heures, pour prendre un certificat renouvelé par certbot
# (rechargement sans coupure : les connexions en cours se terminent normalement).
[ "${NGINX_ENVSUBST_TEMPLATE_DIR:-}" = "/etc/nginx/templates-tls" ] || exit 0
(
  while sleep 21600; do
    nginx -s reload
  done
) &
echo "reload-tls : rechargement de Nginx toutes les 6 h"
