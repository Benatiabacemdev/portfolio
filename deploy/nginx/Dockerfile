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
RUN npm run build

# --- Étape 2 : Nginx sans root (écoute sur 8080), avec seulement out/ ---
FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx/proxy_headers.inc /etc/nginx/proxy_headers.inc
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 8080
