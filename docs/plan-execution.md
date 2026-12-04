# Plan d'exécution · Healthy for All

Projet individuel du module Développement Angular. Ce plan couvre chaque exigence de l'énoncé, de l'organisation GitHub jusqu'à la soutenance. Les cases se cochent au fur et à mesure (la même liste d'exigences existe dans `CLAUDE.md`).

> **À confirmer avant de démarrer :** la date de remise, le nom du dépôt, et les règles produit encore ouvertes (budget libre ou par paliers, semaine complète obligatoire ou non, cumul de régimes, validation par une diététicienne, commandes familiales).

---

## 1. Le sujet en une phrase

Une application où une personne suivant un régime strict (diabète, cardiaque, rénal, grossesse, post-partum…) choisit son profil et son budget hebdomadaire, puis compose sa semaine de repas (petit-déjeuner, déjeuner, dîner, collation) parmi des plats compatibles. L'application vérifie le respect du régime et du budget avant la commande.

Le sujet couvre tous les principes obligatoires : CRUD sur plusieurs entités, formulaires avec règles métier (budget, nutrition), état partagé (la semaine en cours de composition), rôles (client / administrateur).

---

## 2. Architecture technique

| Couche | Choix | Remarque |
|---|---|---|
| Frontend | Angular 21, SCSS, Vitest | Déjà en place, à déplacer dans `frontend/` |
| Serveur front | Nginx (image non-root) | Build multi-étapes Node → Nginx, proxy `/api` vers l'API |
| API | **FastAPI (Python 3.12)**, servie par `uvicorn` | Choisi le 2026-12-02 : documentation Swagger générée automatiquement à partir du code, peu de code répétitif, framework très répandu |
| Documentation API | OpenAPI 3 + Swagger UI sur `/swagger` | Intégrée à FastAPI (`docs_url="/swagger"`), enrichie par `summary`, descriptions et `responses` sur chaque endpoint |
| Validation | Pydantic (schémas d'entrée/sortie) | Requête invalide → 422 avec le détail, automatiquement |
| Base de données | PostgreSQL 16 | Conteneur dédié, volume persistant |
| Accès BDD | SQLModel + Alembic | Modèles Python lisibles, migrations, script `seed.py` pour les données de démo |
| Auth | JWT (PyJWT) + mots de passe hachés (pwdlib, Argon2) | Rôles `CLIENT` et `ADMIN` via des dépendances FastAPI |
| Tests API | pytest | Non exigé par l'énoncé, mais utile pour les règles métier |

**URL cibles** (à reporter dans le README) :
- Application : http://localhost:4200
- API : http://localhost:5000/api
- Swagger UI : http://localhost:5000/swagger

---

## 3. Modèle de données

L'énoncé exige au moins 2 entités avec CRUD complet. Le projet en prévoit 4 (Plat, Commande, Patient, Programme), plus l'entité de référence Aliment et une entité d'authentification. Mis à jour le 2026-12-04.

**Aliment** (référence, écriture réservée à l'admin ; importé de la table Ciqual de l'ANSES dans `seed.py`)
`id (slug), nom, categorie, familles[] (familles « je n'aime pas » : pain, ail, poivron…), et pour 100 g : calories, proteines, glucides, sucres, fibres, lipides, graisses_saturees, sodium, potassium, calcium, fer, magnesium, folates, vitamine_c, vitamine_d, code_ciqual`
Seuls les aliments utilisés par les plats sont importés (environ 130), pas les 3 000 lignes de Ciqual.

**Plat** (CRUD complet, réservé à l'admin pour l'écriture)
`id, slug, nom, cuisine, description, prix, poids, creneaux[] (PETIT_DEJEUNER | DEJEUNER | DINER | COLLATION), regimes[] (5 régimes), index_glycemique, allergenes[], atouts[]`
+ **PlatIngredient** (table de liaison) : `plat_id, aliment_id, nom_affiche, grammes, mesure (facultatif), role (PROTEINE | GLUCIDE | null)`
Règle métier : les macros et micros d'un plat ne sont **jamais saisis**, ils sont calculés dans `services/` : somme des grammes × valeurs pour 100 g de chaque aliment. Au plus 5 g de graisses saturées par portion ; au plus une protéine et un glucide principaux.

**Commande** = une semaine composée (CRUD complet par le client)
`id, utilisateurId, regime, budget, semaineDu (date), statut (BROUILLON | VALIDEE | LIVREE | ANNULEE), lignes[] { jour, creneau, platId, prixUnitaire }, total, creeLe`
Règle métier : une commande n'est modifiable ou supprimable que tant qu'elle est en `BROUILLON`.

**Patient** (CRUD complet par le nutritionniste)
`id, nutritionniste_id, prenom, nom, sexe, age, taille, poids, activite, regimes[], notes, allergenes[], aliments_exclus[] (familles), objectifs { calories, proteines, glucides, lipides }`

**Programme** = semaine composée par le nutritionniste pour un patient (CRUD complet)
`id, patient_id, semaine_du, lignes[] { jour, creneau, plat_id, grammes_proteine, grammes_glucide }`
Règles : un programme par patient et par semaine ; plats compatibles avec tous les régimes du patient, sans ses allergènes ; portions entre la moitié et le double du standard.

**Utilisateur** (inscription / connexion)
`id, nom, prenom, email, motDePasseHash, telephone, adresse, role (CLIENT | NUTRITIONNISTE | ADMIN)`

Les profils de régime (règles nutritionnelles) sont des données de référence en lecture seule (`GET /api/regimes`).

---

## 4. Endpoints de l'API

Chaque endpoint est documenté dans Swagger : description, paramètres, corps de requête, codes de réponse (200, 201, 204, 400, 401, 403, 404).

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/auth/inscription` | public | Créer un compte client |
| POST | `/api/auth/connexion` | public | Obtenir un JWT |
| GET | `/api/regimes` | public | Liste des régimes et de leurs règles |
| GET | `/api/plats` | public | Liste filtrable (`?regime=&creneau=`) |
| GET | `/api/plats/{id}` | public | Détail d'un plat |
| POST | `/api/plats` | admin | Créer un plat |
| PUT | `/api/plats/{id}` | admin | Modifier un plat |
| DELETE | `/api/plats/{id}` | admin | Supprimer un plat |
| GET | `/api/aliments` | public | Aliments et valeurs pour 100 g (`?categorie=`) |
| POST / PUT / DELETE | `/api/aliments[/{id}]` | admin | Gérer les aliments (suppression refusée si un plat l'utilise) |
| GET | `/api/commandes` | client | Mes commandes (admin : toutes) |
| GET | `/api/commandes/{id}` | client | Détail d'une commande |
| POST | `/api/commandes` | client | Créer une semaine (vérifie budget + régime côté serveur) |
| PUT | `/api/commandes/{id}` | client | Modifier une semaine en brouillon |
| DELETE | `/api/commandes/{id}` | client | Supprimer / annuler une semaine en brouillon |
| GET / POST | `/api/patients` | nutritionniste | Mes patients / créer un patient |
| GET / PUT / DELETE | `/api/patients/{id}` | nutritionniste | Fiche, modification, suppression (avec ses programmes) |
| GET / POST | `/api/patients/{id}/programmes` | nutritionniste | Programmes du patient / nouvelle semaine |
| GET / PUT / DELETE | `/api/programmes/{id}` | nutritionniste | Détail, modification, suppression d'un programme |

---

## 5. Correspondance avec les principes Angular obligatoires

| Exigence | Où elle est couverte |
|---|---|
| Composants + `@Input` / `@Output` | `plat-card` (`@Input() plat`, `@Output() ajouter`), `creneau-repas` (`@Input` créneau, `@Output` vider), `budget-picker` (`@Output() budgetChange`), `resume-semaine` (`@Input` total, budget, alertes), cartes de régimes de l'accueil |
| Directives structurelles | `*ngIf` / `*ngFor` partout (règle du projet) |
| Pipe personnalisé | `PrixDtPipe` : `12.5` → `12,500 DT`. Optionnel : `NiveauNutrimentPipe` (bas / modéré / élevé) |
| Services + DI | `PlatService`, `CommandeService`, `RegimeService`, `AuthService` (HTTP) · `PlanSemaineService`, `NutritionService` (logique métier) |
| Routage + paramètres | `/`, `/regimes/:id`, `/composer`, `/plats/:id`, `/commandes`, `/commandes/:id`, `/connexion`, `/inscription`, `/admin/plats`, `/admin/plats/nouveau`, `/admin/plats/:id/modifier` |
| Formulaires réactifs | Connexion, inscription, choix du budget, formulaire plat (admin), adresse de livraison |
| Validateur personnalisé | `budgetValidator(min, max)` · `telephoneTnValidator` (8 chiffres, commence par 2, 4, 5 ou 9) · validateur de groupe `motsDePasseIdentiques` |
| HttpClient + CRUD complet | Plats (admin) et Commandes (client) |
| Services + Signals | `PlanSemaineService` : `budget`, `lignes` (signals), `total`, `reste`, `alertesNutrition`, `estValide` (computed) · `AuthService` : `utilisateur`, `estAdmin` |
| Tests unitaires | `PlanSemaineService` (total, dépassement de budget), `NutritionService`, `PrixDtPipe`, validateurs, `PlatCardComponent` (affichage + émission de `ajouter`) |
| Bonus guards | `authGuard` (connecté), `adminGuard` (rôle ADMIN) |
| Bonus interceptors | `authInterceptor` (ajoute `Authorization: Bearer`), `errorInterceptor` (401 → connexion, messages d'erreur centralisés) |

---

## 6. Phases et tâches

Chaque ligne devient une **Issue** GitHub (responsable, description, date limite, état), placée dans le Kanban. Chaque Issue = une branche = une Pull Request qui la ferme.

### Phase 0 · Organisation (en premier)
| # | Issue | Branche |
|---|---|---|
| 0.1 | Communiquer l'identifiant GitHub via Classroom, accepter l'invitation de l'organisation `Angluar-ICE4` | — |
| 0.2 | Créer le dépôt `ben-tekaya-emna-healthy-for-all` dans l'organisation, y pousser l'historique existant, ajouter l'enseignant comme collaborateur | — |
| 0.3 | Créer le projet GitHub « Suivi du projet - Healthy for All » (colonnes 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé) et créer toutes les Issues de ce plan | — |
| 0.4 | ✅ Restructurer le dépôt : Angular dans `frontend/`, créer `backend/`, `docs/`, `rapport/`, `presentation/`, README racine (fait le 2026-12-02) | `chore/structure-depot` |
| 0.5 | Cahier des charges (besoins, acteurs, cas d'utilisation) dans `docs/` | `docs/cahier-des-charges` |
| 0.6 | Maquettes des écrans (accueil, composer, commandes, admin) dans `docs/` | `docs/maquettes` |
| 0.7 | Conception : diagramme de classes / modèle de données, diagramme de cas d'utilisation | `docs/conception` |

### Phase 1 · API REST
| # | Issue | Branche |
|---|---|---|
| 1.1 ✅ (2026-12-04) | Initialiser l'API FastAPI : structure `backend/app/`, `config.py` (variables d'environnement), CORS, Swagger sur `/swagger`, `requirements.txt` | `feature/api-init` |
| 1.2 ✅ (2026-12-04, PostgreSQL) | Modèles SQLModel (Utilisateur, Aliment, Plat, PlatIngredient, Commande, LigneCommande, Patient, Programme) + migrations Alembic + `seed.py` (aliments depuis Ciqual, plats de `plats.json`, comptes admin, nutritionniste et client de démo) | `feature/api-bdd` |
| 1.3 ✅ (2026-12-04, PostgreSQL) | CRUD Plats : schémas Pydantic (`PlatCreate`, `PlatUpdate`, `PlatOut`), router, service qui **calcule** macros et micros à partir des ingrédients (+ tests pytest du calcul) | `feature/api-plats` |
| 1.3b ✅ (2026-12-04, PostgreSQL) | API Aliments : lecture publique, écriture admin, import Ciqual dans `seed.py` (codes Ciqual conservés pour la citation) | `feature/api-aliments` |
| 1.4 | Auth : inscription, connexion, JWT, dépendances `utilisateur_courant` et `exiger_admin` | `feature/api-auth` |
| 1.5 | CRUD Commandes + règles métier dans `services/` (budget, régime, modification seulement en brouillon) + tests pytest | `feature/api-commandes` |
| 1.5b | CRUD Patients et Programmes (rôle nutritionniste) + règles dans `services/` (régimes, allergènes, une semaine par patient, bornes des portions) | `feature/api-nutritionniste` |
| 1.6 | Finaliser la documentation Swagger : `summary`, description, paramètres, exemples de corps, tous les codes de réponse ; capture pour le README | `feature/api-swagger` |

### Phase 2 · Conteneurisation
| # | Issue | Branche |
|---|---|---|
| 2.1 | `frontend/Dockerfile` multi-étapes (Node → Nginx) + `nginx.conf` (fallback SPA, proxy `/api`) + `.dockerignore` | `feature/docker-frontend` |
| 2.2 | `backend/Dockerfile` (image `python:3.12-slim`, utilisateur non-root, `uvicorn` sur le port 5000) + `.dockerignore` ; migrations Alembic + seed au démarrage | `feature/docker-backend` |
| 2.3 | `docker-compose.yml` (frontend, api, postgres avec healthcheck et volume) + `.env.example` ; vérifier `docker compose up --build` depuis un clone propre | `feature/docker-compose` |

> La conteneurisation arrive tôt exprès : elle contourne le blocage Windows (Smart App Control) qui empêche `ng serve` et `ng test` en local, et l'énoncé pénalise un projet qui ne démarre pas avec Docker.

### Phase 3 · Fondations frontend
| # | Issue | Branche |
|---|---|---|
| 3.1 | Modèles TypeScript alignés sur l'API, configuration d'environnement (URL de l'API), `provideHttpClient` | `feature/front-modeles` |
| 3.2 | Services HTTP : `RegimeService`, `PlatService` ; brancher l'accueil sur l'API | `feature/front-services-http` |
| 3.3 | Routage complet + pages vides + page 404 | `feature/front-routage` |
| 3.4 | Refactoriser l'accueil en composants réutilisables avec `@Input` / `@Output` ; remplacer « Nos formules » par « Choisissez votre budget » | `feature/front-accueil` |
| 3.5 | `PrixDtPipe` + tests | `feature/pipe-prix` |
| 3.6 | Catalogue + détail d'un plat (`/plats/:id`, paramètre de route) | `feature/catalogue-plats` |

### Phase 4 · Parcours client (cœur du sujet)
| # | Issue | Branche |
|---|---|---|
| 4.1 | `PlanSemaineService` avec Signals (budget, lignes, total, reste) + tests | `feature/plan-semaine-state` |
| 4.2 | `NutritionService` : vérification des règles du régime sur la semaine + tests | `feature/nutrition-regles` |
| 4.3 | Choix du profil et du budget (formulaire réactif + `budgetValidator`) | `feature/choix-budget` |
| 4.4 | Composer la semaine : grille 7 jours × 4 créneaux, sélection des plats, résumé budget/nutrition en direct | `feature/composer-semaine` |
| 4.5 | Valider et enregistrer la commande (POST), mes commandes, détail, modifier, supprimer | `feature/commandes-client` |

### Phase 5 · Authentification et administration
| # | Issue | Branche |
|---|---|---|
| 5.1 | Connexion / inscription (formulaires réactifs, `telephoneTnValidator`, `motsDePasseIdentiques`) + `AuthService` avec Signals | `feature/auth-front` |
| 5.2 | `authInterceptor` + `errorInterceptor` (bonus) | `feature/interceptors` |
| 5.3 | `authGuard` + `adminGuard` (bonus) | `feature/guards` |
| 5.4 | Admin : liste, création, modification, suppression des plats (formulaire réactif) | `feature/admin-plats` |
| 5.4b | Admin : gestion des aliments (valeurs pour 100 g, familles) ; modifier un aliment recalcule les plats qui l'utilisent | `feature/admin-aliments` |

### Phase 6 · Tests et qualité
| # | Issue | Branche |
|---|---|---|
| 6.1 | Compléter les tests unitaires (au moins un service et un composant, viser aussi pipe, validateurs, guard) ; exécution dans Docker | `test/unitaires` |
| 6.2 | Revue d'accessibilité et responsive (375 px) de tous les écrans | `fix/accessibilite` |
| 6.3 | Test de bout en bout manuel depuis un clone propre avec `docker compose up --build` | — |

### Phase 7 · Documentation et soutenance
| # | Issue | Branche |
|---|---|---|
| 7.1 | README : présentation, prérequis, commande de lancement, URL, comptes de démo, capture Swagger UI, sources citées | `docs/readme` |
| 7.2 | Rapport PDF dans `rapport/` | `docs/rapport` |
| 7.3 | Support de présentation dans `presentation/` | `docs/presentation` |
| 7.4 | Répétition de la démo et préparation des justifications techniques | — |

---

## 7. Ordre conseillé et rythme

Phases 0 → 1 → 2 d'abord : une API documentée et un `docker compose up --build` qui marche sécurisent la note de base. Ensuite 3 → 4 (le cœur du sujet), puis 5 (bonus) et 6–7.

Pour la régularité des commits exigée : plusieurs petits commits par Issue, au moins une Pull Request par semaine, jamais de gros commit la veille de la remise. Le calendrier détaillé sera ajouté ici dès que la date de remise est connue.

## 8. Risques

| Risque | Parade |
|---|---|
| `ng serve` / `ng test` bloqués par Windows Smart App Control | Docker tôt (phase 2) pour le dev et les tests, ou autoriser le binaire Rollup dans Sécurité Windows |
| Projet qui ne démarre pas chez l'enseignant | Tester depuis un clone propre, aucune dépendance à des fichiers locaux, `.env.example` complet avec valeurs par défaut |
| Code non maîtrisé à la soutenance (plagiat / IA) | Chaque choix est expliqué au moment de l'écrire, sources et aide IA citées dans le README |
| Dépôt impossible à créer sans invitation | Phase 0.1 immédiatement |
