# Backend · API FastAPI

API REST de Healthy for All (FastAPI, SQLModel, PostgreSQL), documentée avec Swagger UI sur `/swagger`.
Le plan des tâches est dans la phase 1 du [plan d'exécution](../docs/plan-execution.md).

## Prérequis

- Python 3.12 ou plus récent (développé avec Python 3.14).
- Plus tard : Docker Desktop, pour PostgreSQL et le lancement complet (`docker compose up --build`).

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

   `seed.py` ne remplit que les tables vides : on peut le relancer sans risque. Il recalcule chaque plat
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
| POST · PUT · DELETE | `/api/plats` · `/api/plats/{id}` | Créer, modifier, supprimer un plat (valeurs **calculées** par l'API) |
| GET | `/api/aliments` (`?categorie=`) · `/api/aliments/{id}` | Aliments et valeurs pour 100 g |
| POST · PUT · DELETE | `/api/aliments` · `/api/aliments/{id}` | Gérer les aliments ; modifier recalcule les plats concernés |
| GET | `/api/sante` | L'API répond |

Codes d'erreur : 404 introuvable, 409 conflit (nom déjà pris, aliment encore utilisé), 422 données invalides
ou règle métier (aliment inconnu, plus de 5 g de graisses saturées). Le corps est toujours
`{"detail": "message en français"}`, sauf la validation automatique de FastAPI (422, liste d'erreurs).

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
    models/        tables SQLModel : aliment, plat, plat_ingredient
    schemas/       modèles Pydantic des requêtes et réponses (AlimentIn, PlatOut…)
    routers/       un fichier par ressource : plats.py, aliments.py, sante.py
    services/      règles métier, sans code HTTP : nutrition.py (calcul), plats.py, aliments.py, erreurs.py
  alembic/         migrations (alembic/versions/)
  seed.py          charge aliments.json et plats.json dans une base vide
  tests/           tests pytest (SQLite en mémoire)
  pyproject.toml   réglages de pytest
  requirements.txt versions exactes installées (pip freeze)
```

## Versions

`requirements.txt` fige toutes les versions testées. Les paquets `opentelemetry-*` restent en 1.45.x :
FastAPI 0.165.1 accepte `>=1.44` mais plante avec la 1.46.0 (`TypeError` sur `get_logger` à chaque requête).
