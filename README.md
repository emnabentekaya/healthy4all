# Healthy4all

Application de repas thérapeutiques livrés chaque semaine (Tunisie). Une personne suivant un régime strict (diabète de type 1 ou 2, grossesse, post-partum, ménopause) choisit son profil et son budget hebdomadaire, puis compose sa semaine de repas (petit-déjeuner, déjeuner, dîner, collation) parmi des plats compatibles. L'application vérifie le respect du régime et du budget avant la commande.

Projet individuel du module **Développement Angular**.

## Architecture

| Partie | Technologies |
|---|---|
| Frontend | Angular 21, SCSS, servi par Nginx |
| API REST | FastAPI (Python 3.12), documentée avec Swagger UI |
| Base de données | PostgreSQL 16 |
| Déploiement | Docker, Docker Compose |

## Structure du dépôt

```
├── README.md
├── docker-compose.yml      base de données, API, application Angular, Adminer
├── .env.example            variables à copier dans .env (jamais commité)
├── frontend/               application Angular + Dockerfile
├── backend/                API FastAPI + Dockerfile
├── docs/                   plan d'exécution, cahier des charges, maquettes, conception
├── rapport/                rapport (rapport.pdf, source rapport.html, captures)
└── presentation/           support de soutenance (.pptx et copie PDF)
```

## Prérequis

- Docker Desktop (avec Docker Compose)

## Lancement

Une seule fois, copier les variables d'environnement (puis changer `JWT_SECRET` et les mots de passe) :

```powershell
Copy-Item .env.example .env
```

Puis, à chaque fois :

```bash
docker compose up --build
```

Au démarrage, l'API applique les migrations, charge les aliments et les plats, et crée quatre comptes de démo,
avec l'e-mail et le mot de passe de `.env` :

| Compte | Variables de `.env` | Ce qu'il montre |
|---|---|---|
| Administrateur | `ADMIN_EMAIL` / `ADMIN_MOT_DE_PASSE` | Plats, aliments, validation des diététiciennes (`/admin/nutritionnistes`) |
| Patient autonome | `CLIENT_EMAIL` / `CLIENT_MOT_DE_PASSE` | Compose et commande lui-même ses semaines, selon son budget |
| Patient qui demande un suivi | `PATIENT_EMAIL` / `PATIENT_MOT_DE_PASSE` | Apparaît dans les « Demandes de suivi » des diététiciennes |
| Diététicienne (déjà validée) | `NUTRITIONNISTE_EMAIL` / `NUTRITIONNISTE_MOT_DE_PASSE` | Prend en charge des patients et compose leurs semaines (`/nutritionniste`) ; crée ses propres plats et aliments (`/nutritionniste/plats`) |

Un patient crée son compte sur `/inscription` et peut s'en servir tout de suite ; une diététicienne aussi, mais
son compte attend qu'un administrateur l'ait validé.
Les données restent dans le volume `db-data` d'un lancement à l'autre ; un redémarrage n'ajoute rien en double.
Lancer l'API sans Docker : voir [backend/README.md](backend/README.md).

Commandes utiles :

```bash
docker compose ps              # état des services
docker compose logs -f api     # journaux de l'API
docker compose down            # arrêter (les données sont conservées)
```

Si `docker compose up` s'arrête sur « Copiez .env.example en .env », il manque une variable dans `.env`
(par exemple `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) : la recopier depuis `.env.example`.

### Mode développement (rechargement à chaud)

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Le code de `frontend/` et `backend/` est monté dans les conteneurs : à chaque enregistrement, `ng serve` recompile et recharge la page (http://localhost:4200) et l'API redémarre (`uvicorn --reload`). Pour revenir au mode production (Nginx), relancer `docker compose up --build`.

## URL d'accès

| Service | URL |
|---|---|
| Application | http://localhost:4200 |
| API | http://localhost:5000/api |
| Swagger UI | http://localhost:5000/swagger |
| Adminer (voir la base de données) | http://localhost:8080 : système PostgreSQL, serveur `db`, utilisateur, mot de passe et base de `.env` |
| PostgreSQL depuis le poste (pgAdmin, PhpStorm) | `localhost:5433` (5433 pour ne pas gêner un PostgreSQL déjà installé sur 5432) |

## Consulter la base de données

Utilisateur, mot de passe et nom de la base sont ceux de `.env` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` ; par défaut `healthy` / `changez-moi` / `healthy_for_all`).

### Avec Docker

Ouvrir un terminal `psql` dans le conteneur de la base (aucune installation nécessaire) :

```bash
docker compose exec db psql -U healthy -d healthy_for_all
```

Ou, avec un client installé sur le poste :

```bash
psql -h localhost -p 5433 -U healthy -d healthy_for_all
```

Interface web : Adminer sur http://localhost:8080 (système PostgreSQL, serveur `db`).

### Sans Docker (PostgreSQL installé sous Windows, port 5432)

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -p 5432 -U healthy -d healthy_for_all
```

Si les accents s'affichent mal dans la console Windows, lancer `chcp 65001` avant `psql`.

pgAdmin (installé avec PostgreSQL) ou l'onglet *Database* de PhpStorm fonctionnent aussi : hôte `localhost`, port 5432, mêmes identifiants.

### Commandes utiles dans `psql`

| Commande | Effet |
|---|---|
| `\dt` | lister les tables |
| `\d plat` | colonnes, clés et index d'une table |
| `SELECT id, nom, prix FROM plat ORDER BY nom LIMIT 10;` | quelques plats |
| `SELECT id, nom, categorie FROM aliment ORDER BY nom LIMIT 10;` | quelques aliments |
| `SELECT p.nom, i.aliment_id, i.grammes FROM plat_ingredient i JOIN plat p ON p.id = i.plat_id WHERE p.id = 1;` | recette d'un plat |
| `SELECT id, email, role FROM utilisateur;` | comptes (le mot de passe n'est stocké que haché) |
| `SELECT id, utilisateur_id, semaine_du, statut, total FROM commande ORDER BY id;` | commandes |
| `SELECT * FROM ligne_commande WHERE commande_id = 1;` | lignes d'une commande |
| `SELECT version_num FROM alembic_version;` | migration appliquée |
| `\x` | affichage vertical (pratique pour les colonnes JSON) |
| `\q` | quitter |

## Documentation de l'API

La documentation OpenAPI est servie par l'API : Swagger UI sur http://localhost:5000/swagger,
le fichier OpenAPI brut sur http://localhost:5000/openapi.json. Chaque route décrit ses paramètres,
son corps de requête et ses codes de réponse. Les routes marquées d'un cadenas demandent un jeton :
bouton **Authorize**, puis l'e-mail et le mot de passe d'un compte de démo.

![Swagger UI de l'API Healthy4all : routes d'authentification, commandes, plats, aliments et santé](docs/swagger-ui.png)

## Tests

Tests unitaires Angular (Vitest, 32 tests : services, composants, pipe, validateurs). Ils sont lancés dans un conteneur Node : pas besoin d'installer Node, et cela contourne le blocage de `ng test` par Smart App Control sous Windows. Depuis la racine du dépôt :

```powershell
docker run --rm -v "${PWD}/frontend:/app" -v hfa-test-node-modules:/app/node_modules -w /app node:22-alpine sh -c "npm ci && npx ng test --watch=false"
```

Le volume `hfa-test-node-modules` garde les dépendances Linux entre deux lancements. Tests de l'API (61 tests pytest) : voir [backend/README.md](backend/README.md).

## Livrables

- Rapport : [rapport/rapport.pdf](rapport/rapport.pdf) (source modifiable : [rapport/rapport.html](rapport/rapport.html))
- Support de soutenance : [presentation/soutenance-healthy-for-all.pptx](presentation/soutenance-healthy-for-all.pptx), avec les notes de l'orateur (copie PDF à côté)

## Suivi du projet

- Plan d'exécution : [docs/plan-execution.md](docs/plan-execution.md)
- Kanban : GitHub Projects « Suivi du projet - Healthy4all » (à créer)

## Sources

- [Documentation Angular](https://angular.dev)
- [Documentation FastAPI](https://fastapi.tiangolo.com)
- Polices : [Bricolage Grotesque et Inter](https://fonts.google.com) (Google Fonts)
- Aide à la conception et au code : Claude Code (Anthropic), utilisé comme assistant ; chaque partie du code a été relue et comprise.
