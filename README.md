# Portfolio et assistant IA recruteur

Site portfolio professionnel accompagné d'un chatbot qui répond aux questions des recruteurs
**uniquement à partir du CV**. Il n'invente rien, refuse les sujets hors CV et ne donne jamais de coordonnées.

- **Portfolio** : une page d'accueil en long défilement (chiffres clés, parcours, expertise,
  technologies, certifications, contact) et une page `/chat`.
- **Chat** : les réponses arrivent en streaming (SSE). Le serveur ne garde aucun état : le navigateur
  renvoie l'historique à chaque question.
- **Bilingue par conception** : le français est à la racine (`/`), l'anglais est prévu sous `/en/`.

Le projet utilise autant que possible les technologies du CV qu'il présente (React, TypeScript, Python).

## Architecture

```
Navigateur
   │
   ▼
proxy (Nginx)
   ├── /        → site statique (export Next.js, construit dans l'image)
   └── /api/*   → backend (FastAPI)
                     ├── lit content/cv.<lang>.md (monté en lecture seule)
                     └── POST /api/chat → fournisseur LLM (OpenAI ou mock)
```

| Dossier | Contenu |
|---|---|
| `frontend/` | Next.js (React + TypeScript, App Router) en **export statique** : aucun Node en production |
| `backend/` | FastAPI 100 % async, géré par `uv` : `GET /api/health`, `POST /api/chat` (SSE) |
| `deploy/nginx/` | Image du proxy : build du front (Node) puis Nginx sans root avec seulement `out/` |
| `content/` | `cv.<lang>.md` : la source des faits pour le chat (**jamais commité**) |
| `docker-compose.yml` | Services `proxy` et `backend` |

## Fichiers privés à fournir

Ces fichiers sont gitignorés : ils contiennent des données personnelles ou le contenu réel.
Copiez-les à la main sur chaque machine qui lance ou construit le projet (poste de dev, VPS).

| Fichier | Rôle | Sans lui |
|---|---|---|
| `.env` (racine) | Configuration, clé OpenAI. Modèle : `.env.example` | Backend en mode `mock` (gratuit) |
| `content/cv.fr.md` | CV détaillé, lu par le chat | Le backend refuse de démarrer |
| `frontend/src/content/fr/profile.json` | Contenu affiché par le site. Modèle : `profile.example.json` | En dev : le gabarit s'affiche. **Dans Docker : le build échoue** |
| `frontend/public/photo*` | Photo du hero | Les initiales s'affichent à la place |

```bash
cp .env.example .env                                   # puis renseigner OPENAI_API_KEY si besoin
cp frontend/src/content/fr/profile.example.json frontend/src/content/fr/profile.json
```

> Aucun téléphone, adresse postale ni e-mail ne doit figurer dans `content/`, sur le site ou dans les logs.

## Prérequis

- Docker (Docker Desktop sous Windows : à lancer avant `docker compose`)
- Pour le développement sans Docker : Node 22, Python 3.12, [uv](https://docs.astral.sh/uv/)

## Lancer avec Docker

```bash
docker compose up --build -d      # construit et lance proxy + backend
docker compose ps                 # état et healthchecks
docker compose logs -f proxy      # journaux (ou backend)
docker compose down               # arrêt
```

| URL | Service |
|---|---|
| http://localhost:8088 | Site (proxy Nginx). Port modifiable : `PROXY_PORT` dans `.env` |
| http://localhost:8000/api/health | Backend direct, exposé sur `127.0.0.1` seulement. Port : `BACKEND_PORT` |

Lancer un seul service : `docker compose up --build -d proxy` (ou `backend`).
Si un `uvicorn` local occupe déjà le port 8000 : `BACKEND_PORT=8001 docker compose up -d backend`.

Le proxy ne dépend pas du backend : si le backend est arrêté, le site reste servi et le chat
affiche « indisponible ». Il refonctionne dès que le backend redémarre, sans relancer le proxy.

> Le backend lit `LLM_PROVIDER` dans `.env` : avec `openai`, chaque question du chat est un vrai appel payant.

## Mise en ligne sur le VPS (HTTPS)

En production, `docker-compose.prod.yml` s'ajoute à `docker-compose.yml` :

- le proxy publie **seulement les ports 80 et 443** (Docker ouvre ses ports sans passer par le pare-feu `ufw`) ;
- le port 80 sert la vérification de Let's Encrypt et redirige tout le reste vers HTTPS ;
- le port 443 sert le site (TLS 1.2 et 1.3, HTTP/2, HSTS) ; un nom inconnu est refusé ;
- le service `certbot` tente le renouvellement toutes les 12 h ; Nginx recharge le certificat toutes les 6 h ;
- le backend n'est plus publié du tout (Nginx le joint par le réseau interne).

Prérequis : Docker sur le VPS, ports 22, 80 et 443 ouverts, et un enregistrement DNS **A** du domaine
vers l'IPv4 du VPS (**pas d'AAAA**).

**1. Code et fichiers privés.** Sur le VPS : `git clone` du dépôt. Depuis le poste local, copier
les fichiers privés (`scp`) : `content/cv.fr.md`, `frontend/src/content/fr/profile.json` (et `en/`),
`frontend/public/photo2.jpg`, puis créer le `.env` à partir de `.env.example` :

```bash
COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml   # « docker compose » sans -f utilise les deux
DOMAIN=portfolio.exemple.fr
LETSENCRYPT_EMAIL=contact@exemple.fr
HSTS_MAX_AGE=300
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
CHAT_LOG_ENABLED=true
```

**2. Construire les images** : `sudo docker compose build`.

**3. Premier certificat**, avant le premier démarrage (Nginx refuse de démarrer sans certificat).
Le port 80 doit être libre : certbot y répond lui-même (`--standalone`).

```bash
# Essai à blanc sur l'environnement de test de Let's Encrypt (rien n'est enregistré)
sudo docker compose run --rm -p 80:80 --entrypoint certbot certbot certonly --standalone \
  --dry-run -d portfolio.exemple.fr -m contact@exemple.fr --agree-tos --no-eff-email

# Puis le vrai certificat ; le crochet le copie dans le volume lu par Nginx
sudo docker compose run --rm -p 80:80 --entrypoint certbot certbot certonly --standalone \
  -d portfolio.exemple.fr -m contact@exemple.fr --agree-tos --no-eff-email \
  --deploy-hook "sh /hooks/deploy-hook.sh"
```

**4. Démarrer** : `sudo docker compose up -d`, puis `sudo docker compose ps` (trois services, `healthy`).

**5. Vérifier** : `https://<domaine>` (cadenas), `http://<domaine>` redirige vers HTTPS, le chat répond,
`curl -sI https://<domaine>` montre `strict-transport-security`. Renouvellement à blanc :
`sudo docker compose exec certbot certbot renew --webroot -w /var/www/certbot --dry-run`.

**6. HSTS définitif**, une fois tout vérifié : `HSTS_MAX_AGE=31536000` dans `.env`, puis
`sudo docker compose up -d proxy`.

Mettre à jour le site sans déploiement continu : `git pull`, puis `sudo docker compose up --build -d`.

### Déploiement continu (CD)

Chaque fusion dans `main` met le site à jour, sans intervention (`.github/workflows/deploy.yml`) :

1. la CI tourne sur `main` ; le workflow **Deploy** ne démarre que si elle réussit, et seulement pour
   un push sur ce dépôt (jamais pour une pull request, ni pour un fork) ;
2. il recrée `profile.json` (fr, en) et la photo depuis les secrets du dépôt (`PROFILE_FR_JSON`,
   `PROFILE_EN_JSON`, `PHOTO_JPG_B64` : la photo en base64), construit les deux images et les publie,
   **publiques**, sur GHCR (`ghcr.io/benatiabacemdev/portfolio-proxy` et `-backend`), étiquetées par le
   SHA du commit et `latest` ; seules les 5 dernières versions sont gardées ;
3. il se connecte au VPS en SSH avec l'utilisateur `deploy` et lance `deploy/deploy.sh`
   (installé en `/usr/local/bin/portfolio-deploy`) : récupération des fichiers du commit dans
   `/srv/portfolio`, téléchargement des images, redémarrage, attente des healthchecks, nettoyage ;
4. il vérifie que `https://<domaine>/api/health` répond.

Les images ne contiennent ni `cv.fr.md`, ni `.env`, ni l'adresse e-mail en clair : seulement ce que le
site affiche, et le code. **Après une modification de `profile.json` ou de la photo, mettre à jour le
secret correspondant**, sinon le site publié garde l'ancienne version.

Sécurité du déploiement :

- les secrets `VPS_HOST`, `VPS_SSH_KEY` et `VPS_KNOWN_HOSTS` sont dans l'environnement GitHub
  `production`, réservé à `main` ;
- la clé de GitHub est liée à une **commande forcée** dans `~deploy/.ssh/authorized_keys`
  (`restrict,command="/usr/local/bin/portfolio-deploy"`) : elle ne peut que lancer le script, qui
  n'accepte que le SHA complet d'un commit de `main` ;
- `VPS_KNOWN_HOSTS` contient l'empreinte du serveur : GitHub refuse de se connecter à une autre machine ;
- le script est une copie appartenant à root, hors du dépôt : à recopier après chaque modification de
  `deploy/deploy.sh` (`sudo install -o root -g root -m 755 /srv/portfolio/deploy/deploy.sh /usr/local/bin/portfolio-deploy`).

Sur le VPS, le `.env` contient `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml:docker-compose.ghcr.yml`,
`COMPOSE_PROJECT_NAME=portfolio` (les volumes du certificat et des journaux en dépendent) et
`IMAGE_TAG`, le SHA en service, écrit par le script.

Revenir à une version précédente (sur le VPS) :
`sudo -u deploy SSH_ORIGINAL_COMMAND=<sha complet> /usr/local/bin/portfolio-deploy`.

## Développement local (sans Docker)

**Backend** (dans `backend/`) :

```bash
uv sync
uv run uvicorn app.main:app --reload            # http://localhost:8000, fournisseur lu dans .env
LLM_PROVIDER=mock uv run uvicorn app.main:app --reload    # forcer le mode mock (Git Bash)
```

En PowerShell : `$env:LLM_PROVIDER='mock'; uv run uvicorn app.main:app --reload`.

**Front** (dans `frontend/`) : le front de dev (port 3000) appelle le backend (port 8000), il faut donc :

- `frontend/.env.local` : `NEXT_PUBLIC_API_BASE=http://localhost:8000`
- `.env` à la racine : `CORS_ORIGINS=["http://localhost:3000"]`

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # export statique dans frontend/out/
```

Sous Windows, si PowerShell bloque `npm` (stratégie d'exécution) : utilisez `npm.cmd run dev`.

## Protections du chat

Une requête vers `POST /api/chat` traverse plusieurs couches. Chacune arrête ce que la précédente
laisse passer.

| Couche | Où | Ce qui est bloqué | Réponse |
|---|---|---|---|
| Limite de requêtes par IP | Nginx : `limit_req` sur `location = /api/chat` | Plus de `RATE_LIMIT_PER_MIN` questions par minute (10), plus une rafale de 5 | 429 |
| Taille de la requête | Nginx : `client_max_body_size 256k` | Un corps de plus de 256 Ko, refusé avant d'arriver au backend | 413 |
| Bornes de la requête | Backend : modèles Pydantic (`app/chat.py`) | Plus de 100 messages, un message de plus de 20 000 caractères | 422 |
| Contrôles métier | Backend : `prepare_chat` | Langue inconnue, question vide ou de plus de `MAX_MESSAGE_CHARS` caractères | 400 |
| Historique filtré | Backend : `sanitize_history` | Rôle `system` envoyé par le client, messages au-delà des `MAX_HISTORY_TURNS` derniers échanges, messages trop longs (coupés) | (silencieux) |
| Appels simultanés | Backend : sémaphore (`app/guards.py`) | Plus de `LLM_MAX_CONCURRENCY` appels au LLM en même temps : les suivants attendent | – |
| Délai global | Backend : `LLM_TIMEOUT_S` | Une réponse qui dépasse 30 s | `event: error` |

- **Rate limit** : Nginx garde un compteur par IP (`$binary_remote_addr`) et libère une place toutes
  les 6 s. Les 5 places de rafale sont servies sans attente (`nodelay`). Quand le compteur est plein,
  Nginx répond 429 lui-même, sans contacter le backend. Les requêtes invalides comptent aussi.
  Seul `/api/chat` est limité : les pages et `/api/health` ne le sont pas.
- **Valeur de la limite** : `.env` → `environment` du service `proxy` (Compose) → modèle
  `deploy/nginx/templates/default.conf.template`, transformé au démarrage du conteneur. Seules les
  variables `RATE_LIMIT_*` y sont remplacées (`NGINX_ENVSUBST_FILTER`).
- **Front** : `chatStream.ts` transforme 429 en « trop de questions » et les autres erreurs 4xx en
  « question refusée ». La longueur maximale du champ de saisie n'aide que le visiteur : ce n'est pas
  une protection, puisqu'on peut appeler l'API sans passer par la page.
- **Limites** : des visiteurs derrière la même IP (bureau, VPN) partagent le quota. Une attaque
  répartie sur beaucoup d'IP échappe à la limite par IP : le sémaphore borne alors la charge, et un
  **plafond de dépense mensuel côté OpenAI** borne le coût.
- **Tests** : les couches du backend sont couvertes par pytest (`test_chat.py`, `test_guards.py`).
  Les règles Nginx sont vérifiées à la main pour l'instant (`curl` : 429, 413, en-têtes).

## Données des visiteurs

- **IP** : utilisée seulement par Nginx pour le rate limit, dans des compteurs en mémoire qui
  s'effacent seuls. Elle n'est ni transmise au backend (pas de `X-Real-IP` ni de `X-Forwarded-For`)
  ni écrite dans le journal d'accès (format `noip`). Le journal d'erreurs est au niveau `error` : les
  refus du rate limit, qui portent l'IP, n'y sont plus écrits. Seule une vraie erreur de Nginx
  (backend injoignable…) contient encore l'IP.
- **Journaux Docker** : 3 fichiers de 10 Mo au plus par service (`x-logging` dans `docker-compose.yml`).
- **Questions et réponses** (`CHAT_LOG_ENABLED=true`) : un fichier JSONL par jour dans le volume
  `chat-logs` (en local : `data/chat-logs/`, gitignoré). Une ligne par échange : date, langue, statut
  (`done`, `error`, `interrupted`), question, réponse. Ni IP ni identifiant. Les fichiers plus vieux
  que `CHAT_LOG_RETENTION_DAYS` (30) sont supprimés au démarrage du backend puis chaque jour.
  Budget disque `CHAT_LOG_MAX_MB` (200 Mo) : au-delà, les fichiers les plus anciens sont supprimés
  avant leur échéance ; si le fichier du jour remplit à lui seul le budget (abus), plus rien n'est
  écrit jusqu'au lendemain. Les caractères de contrôle sont échappés (`\uXXXX`) dans les fichiers.
  La page du chat l'annonce sous le champ de saisie (`ui.chat.privacy`) : **si la durée change,
  modifier aussi ce texte**.

Lire les échanges enregistrés :

```bash
docker compose exec backend sh -c 'cat /data/chat-logs/*.jsonl'
docker compose cp backend:/data/chat-logs ./chat-logs-copie   # copie locale (à ne pas commiter)
```

### Vues des pages

Nginx écrit une ligne par vue de l'accueil (`/`) et du chat (`/chat/`) dans le volume `page-views` :
date, page, `humain` ou `robot` (d'après le User-Agent). Ni IP, ni User-Agent, ni référent : rien de
personnel, le fichier est gardé sans limite. Sont comptés les `GET` en 200 ou 304, paramètres compris
(`/?utm_source=…` compte pour l'accueil). Le volume survit aux redéploiements.

`deploy/stats/page-views.sh` (depuis la racine du dépôt) compte les vues de la veille (UTC) et ajoute
une ligne à `data/page-views.csv` (gitignoré). Un jour déjà présent n'est pas ajouté deux fois ; un jour
manqué se rattrape avec sa date en argument (`bash deploy/stats/page-views.sh 2026-12-29`).

```
date,accueil,chat,humains,robots
2026-12-29,42,7,40,9
```

Sur le VPS, recalcul chaque nuit (`crontab -e` de l'utilisateur `deploy`) :

```
5 0 * * * cd /srv/portfolio && bash deploy/stats/page-views.sh > /dev/null
```

## Tests

```bash
cd frontend && npm test             # Jest + Testing Library
cd frontend && npm run lint && npx tsc --noEmit

cd backend && uv run pytest         # rapides, sans réseau (fournisseur mock ou simulé)
cd backend && uv run pytest -m llm  # vrai fournisseur : payant (≈ 20 s avec gpt-4o-mini)
```

Les tests `llm` vérifient le comportement du vrai bot : fidélité au CV, refus de donner des coordonnées,
refus des questions hors sujet, résistance aux tentatives d'injection. Relancez-les après chaque
changement des consignes (`backend/app/prompt.py`), du modèle ou du CV.

### Intégration continue

`.github/workflows/ci.yml` (GitHub Actions) tourne à chaque push sur `develop` ou `main` et à chaque
pull request : lint, types, Jest, build du site et génération de la CSP ; pytest (sans les tests `llm`) ;
build des deux images Docker, sans publication. Les fichiers privés n'étant pas dans le dépôt, le site
est construit avec `profile.example.json` et sans photo, et les tests qui lisent `cv.fr.md` sont ignorés.

### Test de charge (k6)

Le script `tests/load/chat.js` envoie des questions en boucle à `POST /api/chat`, **toujours avec le
faux fournisseur** : `tests/load/compose.mock.yml` impose `LLM_PROVIDER=mock`, quel que soit le `.env`.
Par sécurité, le script pose d'abord une question et s'arrête si la réponse ne vient pas du faux fournisseur.

Il vise le backend directement (port local 8000), pas Nginx : k6 envoie tout depuis une seule IP, et
le rate limit refuserait presque tout en 429. k6 tourne dans Docker, rien à installer.

```bash
docker compose -f docker-compose.yml -f tests/load/compose.mock.yml up --build -d backend
docker run --rm -i --add-host=host.docker.internal:host-gateway -v "$PWD/tests/load:/s" \
  grafana/k6 run /s/chat.js                        # scénario nominal
#  … grafana/k6 run -e SCENARIO=saturation /s/chat.js
docker compose down                                 # puis relancer la pile normale
```

Sous PowerShell, remplacer le `\` de fin de ligne par `` ` ``. Sous Git Bash, préfixer `docker run` par
`MSYS_NO_PATHCONV=1` : sinon `/s/chat.js` est réécrit en chemin Windows.
Si le port 8000 est pris (uvicorn local), lancer le backend avec `BACKEND_PORT=8002` et ajouter
`-e BASE_URL=http://host.docker.internal:8002` après `run`.

| Scénario | Visiteurs simultanés | Attendu | Mesuré (2026-12-12, poste local) |
|---|---|---|---|
| `nominal` | jusqu'à 20 (= `LLM_MAX_CONCURRENCY`) | personne n'attend : ≈ `MOCK_DELAY_S` (3 s) | 316 questions, 100 % terminées, p95 = 3,02 s |
| `saturation` | jusqu'à 60 | les visiteurs en trop attendent leur tour, tous servis avant `LLM_TIMEOUT_S` (30 s) | 570 questions, 100 % terminées, p95 = 7,4 s, débit plafonné à ≈ 6 questions/s |

Le test échoue si une question n'est pas terminée par `event: done`, s'il y a un `event: error`, une
erreur HTTP, ou si le p95 dépasse 6 s (nominal) ou 30 s (saturation). Pendant les tests, le backend est
resté sous 5 % de CPU et environ 60 Mo de mémoire : la limite vient du sémaphore, pas de la machine.
Avec un vrai LLM, le débit dépend surtout des quotas du compte OpenAI.

## Configuration

Toutes les variables sont décrites dans `.env.example`. Les principales :

| Variable | Défaut | Rôle |
|---|---|---|
| `LLM_PROVIDER` | `mock` | `mock` (gratuit) ou `openai` |
| `OPENAI_API_KEY` | – | Clé OpenAI (si `LLM_PROVIDER=openai`) |
| `LLM_MODEL` | `gpt-4o-mini` | Modèle utilisé |
| `LLM_TIMEOUT_S` | `30` | Délai maximal d'une réponse complète |
| `LLM_MAX_CONCURRENCY` | `20` | Appels simultanés au fournisseur |
| `RATE_LIMIT_PER_MIN` | `10` | Questions par minute et par IP (Nginx, plus une rafale de 5). Au-delà : 429 |
| `CHAT_LOG_ENABLED` | `false` | Enregistre les questions et réponses (à activer en production) |
| `CHAT_LOG_RETENTION_DAYS` | `30` | Durée maximale de conservation des échanges, en jours |
| `CHAT_LOG_MAX_MB` | `200` | Budget disque des échanges enregistrés (les plus anciens partent d'abord) |
| `CORS_ORIGINS` | vide | Dev seulement. En production, le site et l'API partagent la même origine |
| `PROXY_PORT` / `BACKEND_PORT` | `8088` / `8000` | Ports locaux |
| `DOMAIN` | – | Production : nom de domaine du site (certificat, redirection HTTPS) |
| `LETSENCRYPT_EMAIL` | – | Production : adresse prévenue par Let's Encrypt en cas de problème de certificat |
| `HSTS_MAX_AGE` | `300` | Production : durée HSTS en secondes (1 an, `31536000`, une fois le site vérifié) |
