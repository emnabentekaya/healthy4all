<#
  Crée le Kanban GitHub « Suivi du projet - Healthy4all » :
  labels, jalons (un par phase), une Issue par tâche de docs/plan-execution.md,
  le projet GitHub avec les colonnes demandées par l'énoncé, et place chaque Issue
  dans la bonne colonne.

  Prérequis (une seule fois) :
    winget install --id GitHub.cli
    gh auth login
    gh auth refresh -s project      # droit de gérer les GitHub Projects

  Lancement, depuis la racine du dépôt :
    powershell -ExecutionPolicy Bypass -File docs\github\creer-kanban.ps1

  Le script peut être relancé : il ne recrée pas une Issue dont le titre existe déjà.
#>
param(
    [string]$Owner = 'Developpement-Web-IGL3',
    [string]$Repo  = 'Developpement-Web-IGL3/bentekaya-emna-healthy-for-all',
    [string]$Titre = 'Suivi du projet - Healthy4all'
)

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false
$tmp  = Join-Path $env:TEMP 'kanban-hfa'
New-Item -ItemType Directory -Force $tmp | Out-Null

function Invoke-Gh {
    # Lance gh et s'arrête si la commande échoue.
    $out = & gh @args
    if ($LASTEXITCODE -ne 0) { throw "gh $($args -join ' ') a échoué" }
    return $out
}

# ---------------------------------------------------------------- Colonnes
$colonnes = @(
    @{ nom = '📌 Backlog';  couleur = 'GRAY';   desc = 'Tâches prévues, pas encore planifiées' }
    @{ nom = '📝 À faire';  couleur = 'BLUE';   desc = 'Prochaines tâches à démarrer' }
    @{ nom = '🔄 En cours'; couleur = 'YELLOW'; desc = 'Tâche en développement sur sa branche' }
    @{ nom = '👀 En revue'; couleur = 'PURPLE'; desc = 'Pull Request ouverte' }
    @{ nom = '✅ Terminé';  couleur = 'GREEN';  desc = 'Pull Request fusionnée, Issue fermée' }
)

# ---------------------------------------------------------------- Labels
$labels = @(
    @{ n = 'organisation'; c = '6f42c1'; d = 'GitHub, dépôt, gestion de projet' }
    @{ n = 'conception';   c = 'c5def5'; d = 'Cahier des charges, maquettes, diagrammes' }
    @{ n = 'backend';      c = '0e8a16'; d = 'API FastAPI, base de données' }
    @{ n = 'frontend';     c = '1d76db'; d = 'Application Angular' }
    @{ n = 'docker';       c = '0db7ed'; d = 'Dockerfiles, docker compose' }
    @{ n = 'tests';        c = 'fbca04'; d = 'Tests unitaires et vérifications' }
    @{ n = 'documentation';c = '0075ca'; d = 'README, rapport, présentation' }
    @{ n = 'bonus';        c = 'f9d0c4'; d = 'Exigence bonus de l''énoncé' }
    @{ n = 'accessibilité';c = 'd4c5f9'; d = 'Contraste, tailles, ARIA, responsive' }
)

# ---------------------------------------------------------------- Jalons
$phases = [ordered]@{
    0 = 'Phase 0 · Organisation'
    1 = 'Phase 1 · API REST'
    2 = 'Phase 2 · Conteneurisation'
    3 = 'Phase 3 · Fondations frontend'
    4 = 'Phase 4 · Parcours client'
    5 = 'Phase 5 · Authentification et administration'
    6 = 'Phase 6 · Tests et qualité'
    7 = 'Phase 7 · Documentation et soutenance'
}

# ---------------------------------------------------------------- Issues
# statut : index dans $colonnes (0 Backlog, 1 À faire, 2 En cours, 3 En revue, 4 Terminé)
$issues = @(
    # Phase 0
    @{ id='0.1'; p=0; s=4; l='organisation'; b='';
       t='Rejoindre l''organisation GitHub du cours';
       d='Communiquer l''identifiant GitHub via Classroom et accepter l''invitation de l''organisation.' }
    @{ id='0.2'; p=0; s=2; l='organisation'; b='';
       t='Dépôt du projet dans l''organisation + enseignant collaborateur';
       d='Le dépôt existe et l''historique est poussé. Reste à vérifier que l''enseignant est ajouté comme collaborateur (Settings > Collaborators).' }
    @{ id='0.3'; p=0; s=2; l='organisation'; b='';
       t='Créer le Kanban GitHub et les Issues du plan';
       d='Projet « Suivi du projet - Healthy4all » avec les colonnes 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé. Une Issue par tâche de `docs/plan-execution.md`, avec responsable, description, date limite et état.' }
    @{ id='0.4'; p=0; s=4; l='organisation'; b='chore/structure-depot';
       t='Restructurer le dépôt (frontend/, backend/, docs/, rapport/, presentation/)';
       d='Angular déplacé dans `frontend/`, dossiers `backend/`, `docs/`, `rapport/`, `presentation/` créés, README racine. Fait le 2026-12-02.' }
    @{ id='0.5'; p=0; s=1; l='conception'; b='docs/cahier-des-charges';
       t='Cahier des charges';
       d='Besoins, acteurs (client, administrateur), cas d''utilisation, règles métier (budget, régime). Fichier dans `docs/`.' }
    @{ id='0.6'; p=0; s=1; l='conception'; b='docs/maquettes';
       t='Maquettes des écrans';
       d='Accueil, composer la semaine, mes commandes, administration des plats. Fichiers dans `docs/`.' }
    @{ id='0.7'; p=0; s=1; l='conception'; b='docs/conception';
       t='Conception : diagramme de classes et de cas d''utilisation';
       d='Modèle de données (Utilisateur, Plat, Commande, LigneCommande) et diagramme de cas d''utilisation, dans `docs/`.' }

    # Phase 1
    @{ id='1.1'; p=1; s=1; l='backend'; b='feature/api-init';
       t='Initialiser l''API FastAPI';
       d='Structure `backend/app/`, `config.py` (variables d''environnement via pydantic-settings), CORS, Swagger sur `/swagger`, routers montés sous `/api`, `requirements.txt`.' }
    @{ id='1.2'; p=1; s=1; l='backend'; b='feature/api-bdd';
       t='Modèles SQLModel, migrations Alembic et seed';
       d='Tables Utilisateur, Plat, Commande, LigneCommande. Migrations Alembic. `seed.py` avec des plats tunisiens et des comptes admin et client de démo.' }
    @{ id='1.3'; p=1; s=1; l='backend'; b='feature/api-plats';
       t='API : CRUD Plats';
       d='Schémas `PlatCreate`, `PlatUpdate`, `PlatOut`, router `plats.py`, service. Liste filtrable `?regime=&creneau=`. Écriture réservée à l''admin.' }
    @{ id='1.4'; p=1; s=0; l='backend'; b='feature/api-auth';
       t='API : authentification JWT';
       d='Inscription, connexion, JWT (PyJWT), hachage Argon2 (pwdlib), dépendances `utilisateur_courant` et `exiger_admin`.' }
    @{ id='1.5'; p=1; s=0; l='backend'; b='feature/api-commandes';
       t='API : CRUD Commandes et règles métier';
       d='Router et service Commandes. Règles dans `services/` : budget respecté, plats compatibles avec le régime, modification et suppression seulement en `BROUILLON`. Tests pytest.' }
    @{ id='1.6'; p=1; s=0; l='backend,documentation'; b='feature/api-swagger';
       t='Finaliser la documentation Swagger';
       d='Sur chaque endpoint : `summary`, description, paramètres, exemples de corps, tous les codes de réponse (400, 401, 403, 404, 422). Capture de Swagger UI pour le README.' }

    # Phase 2
    @{ id='2.1'; p=2; s=0; l='docker,frontend'; b='feature/docker-frontend';
       t='Dockerfile frontend (Node → Nginx)';
       d='`frontend/Dockerfile` multi-étapes, `nginx.conf` (fallback SPA, proxy `/api`), `.dockerignore`.' }
    @{ id='2.2'; p=2; s=0; l='docker,backend'; b='feature/docker-backend';
       t='Dockerfile backend';
       d='Image `python:3.12-slim`, utilisateur non-root, `uvicorn` sur le port 5000, `.dockerignore`. Migrations Alembic et seed au démarrage.' }
    @{ id='2.3'; p=2; s=0; l='docker'; b='feature/docker-compose';
       t='docker-compose.yml et .env.example';
       d='Services frontend, api, postgres (healthcheck, volume). `.env.example` sans secret réel. Vérifier `docker compose up --build` depuis un clone propre.' }

    # Phase 3
    @{ id='3.1'; p=3; s=0; l='frontend'; b='feature/front-modeles';
       t='Modèles TypeScript et configuration de l''API';
       d='Interfaces alignées sur l''API, URL de l''API dans la configuration d''environnement, `provideHttpClient`.' }
    @{ id='3.2'; p=3; s=0; l='frontend'; b='feature/front-services-http';
       t='Services HTTP RegimeService et PlatService';
       d='Services injectables qui appellent l''API avec `HttpClient`. Brancher l''accueil sur l''API.' }
    @{ id='3.3'; p=3; s=0; l='frontend'; b='feature/front-routage';
       t='Routage complet et page 404';
       d='Routes `/`, `/regimes/:id`, `/composer`, `/plats/:id`, `/commandes`, `/commandes/:id`, `/connexion`, `/inscription`, `/admin/plats`… avec pages vides et page 404.' }
    @{ id='3.4'; p=3; s=0; l='frontend'; b='feature/front-accueil';
       t='Accueil en composants réutilisables (@Input / @Output)';
       d='Découper l''accueil en composants enfants. Remplacer « Nos formules » par « Choisissez votre budget ».' }
    @{ id='3.5'; p=3; s=2; l='frontend,tests'; b='feature/catalogue-plats';
       t='Pipes personnalisés PrixPipe et RegimeNomPipe';
       d='`PrixPipe` (`12.5` → `12,500 DT`) et `RegimeNomPipe` déjà écrits sur `feature/catalogue-plats`. Reste : tests unitaires (à lancer dans Docker, Smart App Control bloque `ng test` en local).' }
    @{ id='3.6'; p=3; s=2; l='frontend'; b='feature/catalogue-plats';
       t='Catalogue et détail d''un plat (/plats/:slug)';
       d='Fait côté front : 52 plats dans `public/data/plats.json` pour 5 régimes, `/plats` (choix du régime, filtre par créneau, `?regime=`) et `/plats/:slug` (nutrition, ingrédients, compatibilité). `PlatService`, composants `regime-picker` et `plat-card`. Reste : commit, Pull Request, ajouter des déjeuners sans gluten pour Diabète type 2.' }

    # Phase 4
    @{ id='4.1'; p=4; s=2; l='frontend,tests'; b='feature/plan-semaine-state';
       t='PlanSemaineService avec Signals';
       d='Service écrit (règles de budget, semaine en cours en localStorage). Reste : vérifier Signals `budget`, `lignes` et computed `total`, `reste`, `estValide` ; tests unitaires (total, dépassement de budget).' }
    @{ id='4.2'; p=4; s=0; l='frontend,tests'; b='feature/nutrition-regles';
       t='NutritionService : règles du régime';
       d='Vérifier la semaine composée contre les règles du régime choisi (sodium, glucides…). Tests unitaires.' }
    @{ id='4.3'; p=4; s=2; l='frontend'; b='feature/choix-budget';
       t='Espace client : profil et budget';
       d='Fait côté front sur `/espace` : formulaire réactif (régime, budget avec `budgetValidator`, allergènes), `ProfilService`. Reste : commit/Pull Request, enregistrement via l''API une fois l''auth en place.' }
    @{ id='4.4'; p=4; s=2; l='frontend'; b='feature/composer-semaine';
       t='Composer la semaine';
       d='Fait côté front sur `/composer` : onglets par jour, 4 créneaux (`creneau-repas`), résumé budget en direct (`budget-resume`), kcal/glucides par jour, erreurs bloquantes, `profilCompletGuard`, ajout depuis le catalogue (`ajout-semaine`, `toast`). Reste : commit/Pull Request (séparer de `feature/catalogue-plats`), règles nutritionnelles via `NutritionService`.' }
    @{ id='4.5'; p=4; s=2; l='frontend'; b='feature/commandes-client';
       t='Commandes client (CRUD HttpClient)';
       d='CRUD déjà fait en localStorage (`CommandeService`, `/commandes/:id`, `/commandes/:id/modifier`, annuler, supprimer). Reste : remplacer le localStorage par `HttpClient` vers `/api/commandes` (exigence CRUD HTTP de l''énoncé).' }

    # Phase 5
    @{ id='5.1'; p=5; s=0; l='frontend'; b='feature/auth-front';
       t='Connexion et inscription + AuthService';
       d='Formulaires réactifs, `telephoneTnValidator`, validateur de groupe `motsDePasseIdentiques`. `AuthService` avec Signals `utilisateur`, `estAdmin`.' }
    @{ id='5.2'; p=5; s=0; l='frontend,bonus'; b='feature/interceptors';
       t='Intercepteurs auth et erreurs';
       d='`authInterceptor` ajoute `Authorization: Bearer`. `errorInterceptor` : 401 → connexion, messages d''erreur centralisés.' }
    @{ id='5.3'; p=5; s=0; l='frontend,bonus'; b='feature/guards';
       t='Guards authGuard et adminGuard';
       d='Protéger les routes client (connecté) et admin (rôle ADMIN).' }
    @{ id='5.4'; p=5; s=0; l='frontend'; b='feature/admin-plats';
       t='Administration des plats';
       d='Liste, création, modification, suppression des plats avec un formulaire réactif.' }

    # Phase 6
    @{ id='6.1'; p=6; s=0; l='tests'; b='test/unitaires';
       t='Compléter les tests unitaires';
       d='Au moins un service et un composant (`PlatCardComponent`), plus pipe, validateurs et guard. Exécution dans Docker.' }
    @{ id='6.2'; p=6; s=0; l='accessibilité'; b='fix/accessibilite';
       t='Revue accessibilité et responsive (375 px)';
       d='Contraste 4.5:1, tailles de texte, cibles tactiles 44 px, ARIA, focus visible, tous les écrans à 375 px.' }
    @{ id='6.3'; p=6; s=0; l='tests,docker'; b='';
       t='Test de bout en bout depuis un clone propre';
       d='Cloner le dépôt ailleurs, copier `.env.example` en `.env`, lancer `docker compose up --build`, parcourir toute l''application.' }

    # Phase 7
    @{ id='7.1'; p=7; s=0; l='documentation'; b='docs/readme';
       t='README final';
       d='Présentation, prérequis, commande de lancement, URL, comptes de démo, capture Swagger UI, sources citées (y compris l''aide IA).' }
    @{ id='7.2'; p=7; s=0; l='documentation'; b='docs/rapport';
       t='Rapport PDF';
       d='Rapport dans `rapport/`.' }
    @{ id='7.3'; p=7; s=0; l='documentation'; b='docs/presentation';
       t='Support de présentation';
       d='Slides dans `presentation/`.' }
    @{ id='7.4'; p=7; s=0; l='documentation'; b='';
       t='Répétition de la démo et des justifications';
       d='Répéter la démo et préparer les justifications techniques de chaque choix pour la soutenance.' }
)

# ================================================================ Exécution
Write-Host "Vérification de gh..."
Invoke-Gh auth status | Out-Null

Write-Host "Labels..."
foreach ($lb in $labels) {
    Invoke-Gh label create $lb.n --repo $Repo --color $lb.c --description $lb.d --force | Out-Null
}

Write-Host "Jalons..."
$jalonsExistants = (Invoke-Gh api "repos/$Repo/milestones?state=all&per_page=100" | ConvertFrom-Json) | ForEach-Object { $_.title }
foreach ($titreJalon in $phases.Values) {
    if ($jalonsExistants -notcontains $titreJalon) {
        Invoke-Gh api "repos/$Repo/milestones" -f "title=$titreJalon" | Out-Null
    }
}

Write-Host "Projet..."
$projets = Invoke-Gh project list --owner $Owner --format json --limit 100 | ConvertFrom-Json
$projet  = $projets.projects | Where-Object { $_.title -eq $Titre } | Select-Object -First 1
if (-not $projet) {
    $projet = Invoke-Gh project create --owner $Owner --title $Titre --format json | ConvertFrom-Json
}
$num = $projet.number
Invoke-Gh project link $num --owner $Owner --repo $Repo 2>$null | Out-Null

# Remplace les options du champ Status par les 5 colonnes de l'énoncé.
$champs = (Invoke-Gh project field-list $num --owner $Owner --format json | ConvertFrom-Json).fields
$status = $champs | Where-Object { $_.name -eq 'Status' }
$options = ($colonnes | ForEach-Object {
    '{name:"' + $_.nom + '",color:' + $_.couleur + ',description:"' + $_.desc + '"}'
}) -join ','
$requete = 'mutation($f:ID!){updateProjectV2Field(input:{fieldId:$f,singleSelectOptions:[' + $options +
           ']}){projectV2Field{... on ProjectV2SingleSelectField{options{id name}}}}}'
$fichierRequete = Join-Path $tmp 'status.graphql'
[IO.File]::WriteAllText($fichierRequete, $requete, $utf8)
$rep = Invoke-Gh api graphql -F "query=@$fichierRequete" -f "f=$($status.id)" | ConvertFrom-Json
$optionIds = @{}
foreach ($o in $rep.data.updateProjectV2Field.projectV2Field.options) { $optionIds[$o.name] = $o.id }

# Champ « Date limite » (à remplir quand la date de remise est connue).
if (-not ($champs | Where-Object { $_.name -eq 'Date limite' })) {
    Invoke-Gh project field-create $num --owner $Owner --name 'Date limite' --data-type DATE | Out-Null
}

Write-Host "Issues..."
$existantes = Invoke-Gh issue list --repo $Repo --state all --limit 300 --json title,url | ConvertFrom-Json
foreach ($i in $issues) {
    $titreIssue = "[$($i.id)] $($i.t)"
    $deja = $existantes | Where-Object { $_.title -eq $titreIssue } | Select-Object -First 1
    if ($deja) {
        $url = $deja.url
        Write-Host "  = $titreIssue (existe déjà)"
    } else {
        $branche = if ($i.b) { "``$($i.b)``" } else { '_aucune (tâche hors code)_' }
        $corps = @"
## Description
$($i.d)

## Branche
$branche

## Définition de « terminé »
- [ ] Travail fait sur la branche, commits petits et réguliers
- [ ] Pull Request ouverte avec ``Closes #<numéro de cette Issue>``
- [ ] Pull Request fusionnée dans ``master``

_$($phases[$i.p]) · tâche $($i.id) de ``docs/plan-execution.md``_
"@
        $fichierCorps = Join-Path $tmp "issue-$($i.id).md"
        [IO.File]::WriteAllText($fichierCorps, $corps, $utf8)
        $url = Invoke-Gh issue create --repo $Repo --title $titreIssue --body-file $fichierCorps `
                   --label $i.l --milestone $phases[$i.p] --assignee '@me'
        $url = ($url | Select-Object -Last 1).Trim()
        Write-Host "  + $titreIssue"
    }

    $item = Invoke-Gh project item-add $num --owner $Owner --url $url --format json | ConvertFrom-Json
    $colonne = $colonnes[$i.s].nom
    Invoke-Gh project item-edit --id $item.id --project-id $projet.id --field-id $status.id `
        --single-select-option-id $optionIds[$colonne] | Out-Null

    if ($i.s -eq 4) {
        $etat = (Invoke-Gh issue view $url --json state | ConvertFrom-Json).state
        if ($etat -eq 'OPEN') { Invoke-Gh issue close $url --reason completed | Out-Null }
    }
}

Write-Host ""
Write-Host "Terminé. Projet : https://github.com/orgs/$Owner/projects/$num"
Write-Host "Étapes manuelles (l'API GitHub ne permet pas de les faire) :"
Write-Host " 1. Vue : menu de la vue > Layout > Board, la renommer « Kanban »."
Write-Host " 2. ... > Workflows : 'Item added' -> 📌 Backlog, 'Item closed' et"
Write-Host "    'Pull request merged' -> ✅ Terminé, 'Auto-add to project' sur ce dépôt."
Write-Host " 3. Remplir « Date limite » quand la date de remise est connue."
