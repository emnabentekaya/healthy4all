# Healthy for All

Application de repas thérapeutiques livrés chaque semaine (Tunisie). Une personne suivant un régime strict (diabète, cardiaque, rénal, grossesse, post-partum…) choisit son profil et son budget hebdomadaire, puis compose sa semaine de repas (petit-déjeuner, déjeuner, dîner, collation) parmi des plats compatibles. L'application vérifie le respect du régime et du budget avant la commande.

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
├── rapport/                rapport (PDF)
└── presentation/           support de soutenance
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

Au démarrage, l'API applique les migrations, charge les aliments et les plats, et crée deux comptes de démo
(`ADMIN_EMAIL` / `ADMIN_MOT_DE_PASSE` et `CLIENT_EMAIL` / `CLIENT_MOT_DE_PASSE` de `.env`).
Lancer l'API sans Docker : voir [backend/README.md](backend/README.md).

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

Capture de Swagger UI : à venir.

## Suivi du projet

- Plan d'exécution : [docs/plan-execution.md](docs/plan-execution.md)
- Kanban : GitHub Projects « Suivi du projet - Healthy for All » (à créer)

## Sources

- [Documentation Angular](https://angular.dev)
- [Documentation FastAPI](https://fastapi.tiangolo.com)
- Polices : [Bricolage Grotesque et Inter](https://fonts.google.com) (Google Fonts)
- Aide à la conception et au code : Claude Code (Anthropic), utilisé comme assistant ; chaque partie du code a été relue et comprise.
