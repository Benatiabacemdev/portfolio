# En-têtes communs aux blocs location qui transmettent au backend (inclus par default.conf).
# Copié dans /etc/nginx/ (hors de conf.d/, dont nginx.conf charge tous les *.conf).

# HTTP/1.1 avec Connection vide : nécessaire au streaming et à la réutilisation des connexions.
proxy_http_version 1.1;
proxy_set_header Connection "";

proxy_set_header Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
# Pas de X-Real-IP ni de X-Forwarded-For : le backend n'a pas besoin de l'IP des visiteurs (RGPD,
# minimisation). Elle ne sert qu'au rate limit, fait ici par Nginx, en mémoire.
