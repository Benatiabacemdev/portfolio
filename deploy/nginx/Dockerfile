# Image du service `proxy` : construite depuis la racine du dépôt
#   (docker-compose.yml : context ".", dockerfile "deploy/nginx/Dockerfile").
# Ce qui entre dans le build est filtré par Dockerfile.dockerignore (à côté de ce fichier).

# --- Étape 1 : build du site statique (Node n'existe que pendant le build) ---
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    # Sans profile.json (gitignoré, copié à part sur le VPS), le build échoue
    # au lieu de publier le gabarit profile.example.json.
    REQUIRE_PROFILE=1
# NEXT_PUBLIC_API_BASE n'est volontairement PAS défini : le chat appelle /api
# sur la même origine que le site (Nginx transmet au backend).

# Dépendances d'abord : couche en cache tant que package*.json ne change pas.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY frontend/ ./
# Puis la CSP : empreinte sha256 de chaque script en ligne écrit par Next dans out/ (csp.inc).
RUN npm run build && npm run csp

# --- Étape 2 : Nginx sans root (écoute sur 8080), avec seulement out/ ---
FROM nginxinc/nginx-unprivileged:1.30-alpine
# Au démarrage, l'image transforme les *.template du dossier NGINX_ENVSUBST_TEMPLATE_DIR en conf.d/*.conf.
#   - templates/     (par défaut) : HTTP seul sur 8080, pour le développement, la CI et les tests ;
#   - templates-tls/ (docker-compose.prod.yml) : HTTP 8080 -> HTTPS 8443, avec Let's Encrypt.
# Seules les variables du filtre sont remplacées : les variables Nginx ($host…) restent intactes.
ENV NGINX_ENVSUBST_FILTER="^(RATE_LIMIT_PER_MIN|DOMAIN|HSTS_MAX_AGE)$" \
    RATE_LIMIT_PER_MIN=10
COPY deploy/nginx/templates/ /etc/nginx/templates/
COPY deploy/nginx/templates/00-http.conf.template /etc/nginx/templates-tls/
COPY deploy/nginx/templates-tls/ /etc/nginx/templates-tls/
COPY deploy/nginx/site.inc deploy/nginx/proxy_headers.inc /etc/nginx/
COPY --chmod=755 deploy/nginx/reload-tls.sh /docker-entrypoint.d/40-reload-tls.sh
COPY --from=build /app/csp.inc /etc/nginx/csp.inc
COPY --from=build /app/out /usr/share/nginx/html
# Dossier du journal des vues (volume page-views) : un volume neuf reprend ce propriétaire.
USER root
RUN install -d -o nginx -g nginx /var/log/nginx/views
USER 101
EXPOSE 8080 8443
