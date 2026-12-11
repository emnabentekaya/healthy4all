# Kanban GitHub · à créer à la main

Tout ce qu'il faut copier-coller pour créer le Kanban « Suivi du projet - Healthy4all » dans l'organisation `Developpement-Web-IGL3`. Ordre conseillé : projet → labels → jalons → Issues.

---

## 1. Créer le projet

1. Aller sur https://github.com/orgs/Developpement-Web-IGL3/projects → **New project**.
2. Modèle **Board**, nom : `Suivi du projet - Healthy4all` → **Create**.
3. Renommer les colonnes (clic sur `...` d'une colonne → **Edit details**) et en ajouter jusqu'à en avoir 5, dans cet ordre :

| Colonne | Description |
|---|---|
| `📌 Backlog` | Tâches prévues, pas encore planifiées |
| `📝 À faire` | Prochaines tâches à démarrer |
| `🔄 En cours` | Tâche en développement sur sa branche |
| `👀 En revue` | Pull Request ouverte |
| `✅ Terminé` | Pull Request fusionnée, Issue fermée |

4. Ajouter un champ date : `+` à droite des champs (ou **Settings → Fields → New field**) → nom `Date limite`, type **Date**.
5. **`...` (en haut à droite) → Workflows** :
   - *Item added to project* → Status = `📌 Backlog`
   - *Item closed* → Status = `✅ Terminé`
   - *Pull request merged* → Status = `✅ Terminé`
   - *Auto-add to project* → dépôt `bentekaya-emna-healthy-for-all`, filtre `is:issue,pr`
6. Lier le projet au dépôt : dans le dépôt, onglet **Projects → Link a project**.

## 2. Labels

Dépôt → **Issues → Labels → New label** :

| Nom | Couleur | Description |
|---|---|---|
| `organisation` | `#6f42c1` | GitHub, dépôt, gestion de projet |
| `conception` | `#c5def5` | Cahier des charges, maquettes, diagrammes |
| `backend` | `#0e8a16` | API FastAPI, base de données |
| `frontend` | `#1d76db` | Application Angular |
| `docker` | `#0db7ed` | Dockerfiles, docker compose |
| `tests` | `#fbca04` | Tests unitaires et vérifications |
| `documentation` | `#0075ca` | README, rapport, présentation |
| `bonus` | `#f9d0c4` | Exigence bonus de l'énoncé |
| `accessibilité` | `#d4c5f9` | Contraste, tailles, ARIA, responsive |

## 3. Jalons (milestones)

Dépôt → **Issues → Milestones → New milestone** (date d'échéance : à remplir quand la date de remise est connue) :

- `Phase 0 · Organisation`
- `Phase 1 · API REST`
- `Phase 2 · Conteneurisation`
- `Phase 3 · Fondations frontend`
- `Phase 4 · Parcours client`
- `Phase 5 · Authentification et administration`
- `Phase 6 · Tests et qualité`
- `Phase 7 · Documentation et soutenance`

## 4. Issues

Pour chaque Issue : **New issue**, coller le titre et la description, puis à droite : **Assignees** = vous, **Labels**, **Milestone**, **Projects** = le Kanban. Ensuite, dans le Kanban, glisser la carte dans la colonne indiquée. Les Issues marquées ✅ sont à fermer juste après création.

Chaque description se termine par le même bloc « Définition de terminé » :

```markdown
## Définition de « terminé »
- [ ] Travail fait sur la branche, commits petits et réguliers
- [ ] Pull Request ouverte avec `Closes #<numéro de cette Issue>`
- [ ] Pull Request fusionnée dans `master`
```

---

### Phase 0 · Organisation

#### [0.1] Rejoindre l'organisation GitHub du cours
Labels `organisation` · Colonne **✅ Terminé** (fermer l'Issue)
```markdown
## Description
Communiquer l'identifiant GitHub via Classroom et accepter l'invitation de l'organisation `Developpement-Web-IGL3`.

## Branche
_aucune (tâche hors code)_
```

#### [0.2] Dépôt du projet dans l'organisation + enseignant collaborateur
Labels `organisation` · Colonne **🔄 En cours**
```markdown
## Description
Le dépôt `Developpement-Web-IGL3/bentekaya-emna-healthy-for-all` existe et l'historique est poussé. Reste à vérifier que l'enseignant est ajouté comme collaborateur (Settings > Collaborators).

## Branche
_aucune (tâche hors code)_
```

#### [0.3] Créer le Kanban GitHub et les Issues du plan
Labels `organisation` · Colonne **🔄 En cours**
```markdown
## Description
Projet « Suivi du projet - Healthy4all » avec les colonnes 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé. Une Issue par tâche de `docs/plan-execution.md`, avec responsable, description, date limite et état.

## Branche
_aucune (tâche hors code)_
```

#### [0.4] Restructurer le dépôt (frontend/, backend/, docs/, rapport/, presentation/)
Labels `organisation` · Colonne **✅ Terminé** (fermer l'Issue)
```markdown
## Description
Angular déplacé dans `frontend/`, dossiers `backend/`, `docs/`, `rapport/`, `presentation/` créés, README racine. Fait le 2026-12-02.

## Branche
`chore/structure-depot`
```

#### [0.5] Cahier des charges
Labels `conception` · Colonne **📝 À faire**
```markdown
## Description
Besoins, acteurs (client, administrateur), cas d'utilisation, règles métier (budget, régime). Fichier dans `docs/`.

## Branche
`docs/cahier-des-charges`
```

#### [0.6] Maquettes des écrans
Labels `conception` · Colonne **📝 À faire**
```markdown
## Description
Accueil, composer la semaine, mes commandes, administration des plats. Fichiers dans `docs/`.

## Branche
`docs/maquettes`
```

#### [0.7] Conception : diagramme de classes et de cas d'utilisation
Labels `conception` · Colonne **📝 À faire**
```markdown
## Description
Modèle de données (Utilisateur, Plat, Commande, LigneCommande) et diagramme de cas d'utilisation, dans `docs/`.

## Branche
`docs/conception`
```

### Phase 1 · API REST

#### [1.1] Initialiser l'API FastAPI
Labels `backend` · Colonne **📝 À faire**
```markdown
## Description
Structure `backend/app/`, `config.py` (variables d'environnement via pydantic-settings), CORS, Swagger sur `/swagger`, routers montés sous `/api`, `requirements.txt`.

## Branche
`feature/api-init`
```

#### [1.2] Modèles SQLModel, migrations Alembic et seed
Labels `backend` · Colonne **📝 À faire**
```markdown
## Description
Tables Utilisateur, Plat, Commande, LigneCommande. Migrations Alembic. `seed.py` avec les plats de démo et des comptes admin et client.

## Branche
`feature/api-bdd`
```

#### [1.3] API : CRUD Plats
Labels `backend` · Colonne **📝 À faire**
```markdown
## Description
Schémas `PlatCreate`, `PlatUpdate`, `PlatOut`, router `plats.py`, service. Liste filtrable `?regime=&creneau=`. Écriture réservée à l'admin.

## Branche
`feature/api-plats`
```

#### [1.4] API : authentification JWT
Labels `backend` · Colonne **📌 Backlog**
```markdown
## Description
Inscription, connexion, JWT (PyJWT), hachage Argon2 (pwdlib), dépendances `utilisateur_courant` et `exiger_admin`.

## Branche
`feature/api-auth`
```

#### [1.5] API : CRUD Commandes et règles métier
Labels `backend` · Colonne **📌 Backlog**
```markdown
## Description
Router et service Commandes. Règles dans `services/` : budget respecté, plats compatibles avec le régime, modification et suppression seulement en `BROUILLON`. Tests pytest.

## Branche
`feature/api-commandes`
```

#### [1.6] Finaliser la documentation Swagger
Labels `backend`, `documentation` · Colonne **📌 Backlog**
```markdown
## Description
Sur chaque endpoint : `summary`, description, paramètres, exemples de corps, tous les codes de réponse (400, 401, 403, 404, 422). Capture de Swagger UI pour le README.

## Branche
`feature/api-swagger`
```

### Phase 2 · Conteneurisation

#### [2.1] Dockerfile frontend (Node → Nginx)
Labels `docker`, `frontend` · Colonne **📌 Backlog**
```markdown
## Description
`frontend/Dockerfile` multi-étapes, `nginx.conf` (fallback SPA, proxy `/api`), `.dockerignore`.

## Branche
`feature/docker-frontend`
```

#### [2.2] Dockerfile backend
Labels `docker`, `backend` · Colonne **📌 Backlog**
```markdown
## Description
Image `python:3.12-slim`, utilisateur non-root, `uvicorn` sur le port 5000, `.dockerignore`. Migrations Alembic et seed au démarrage.

## Branche
`feature/docker-backend`
```

#### [2.3] docker-compose.yml et .env.example
Labels `docker` · Colonne **📌 Backlog**
```markdown
## Description
Services frontend, api, postgres (healthcheck, volume). `.env.example` sans secret réel. Vérifier `docker compose up --build` depuis un clone propre.

## Branche
`feature/docker-compose`
```

### Phase 3 · Fondations frontend

#### [3.1] Modèles TypeScript et configuration de l'API
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Interfaces alignées sur l'API, URL de l'API dans la configuration d'environnement, `provideHttpClient`.

## Branche
`feature/front-modeles`
```

#### [3.2] Services HTTP RegimeService et PlatService
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Services injectables qui appellent l'API avec `HttpClient`. Brancher l'accueil et le catalogue sur l'API (à la place de `public/data/plats.json`).

## Branche
`feature/front-services-http`
```

#### [3.3] Routage complet et page 404
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Routes `/`, `/plats`, `/plats/:slug`, `/espace`, `/composer`, `/commandes/:id`, `/connexion`, `/inscription`, `/admin/plats`… et page 404.

## Branche
`feature/front-routage`
```

#### [3.4] Accueil en composants réutilisables (@Input / @Output)
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Découper l'accueil en composants enfants qui reçoivent leurs données par `@Input` et remontent les actions par `@Output`. Remplacer « Nos formules » par « Choisissez votre budget ».

## Branche
`feature/front-accueil`
```

#### [3.5] Pipes personnalisés PrixPipe et RegimeNomPipe
Labels `frontend`, `tests` · Colonne **🔄 En cours**
```markdown
## Description
`PrixPipe` (`12.5` → `12,500 DT`) et `RegimeNomPipe` déjà écrits sur `feature/catalogue-plats`. Reste : tests unitaires (à lancer dans Docker, Smart App Control bloque `ng test` en local).

## Branche
`feature/catalogue-plats`
```

#### [3.6] Catalogue et détail d'un plat (/plats/:slug)
Labels `frontend` · Colonne **🔄 En cours**
```markdown
## Description
Fait côté front : 52 plats dans `public/data/plats.json` pour 5 régimes, `/plats` (choix du régime, filtre par créneau, `?regime=`) et `/plats/:slug` (nutrition, ingrédients, compatibilité). `PlatService`, composants `regime-picker` et `plat-card`.

Reste : commit, Pull Request, ajouter des déjeuners sans gluten pour Diabète type 2.

## Branche
`feature/catalogue-plats`
```

### Phase 4 · Parcours client

#### [4.1] PlanSemaineService avec Signals
Labels `frontend`, `tests` · Colonne **🔄 En cours**
```markdown
## Description
Service écrit (règles de budget, semaine en cours en localStorage). Reste : vérifier les Signals `budget`, `lignes` et les computed `total`, `reste`, `estValide` ; tests unitaires (total, dépassement de budget).

## Branche
`feature/plan-semaine-state`
```

#### [4.2] NutritionService : règles du régime
Labels `frontend`, `tests` · Colonne **📌 Backlog**
```markdown
## Description
Vérifier la semaine composée contre les règles du régime choisi (glucides, sodium…). Tests unitaires.

## Branche
`feature/nutrition-regles`
```

#### [4.3] Espace client : profil et budget
Labels `frontend` · Colonne **🔄 En cours**
```markdown
## Description
Fait côté front sur `/espace` : formulaire réactif (régime, budget avec le validateur personnalisé `budgetValidator`, allergènes), `ProfilService`.

Reste : commit / Pull Request, enregistrement via l'API une fois l'authentification en place.

## Branche
`feature/choix-budget`
```

#### [4.4] Composer la semaine
Labels `frontend` · Colonne **🔄 En cours**
```markdown
## Description
Fait côté front sur `/composer` : onglets par jour, 4 créneaux (`creneau-repas`), résumé du budget en direct (`budget-resume`), kcal/glucides par jour, erreurs bloquantes, `profilCompletGuard`, ajout depuis le catalogue (`ajout-semaine`, `toast`).

Reste : commit / Pull Request (séparer de `feature/catalogue-plats`), règles nutritionnelles via `NutritionService`.

## Branche
`feature/composer-semaine`
```

#### [4.5] Commandes client (CRUD HttpClient)
Labels `frontend` · Colonne **🔄 En cours**
```markdown
## Description
CRUD déjà fait en localStorage (`CommandeService`, `/commandes/:id`, `/commandes/:id/modifier`, annuler, supprimer).

Reste : remplacer le localStorage par `HttpClient` vers `/api/commandes` (exigence CRUD HTTP de l'énoncé).

## Branche
`feature/commandes-client`
```

### Phase 5 · Authentification et administration

#### [5.1] Connexion et inscription + AuthService
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Formulaires réactifs, `telephoneTnValidator`, validateur de groupe `motsDePasseIdentiques`. `AuthService` avec les Signals `utilisateur` et `estAdmin`.

## Branche
`feature/auth-front`
```

#### [5.2] Intercepteurs auth et erreurs
Labels `frontend`, `bonus` · Colonne **📌 Backlog**
```markdown
## Description
`authInterceptor` ajoute `Authorization: Bearer`. `errorInterceptor` : 401 → connexion, messages d'erreur centralisés.

## Branche
`feature/interceptors`
```

#### [5.3] Guards authGuard et adminGuard
Labels `frontend`, `bonus` · Colonne **📌 Backlog**
```markdown
## Description
Protéger les routes client (utilisateur connecté) et admin (rôle ADMIN).

## Branche
`feature/guards`
```

#### [5.4] Administration des plats
Labels `frontend` · Colonne **📌 Backlog**
```markdown
## Description
Liste, création, modification, suppression des plats avec un formulaire réactif.

## Branche
`feature/admin-plats`
```

### Phase 6 · Tests et qualité

#### [6.1] Compléter les tests unitaires
Labels `tests` · Colonne **📌 Backlog**
```markdown
## Description
Au moins un service et un composant (`PlatCardComponent`), plus pipe, validateurs et guard. Exécution dans Docker.

## Branche
`test/unitaires`
```

#### [6.2] Revue accessibilité et responsive (375 px)
Labels `accessibilité` · Colonne **📌 Backlog**
```markdown
## Description
Contraste 4.5:1, tailles de texte, cibles tactiles 44 px, ARIA, focus visible, tous les écrans à 375 px.

## Branche
`fix/accessibilite`
```

#### [6.3] Test de bout en bout depuis un clone propre
Labels `tests`, `docker` · Colonne **📌 Backlog**
```markdown
## Description
Cloner le dépôt ailleurs, copier `.env.example` en `.env`, lancer `docker compose up --build`, parcourir toute l'application.

## Branche
_aucune (tâche hors code)_
```

### Phase 7 · Documentation et soutenance

#### [7.1] README final
Labels `documentation` · Colonne **📌 Backlog**
```markdown
## Description
Présentation, prérequis, commande de lancement, URL, comptes de démo, capture Swagger UI, sources citées (y compris l'aide IA).

## Branche
`docs/readme`
```

#### [7.2] Rapport PDF
Labels `documentation` · Colonne **📌 Backlog**
```markdown
## Description
Rapport dans `rapport/`.

## Branche
`docs/rapport`
```

#### [7.3] Support de présentation
Labels `documentation` · Colonne **📌 Backlog**
```markdown
## Description
Slides dans `presentation/`.

## Branche
`docs/presentation`
```

#### [7.4] Répétition de la démo et des justifications
Labels `documentation` · Colonne **📌 Backlog**
```markdown
## Description
Répéter la démo et préparer les justifications techniques de chaque choix pour la soutenance.

## Branche
_aucune (tâche hors code)_
```
