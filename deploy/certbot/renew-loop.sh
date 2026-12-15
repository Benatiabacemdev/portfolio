#!/bin/sh
# Service certbot de docker-compose.prod.yml : tente le renouvellement toutes les 12 heures.
# certbot ne renouvelle vraiment qu'à moins de 30 jours de l'expiration (certificats de 90 jours).
# Mode webroot : le fichier de vérification est déposé dans /var/www/certbot, servi par Nginx sur le port 80.
trap exit TERM
while :; do
  certbot renew --webroot -w /var/www/certbot --deploy-hook "sh /hooks/deploy-hook.sh" --quiet
  sleep 12h &
  wait $!
done
