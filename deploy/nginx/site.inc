# Contenu commun du site, inclus dans le bloc server du mode HTTP (templates/default.conf.template)
# et dans le bloc HTTPS de la production (templates-tls/default.conf.template).
# Fichier statique (pas un modèle) : aucune variable ${…} à remplacer ici.

root /usr/share/nginx/html;

access_log /var/log/nginx/access.log noip;
# Vues de l'accueil et du chat (format views, 00-http.conf.template), dans le volume page-views :
# le fichier survit aux redéploiements, contrairement aux journaux Docker.
access_log /var/log/nginx/views/views.log views if=$view_page;
# Niveau error : les refus du rate limit (niveau warn, voir limit_req_log_level) ne sont plus écrits,
# car Nginx y ajoute toujours « client: <IP> ». Les 429 restent visibles dans le journal d'accès.
# Limite : une vraie erreur (backend injoignable…) porte encore l'IP ; la rotation de Docker
# (logging dans docker-compose.yml) borne sa durée de vie.
error_log /var/log/nginx/error.log error;

# Ne pas annoncer la version de Nginx.
server_tokens off;

# /chat -> /chat/ : redirection relative. Sinon Nginx écrit l'URL complète avec
# SON port (8080/8443), faux derrière Docker (8088, 80, 443).
absolute_redirect off;

# Taille maximale d'une requête (le corps de POST /api/chat : question + historique).
# Le front envoie l'historique complet : 256 Ko laissent une longue conversation passer.
# Au-delà : 413, affiché par le chat comme une question refusée.
client_max_body_size 256k;

gzip on;
gzip_types text/css application/javascript application/json image/svg+xml text/plain;
gzip_min_length 1024;

# --- En-têtes de sécurité, sur toutes les réponses ---
# merge : un location qui ajoute ses propres en-têtes (Cache-Control) garde aussi ceux-ci.
# Sans cette directive (Nginx ≥ 1.29.3), Nginx les supprimerait sans prévenir.
add_header_inherit merge;
# Le navigateur ne devine pas le type d'un fichier (un .txt ne devient pas un script).
add_header X-Content-Type-Options "nosniff" always;
# Le site ne peut pas être affiché dans une iframe d'un autre site (clickjacking).
# Doublé par frame-ancestors 'none' dans la CSP, gardé pour les vieux navigateurs.
add_header X-Frame-Options "DENY" always;
# Vers un autre site, seul le domaine est transmis (pas le chemin de la page).
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
# Fonctions du navigateur dont le site n'a pas besoin.
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
# Content-Security-Policy : scripts du site seulement, ceux en ligne autorisés par empreinte.
# Fichier généré au build de l'image (frontend/scripts/build-csp.ts), propre à chaque build.
include /etc/nginx/csp.inc;
# HSTS (Strict-Transport-Security) : dans le bloc HTTPS seulement (templates-tls/), jamais en HTTP.

# trailingSlash: true -> chaque page est un dossier avec index.html.
location / {
    try_files $uri $uri/ =404;
    # HTML : toujours revalidé, pour qu'un nouveau déploiement soit vu tout de suite.
    add_header Cache-Control "no-cache" always;
}

# Fichiers de Next dont le nom contient un hash : ils ne changent jamais.
location /_next/static/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}

# Page 404 générée par Next (app/global-not-found.tsx).
error_page 404 /404.html;

# --- API ---
# L'adresse du backend est résolue à chaque requête (DNS interne de Docker, 127.0.0.11),
# grâce à la variable dans proxy_pass. Avec un nom fixe, Nginx le résoudrait une seule fois
# au démarrage : il refuserait de démarrer sans backend (tout le site tomberait à cause du chat)
# et garderait l'ancienne IP après un redémarrage du backend.
# Backend arrêté -> 502 sur /api/*, le site reste servi et le chat affiche « indisponible ».
resolver 127.0.0.11 valid=10s ipv6=off;
set $backend http://backend:8000;

# LISTE BLANCHE : seules les routes nommées ci-dessous atteignent le backend, tout le reste de /api/ -> 404.
# Une route ajoutée au backend (ex. /api/contact) doit avoir son propre location ici.
# Raison : un location /api/ ouvert laissait passer /api/chat%0A sans rate limit. Nginx décode %0A,
# le chemin ne correspond plus à « = /api/chat », mais Starlette l'acceptait quand même comme /api/chat.
location /api/ {
    return 404;
}

# Sans URI après $backend, l'URL d'origine est transmise telle quelle (/api/... des deux côtés).
location = /api/health {
    proxy_pass $backend;
    include /etc/nginx/proxy_headers.inc;
}

# Chat en streaming (SSE) : chaque morceau doit partir dès qu'il arrive.
location = /api/chat {
    # ${RATE_LIMIT_PER_MIN} questions par minute et par IP en régime continu ;
    # burst=5 nodelay : jusqu'à 5 questions de plus d'un coup (relances rapides), servies sans attente.
    limit_req zone=chat burst=5 nodelay;

    proxy_pass $backend;
    include /etc/nginx/proxy_headers.inc;

    # Sans ça, Nginx accumule la réponse et l'envoie d'un bloc à la fin.
    proxy_buffering off;
    proxy_cache off;
    gzip off;
    # Plus long que LLM_TIMEOUT_S (30 s) : c'est le backend qui coupe, avec un event: error propre.
    proxy_read_timeout 60s;
}

# Sonde du healthcheck Docker (même adresse dans les deux modes).
location = /healthz {
    access_log off;
    default_type text/plain;
    return 200 "ok\n";
}
