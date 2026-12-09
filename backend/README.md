# Backend · API FastAPI

API REST de Healthy for All (FastAPI, SQLModel, PostgreSQL), documentée avec Swagger UI sur `/swagger`.
Le plan des tâches est dans la phase 1 du [plan d'exécution](../docs/plan-execution.md).

## Prérequis

- Python 3.12 ou plus récent (développé avec Python 3.14).
- Ou Docker Desktop, pour PostgreSQL et le lancement complet (`docker compose up --build`, depuis la racine du dépôt).

## Installation (une seule fois)

Toutes les commandes se lancent dans PowerShell, depuis le dossier `backend/`.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Si PowerShell refuse d'activer l'environnement : `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, une seule fois.

Les réglages sont lus dans les variables d'environnement ou dans le fichier `.env` à la racine du dépôt
(copie de `.env.example`, jamais commité) : `Copy-Item ..\.env.example ..\.env`.

## Base de données (PostgreSQL 16)

Une seule fois, après avoir installé PostgreSQL 16 (installateur Windows de postgresql.org, port 5432) :

1. Créer l'utilisateur `healthy` et la base `healthy_for_all` avec le script `creer-base.sql`
   (psql demande le mot de passe de `postgres` choisi à l'installation). Le script ne crée que ce qui
   manque et remet le mot de passe de développement de `.env.example` ; on peut le relancer.

   ```powershell
   & 'C:\Program Files\PostgreSQL\16\bin\psql.exe' -U postgres -h localhost -f creer-base.sql
   ```

2. Créer les tables puis charger les 131 aliments et les 51 plats de l'application Angular
   (`frontend/public/data`), depuis `backend/` :

   ```powershell
   python -m alembic upgrade head
   python seed.py
   ```

   `seed.py` ne remplit que les tables vides : on peut le relancer sans risque. Il crée aussi les comptes
   administrateur et client de `.env` (`ADMIN_EMAIL`, `ADMIN_MOT_DE_PASSE`, `CLIENT_…`) et une commande de démo. Il recalcule chaque plat
   et vérifie que les valeurs sont identiques à celles d'Angular.

Après une modification de `app/models/` : `python -m alembic revision --autogenerate -m "description"`,
relire le fichier créé dans `alembic/versions/`, puis `python -m alembic upgrade head`.

## Lancer l'API

```powershell
.venv\Scripts\Activate.ps1
python -m fastapi dev app/main.py --port 5000
```

- Swagger UI : http://localhost:5000/swagger
- Vérification : http://localhost:5000/api/sante
- L'API se recharge à chaque enregistrement. `Ctrl+C` pour l'arrêter.

Lancez-la depuis `backend/` : depuis la racine du dépôt, le rechargement surveille aussi `frontend/node_modules` et ne démarre pas.

## Tests

```powershell
python -m pytest
```

Les tests n'ont pas besoin de PostgreSQL : chacun crée une base SQLite en mémoire (`tests/conftest.py`),
y charge le catalogue avec `seed.py`, puis appelle l'API avec le `TestClient` de FastAPI.

Certaines erreurs n'existent que sous PostgreSQL (par exemple, il ne sait pas comparer deux colonnes `json`).
Pour lancer les mêmes tests sur PostgreSQL, sans toucher aux vraies tables (ils travaillent dans un schéma
`tests`, vidé avant chaque test) :

```powershell
$env:TEST_DATABASE_URL = 'postgresql+psycopg://healthy:changez-moi@localhost:5432/healthy_for_all'
python -m pytest
```

## Points d'accès

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/plats` (`?regime=`, `?creneau=`) | Catalogue, avec ingrédients et valeurs nutritionnelles |
| GET | `/api/plats/{id}` · `/api/plats/par-slug/{slug}` | Un plat |
| POST · PUT · DELETE | `/api/plats` · `/api/plats/{id}` | **Admin** : créer, modifier, supprimer un plat (valeurs **calculées** par l'API ; suppression refusée si le plat est dans une commande à livrer) |
| GET | `/api/aliments` (`?categorie=`) · `/api/aliments/{id}` | Aliments et valeurs pour 100 g |
| POST · PUT · DELETE | `/api/aliments` · `/api/aliments/{id}` | **Admin** : gérer les aliments ; modifier recalcule les plats concernés |
| POST | `/api/auth/inscription` | Créer un compte patient, actif tout de suite (mot de passe haché avec Argon2), avec ou sans demande de suivi |
| POST | `/api/auth/inscription-nutritionniste` | Créer un compte diététicienne (téléphone et numéro professionnel requis), **en attente** de validation |
| POST | `/api/auth/connexion` | Formulaire OAuth2 (`username` = e-mail, `password`) → jeton JWT ; 403 si le compte est en attente ou refusé |
| GET | `/api/auth/moi` | **Connecté** : mon compte (avec le nom de ma diététicienne si je suis suivi·e) |
| PUT | `/api/auth/moi/suivi` | **Patient** : demander un suivi, ou y renoncer (renoncer arrête un suivi en cours) |
| GET | `/api/nutritionnistes` (`?statut=`) | **Admin** : comptes de diététiciennes, en attente d'abord |
| POST | `/api/nutritionnistes/{id}/validation` · `/refus` | **Admin** : valider ou refuser (un refus arrête le suivi de ses patients) |
| GET | `/api/patients/demandes` | **Diététicienne** : patients qui demandent un suivi et que personne n'a pris |
| GET | `/api/patients` · `/api/patients/{id}` | **Diététicienne** : mes patients, avec leur dossier |
| POST | `/api/patients/{id}/prise-en-charge` | **Diététicienne** : prendre en charge un patient en remplissant son dossier (409 si déjà pris) |
| PUT | `/api/patients/{id}/dossier` | **Diététicienne** : modifier le dossier (mesures, régimes, allergènes, objectifs) |
| POST | `/api/patients/{id}/fin-de-suivi` | **Diététicienne** : arrêter le suivi (les semaines pas encore livrées sont annulées) |
| GET · POST | `/api/patients/{id}/programmes` | **Diététicienne** : commandes du patient · composer et commander une semaine pour lui |
| GET · PUT · DELETE | `/api/patients/{id}/programmes/{commande_id}` | **Diététicienne** : une semaine · la modifier (si `validee`) · la supprimer (si pas livrée) |
| GET · POST | `/api/commandes` (`?statut=`) | **Connecté** : mes commandes (admin : toutes) · commander la semaine prochaine (403 pour un patient suivi : sa diététicienne commande pour lui) |
| GET · PUT · DELETE | `/api/commandes/{id}` | **Connecté** : détail · modifier (si `validee`) · supprimer (si `annulee`) |
| POST | `/api/commandes/{id}/annulation` · `/livraison` | Annuler (client) · marquer livrée (**admin**) |
| GET | `/api/sante` | L'API répond |

Les routes **Connecté** et **Admin** attendent l'en-tête `Authorization: Bearer <jeton>`. Dans Swagger UI :
bouton **Authorize**, puis l'e-mail et le mot de passe d'un compte de démo (`ADMIN_…`, `CLIENT_…`, `PATIENT_…`
ou `NUTRITIONNISTE_…` dans `.env`).

Une semaine composée par une diététicienne est une commande comme les autres (avec `nutritionniste_id`, sans
budget, et les grammes de la protéine et du féculent principaux de chaque plat) : mêmes règles de régimes et
d'allergènes (ceux du dossier), une seule commande par patient et par semaine, portions entre la moitié et le double
du standard. Le patient la voit mais ne peut ni la modifier ni l'annuler.

Règles d'une commande, vérifiées par le serveur même si Angular les vérifie aussi : au moins un plat ; chaque plat
existe, est servi à ce repas, convient au régime et ne contient aucun allergène exclu ; le total, **calculé par le
serveur** à partir du catalogue (jamais envoyé par le client), ne dépasse pas le budget. Un plat déjà commandé garde
son prix si on modifie la commande. Une commande `validee` peut être modifiée ou annulée ; `livree` et `annulee`
sont en lecture seule ; seule une commande `annulee` peut être supprimée.

Codes d'erreur : 401 non connecté, 403 réservé à un autre rôle (ou compte pas encore validé, patient suivi qui veut commander), 404 introuvable (y compris la commande d'un
autre client), 409 conflit (nom déjà pris, aliment encore utilisé, statut de commande), 422 données invalides
ou règle métier (aliment inconnu, plus de 5 g de graisses saturées, règles d'une commande). Le corps est
`{"detail": "message en français"}`, avec en plus `"erreurs": [...]` quand plusieurs règles sont enfreintes à la fois.

## Pourquoi `python -m …` ?

Sur ce poste, le contrôle intelligent des applications de Windows (Smart App Control) bloque les petits
lanceurs `.exe` créés par pip (`pip.exe`, `fastapi.exe`, `pytest.exe`…), mais pas Python lui-même.
`python -m pip`, `python -m fastapi`, `python -m pytest`, `python -m alembic` font la même chose en passant par Python.
Dans Docker, ce problème n'existe pas.

## Organisation

```
backend/
  app/
    main.py        application FastAPI : Swagger sur /swagger, CORS, routes sous /api
    config.py      réglages lus dans l'environnement (pydantic-settings)
    database.py    connexion (moteur) et session par requête
    security.py    hachage des mots de passe (Argon2), jetons JWT, dépendances UtilisateurCourant / AdminCourant
    models/        tables SQLModel : aliment, plat, plat_ingredient, utilisateur, commande, ligne_commande
    schemas/       modèles Pydantic des requêtes et réponses (AlimentIn, PlatOut…)
    routers/       un fichier par ressource : plats.py, aliments.py, auth.py, commandes.py, sante.py
    services/      règles métier, sans code HTTP : nutrition.py (calcul), plats.py, aliments.py,
                   utilisateurs.py, commandes.py, erreurs.py
  alembic/         migrations (alembic/versions/)
  seed.py          charge aliments.json et plats.json dans une base vide, crée les comptes de démo et une commande
  Dockerfile       image de l'API (python:3.12-slim, utilisateur non root) ; migrations + seed au démarrage
  tests/           tests pytest (SQLite en mémoire)
  pyproject.toml   réglages de pytest
  requirements.txt versions exactes installées (pip freeze)
```

## Versions

`requirements.txt` fige toutes les versions testées. Les paquets `opentelemetry-*` restent en 1.45.x :
FastAPI 0.165.1 accepte `>=1.44` mais plante avec la 1.46.0 (`TypeError` sur `get_logger` à chaque requête).
