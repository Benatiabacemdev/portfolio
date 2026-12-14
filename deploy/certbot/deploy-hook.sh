#!/bin/sh
# Crochet de certbot (--deploy-hook) : lancé après chaque certificat obtenu ou renouvelé.
# Les fichiers de /etc/letsencrypt ne sont lisibles que par root ; Nginx tourne sans root
# (utilisateur 101). On copie donc le certificat dans le volume partagé /certs, lisible par Nginx.
# Nginx le prend en compte à son prochain rechargement (toutes les 6 h, deploy/nginx/reload-tls.sh).
set -eu
cp "$RENEWED_LINEAGE/fullchain.pem" "$RENEWED_LINEAGE/privkey.pem" /certs/
chown 101:101 /certs/fullchain.pem /certs/privkey.pem
chmod 644 /certs/fullchain.pem
chmod 600 /certs/privkey.pem
echo "deploy-hook : certificat copié dans /certs"
