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
    models/        tables SQLModel (tâche 1.2)
    schemas/       modèles Pydantic des requêtes et réponses (ex. SanteOut)
    routers/       une route par ressource (ex. sante.py)
    services/      règles métier, sans code HTTP
  tests/           tests pytest
  pyproject.toml   réglages de pytest
  requirements.txt versions exactes installées (pip freeze)
```

## Versions

`requirements.txt` fige toutes les versions testées. Les paquets `opentelemetry-*` restent en 1.45.x :
FastAPI 0.165.1 accepte `>=1.44` mais plante avec la 1.46.0 (`TypeError` sur `get_logger` à chaque requête).
