# Healthy4all

Therapeutic meal delivery app (Tunisia). UI copy is in **French**.

This is an **individual university project** (module "Développement Angular"). The course requirements below are mandatory and are graded; when a choice conflicts with them, the requirements win. The full execution plan is in [docs/plan-execution.md](docs/plan-execution.md). Current state, open questions and next steps are in [HANDOFF.md](HANDOFF.md); keep it updated at the end of each work session.

## Product

People on a strict diet (diabetes type 1 or 2, pregnancy, post-partum, menopause) order their food **once a week, according to their budget**:

1. Choose their diet profile.
2. Choose a weekly budget.
3. Compose their week: for each day, pick meals for each slot (breakfast, lunch, dinner, snack) from a catalogue filtered to their diet.
4. The composition must meet both their dietary requirements and their budget before they can order.
5. The week's meals are delivered.

Diet rules and budget checks are core business logic: they live in services (and the API), never in components.

### Meal catalogue (decided 2026-12-02)

- **Only 5 diets are offered** (decided 2026-12-02): `diabete-type-1`, `diabete-type-2` (category "Maladies chroniques"), `grossesse`, `post-partum`, `menopause` (category "Femme & maternité"). Cardiaque, hypertension, rénal, cancer, déglutition, FODMAP and allaitement were removed from `RegimeService`, along with the "Accompagnement" category; the homepage copy mentions only the 5 diets. Diabetes is split into **type 1** (carbs counted for insulin, shown as "portions de glucides", 1 portion = 10 g) and **type 2** (fewer carbs and calories, low GI). A diet saved in the browser that no longer exists is ignored.
- 51 dishes (12 breakfasts, 13 lunches, 13 dinners, 13 snacks; mloukhia removed 2026-12-03), each with a `cuisine` label, ingredients, macros, micros, glycaemic index, allergens, price (TND) and the diets it suits.
- **Foods and calculated nutrition (decided 2026-12-04)**: `Aliment` entity in `frontend/public/data/aliments.json` (131 foods, loaded by `AlimentService` with `HttpClient`), each with `familles` (dislike families) and `pour100g` = the same 7 macros and 8 micros as a meal. A meal ingredient is `{ alimentId, nom (display, e.g. "Saumon cuit à cœur"), grammes, quantite? (household measure shown instead of grams, "1 c. à café"), role? ('proteine' | 'glucide') }`. A meal's macros/micros are **never typed**: `AlimentService.calculer` sums grams × values per 100 g and rounds once at the end (kcal and most micros to integers, grams, iron and vitamin D to 1 decimal); `PlatService.creer/modifier` stores the result; the admin form shows the same calculation live. Weights are as weighed in the recipe (cooked meat and rice, raw pasta and lentils). Erythritol counts as 0 kcal and 0 g carbs. Food values are estimates in the spirit of Ciqual (ANSES) and USDA FoodData Central, **to be checked against Ciqual**; the backend `seed.py` should import Ciqual and keep the Ciqual codes. All 51 meals were converted on 2026-12-04 (values recalculated, so they differ from the old hand-typed ones); compound lines such as "Carottes, courgettes, navet" were split into one food each, prepared items (houmous, taboulé, tzatziki, pesto, bsissa, granola, falafels…) are foods with several families. A catalogue saved in `hfa.plats` in the old free-text format is dropped on load.
- The menu is **not only Tunisian** (decided 2026-12-02): Tunisian dishes sit next to protein bowls, Mediterranean/Lebanese/Greek plates (chich taouk, falafels au four, souvlaki), Italian, Asian, Mexican, Indian and French dishes. Snacks include **low-GI sweets** (cuisine "Douceur IG bas": brownie, cheesecake, cookies, energy balls, mousse), made with almond/oat/bean bases and sweetened with erythritol or a single date. Homepage copy (hero, "Une cuisine variée" value, step 3, meta description) was reworded to match: never present the menu as Tunisian-only.
- **Data comes from our API since 2026-12-04** (`GET/POST/PUT/DELETE /api/plats` and `/api/aliments`, see Backend below). `frontend/public/data/plats.json` and `aliments.json` are now only the source `backend/seed.py` loads into an empty database; keep them in step with the database when meals or foods are changed by hand (the seed test checks that the API calculates the same values as the file).
- Routes: `/plats` (pick a diet, then meals grouped by slot; the diet is kept in `RegimeService.selected` and mirrored in `?regime=`), `/plats/:slug` (meal detail, URL uses the slug, not the id).
### Client space and weekly order (decided 2026-12-02)

- Since 2026-12-09 orders are saved through the API under the logged-in account (see "Accounts and dietitian follow-up"); the profile and the week in progress are still per browser. Before that: no login, one anonymous client per browser. Profile, diet and orders are stored in `localStorage` through `StockageService` (keys `hfa.profil`, `hfa.regime`, `hfa.commandes`). When the API and auth exist, `CommandeService`/`ProfilService` switch to `HttpClient`; components stay the same.
- `/espace`: reactive form (diet `<select>`, weekly budget 20–1500 DT with the custom `budgetValidator`, allergens as checkboxes from the fixed list `ALLERGENES` in `profil.model.ts`) + the list of orders.
- Meals containing an excluded allergen are hidden everywhere (catalogue shows how many are hidden; detail page warns).
- `/composer` (guarded by `profilCompletGuard`) and `/commandes/:id/modifier` use the same `ComposerComponent`. The client picks a day, then adds meals per slot; **no limit per slot** (two lunches the same day is fine), the same meal twice becomes quantity 2. The only cap is the budget: a meal that doesn't fit is disabled.
- Rules live in `PlanSemaineService` (`erreurs` computed): at least one meal, total ≤ budget, every meal fits the diet and has no excluded allergen. Prices are summed in millimes (integers). An existing order that conflicts with a newly excluded allergen can't be saved until fixed.
- Orders (`Commande`): statuses `validee` → (`livree` later, by the back office) or `annulee`. Only `validee` orders can be changed or cancelled; only `annulee` orders can be deleted. This replaces the plan's "draft-only edits": the client can change a placed order until delivery. The week ordered is next Monday to Sunday.
- `/commandes/:id`: read-only view (per day: meals, quantities, prices, kcal and carbs).
- Meals can be added to the week from three places: the composer, the catalogue cards and the meal page. Catalogue and meal page open the `ajout-semaine` dialog (native `<dialog>`, pick the day, and the slot if the dish has several). All three call `PlanSemaineService.ajouter()`, which returns `{ ok }` or `{ ok: false, raison }` and is the single place the rules are checked. The result shows in the `toast` component with a "Voir ma semaine" link.
- The week in progress is saved in `localStorage` (`hfa.brouillon`), so it survives navigation and reloads. A saved copy of an order that can no longer change is dropped on load.
- Composer meal names link to the meal page with `?depuis=composer&jour=N&creneau=X`: the meal page then shows "Retour à ma semaine" (back to `/composer?jour=N`) and the day picker starts on that day.
- `PlanSemaineService.lienSemaine` is where "Ma semaine" links go: `/composer`, or `/commandes/:id/modifier` while an order is being changed.

### Disliked ingredients (decided 2026-12-03)

- In `/espace`, under the allergens, "Ingrédients que vous n'aimez pas": the `aliments-picker` child component (`@Input` groups + selection, `@Output selectionChange`) shows ~100 basic foods grouped in 9 families (collapsible `<details>`), a search box (ignores case and accents) and the chosen foods as removable chips. Stored as ids in `Profil.alimentsExclus` (one `FormControl<string[]>`, not one control per checkbox). Old saved profiles without the field still load (merged over defaults).
- The ~100 dislike entries are **families** (`FamilleAliment`, e.g. "Pain" covers barley, wholemeal and pita bread), a fixed list in `AlimentService` (reference data, like the diets in `RegimeService`); profiles store family ids. Since 2026-12-04 matching is exact: a meal contains a family if one of its ingredients' foods lists it in `familles` (the old keyword matching on free text was removed; the conversion checked that no meal lost a family). **When a new food is added to `aliments.json`, give it its families.** "Noix de coco" and "Fromage râpé" match no food today.
- Effect: `PlatService.adaptes(regime, allergenes, alimentsExclus)` drops those meals, so they disappear from the catalogue (with a "N plats masqués selon vos exclusions" line), the composer and the meal page's add button; `PlanSemaineService.ajouter()` refuses them. The meal page shows a notice naming the disliked foods. Unlike allergens (health), a disliked food does **not** block saving an existing order that already contains it: it is a taste preference.

### Admin meal management (decided 2026-12-03, plan task 5.4, front only; ingredients reworked 2026-12-04)

- `/admin/plats` lists every meal (search on name, cuisine or diet) with Voir / Modifier / Supprimer and "+ Ajouter un plat". `/admin/plats/nouveau` and `/admin/plats/:id/modifier` share `AdminPlatFormComponent` (admin URLs use the id; public URLs keep the slug). Reached from the footer link "Espace administrateur". Protected by `adminGuard` since 2026-12-09 (see Login below).
- `PlatService` owns the CRUD through the API (`creer`, `modifier`, `supprimer` return Observables and update the `plats` signal with the answer), plus `nomDisponible` and `peutSupprimer`. The old localStorage copy (`hfa.plats`) and the "Rétablir le catalogue d'origine" button were removed on 2026-12-04 (re-run the seed on an empty database instead). Before that:  Once the admin changes anything, the whole catalogue is saved in `localStorage` (`hfa.plats`) and read from there instead of `plats.json`; "Rétablir le catalogue d'origine" clears it. With the API, these methods become `POST/PUT/DELETE /api/plats`.
- Rules: the slug is generated from the name at creation and **never changes** (it is the public URL); names are unique ignoring case, accents and œ/æ; a meal in a `validee` order can't be deleted; orders keep their `prixUnitaire`, so a price change only affects new orders.
- Reactive form with checkbox `FormArray`s (créneaux, régimes, allergènes) and growable `FormArray`s: ingredient lines (`FormGroup` of food `<select>` grouped by category with `<optgroup>`, grams, display name pre-filled from the food, optional measure, role) and atouts. Nutrition is a read-only live preview (`toSignal` on the lines + `AlimentService.calculer`), with the sum of the ingredients' grams as a hint for the portion weight. Custom validators: `auMoinsUnValidator` (at least one box ticked), `nomUniqueValidator` and `nutrimentsValidator` (both take a function, so they stay service-free), `rolesUniquesValidator`. On an invalid submit, every error shows and focus moves to the first wrong field. Allergens are still ticked by hand (deriving them from the foods is a possible next step).

### Admin food management (decided 2026-12-04, front only)

- `/admin/aliments` lists every food (search on name, filter by category, kcal and P/G/L per 100 g, "dans N plats") with Modifier / Supprimer and "+ Ajouter un aliment"; reached from "Gérer les aliments" on `/admin/plats` and from a link in the meal form's ingredient hint. `/admin/aliments/nouveau` and `/admin/aliments/:id/modifier` share `AdminAlimentFormComponent`: name, category, dislike families (reuses the `aliments-picker` child), 7 macros and 8 micros per 100 g. Lazy-loaded. Protected by `adminGuard`.
- `AlimentService` owns the list through the API (`creer`, `modifier`, `supprimer` as Observables, `nomDisponible`); the old `hfa.aliments` copy is cleared on start-up. The id is a slug made from the name at creation and **never changes** (recipes point to it); names are unique ignoring case and accents (`nomUniqueValidator`).
- Pages save and delete through `PlatService.enregistrerAliment` / `supprimerAliment`, because meals store their calculated nutrition: the **API** recalculates every meal that uses a changed food; `PlatService` then reloads the catalogue. A food used in a recipe can't be deleted (409, also a `RESTRICT` foreign key). Orders are not affected (they keep their prices and store no nutrition).
- `pour100gValidator` (group validator on the macros): sugars ≤ carbs, saturated ≤ fat, protein + carbs + fibre + fat ≤ 100 g.
- Known limit: Angular reuses the form page when going straight from one food's edit URL to another's (only possible by typing the URL or with back/forward); the list → Modifier path always rebuilds it. Same for the meal and patient forms.

### Nutritionist space (decided 2026-12-03; on the API with accounts since 2026-12-09, see "Accounts and dietitian follow-up")

- A nutritionist follows **patients** and composes their weekly meal plans. Reached from the footer link "Espace Diététicien" and the homepage pro banner. Protected by `nutritionnisteGuard` since 2026-12-09. The 4 pages are lazy-loaded (`loadComponent`), which also keeps the initial bundle under the 500 kB budget.
- Routes: `/nutritionniste` (patient list, search), `/nutritionniste/patients/:id/prise-en-charge` and `/nutritionniste/patients/:id/modifier` (`PatientFormComponent`; `/patients/nouveau` was removed on 2026-12-09), `/nutritionniste/patients/:id` (patient file + their plans), `/nutritionniste/patients/:id/programmes/nouveau` and `…/programmes/:programmeId` (`ProgrammeComposerComponent`).
- `Patient` (`patient.model.ts`): first/last name, sex, age, height (cm), weight (kg), activity level, `regimes` (one or more of the 5 diets: a meal must suit **all** of them, e.g. diabète type 2 + ménopause), free-text notes (other conditions, treatments), allergens, disliked foods (same `aliments-picker`), and daily `objectifs` (kcal, protein, carbs, fat in g). Stored in `hfa.patients` by `PatientService` (CRUD; deleting a patient deletes their plans).
- Targets: the nutritionist decides. "Proposer selon le profil" fills them from `NutritionService.proposerObjectifs`: Mifflin-St Jeor × activity factor (1.2 / 1.375 / 1.55 / 1.725), +300 kcal in pregnancy, −15 % if BMI ≥ 25 outside pregnancy (floor 1200 kcal women / 1500 men), protein 1.2 g/kg (weight capped at BMI 25), carbs 40 % of energy with diabetes and 45 % otherwise, fat = the rest. `objectifsValidator` (group validator) refuses targets where 4·P + 4·G + 9·L is more than 10 % away from the kcal typed. The form shows BMI and the % of energy of each macro live.
- **Adjustable portions**: only the meal's **main protein** and **main carb** can change per patient: the ingredients with `role: 'proteine'` / `'glucide'` (33 / 35 meals; snacks and a few others are fixed portions). `PortionService.composant(plat, role)` builds the `ComposantAjustable` (name, standard grams, per-100 g macros of its food); it is not stored. `PortionService` keeps amounts between half and double the standard (step 5 g under 60 g, else 10 g) and recomputes a meal's kcal/P/G/L as base + (grams − standard)/100 × per-100 g values; other macros (fibres, sugars, saturated fat) and the price are not recomputed. The admin form sets them with the "Rôle" column of each ingredient line; `rolesUniquesValidator` allows at most one of each.
- `Programme` (`programme.model.ts`, stored in `hfa.programmes` by `ProgrammeService`, CRUD): one per patient **and week** (next 4 Mondays offered; taken weeks are disabled). Lines are `{ jour, creneau, platId, proteine, glucide }` (grams, null when not adjustable); a meal appears at most once per slot and day (more food = bigger portions, not quantity 2). No budget or price check for nutritionist plans (open question).
- Rules live in `PlanPatientService` (the week being composed, not saved in localStorage): candidates = `PlatService.adaptesA(regimes, allergenes, alimentsExclus)`; `erreurs` (blocking): no meal, week already planned, a meal not suiting every diet, a patient allergen (e.g. allergy added after the plan was saved); `avertissements` (not blocking): days outside ±10 % of any target, empty days, a disliked food. A day is "dans les objectifs" when kcal, P, G and L are all within ±10 %.
- Composer tools: per-line − / + steppers (`portion-stepper` child), per-day gauges (`objectifs-jauges` child), "Ajuster les portions du jour" (solves a 2×2 linear system so day protein and carbs hit the targets, one scale factor for all main proteins and one for all main carbs, because legumes bring both; then rounds and clamps, so it is close, not exact; fat isn't adjusted), "Portions standard", and "Copier cette journée vers" another day or all other days.
- Since 2026-12-09 a patient **is** a client account that asked for follow-up; the file (measurements, diets, targets) is `dossier_patient` on the API. The "stored in `hfa.patients` / `hfa.programmes`" lines above are history. Autonomous clients still have no calorie/macro targets.

### Accounts and dietitian follow-up (decided 2026-12-09)

- **Two kinds of sign-up** on `/inscription` (`InscriptionComponent`, lazy; `?type=nutritionniste` opens the dietitian form, used by the homepage pro banner): **patient** (role `client`, active at once, logged in right after and sent to `/espace`; optional "Je souhaite être suivi·e par un Diététicien") and **dietitian** (role `nutritionniste`, phone and professional number required, status `en_attente` until an admin validates; the page then shows "Demande envoyée"). The homepage plans' "Choisir" buttons (2026-12-11) open `/inscription?formule=<id>`; a plan with `suiviDieteticien: true` (Équilibré) adds `suivi=1`, which pre-ticks the follow-up box. Group validator `motsDePasseIdentiquesValidator` checks the confirmation. Account statuses: `actif`, `en_attente`, `refuse`; login answers 403 with a French message for the last two.
- **Admin validation**: `/admin/nutritionnistes` (`AdminNutritionnistesComponent`, `NutritionnisteService`, link from `/admin/plats`), filter chips (en attente / validées / refusées / toutes), Valider, Refuser or "Retirer la validation". Refusing a validated dietitian ends the follow-up of her patients.
- **Two ways to be a patient** (user's decision): either the patient composes their own weeks (composer, budget, as before), or they ask for follow-up. Dietitians see **only patients who asked** ("Demandes de suivi" on `/nutritionniste`) and take one in charge **manually** by filling in their file (`/nutritionniste/patients/:id/prise-en-charge`, same `PatientFormComponent` as "Modifier le dossier"; the name is the patient's account, read-only). First come first served (409 if already taken). A followed patient can't compose or order (composer guarded by `patientAutonomeGuard`, `PlanSemaineService.ajouter` refuses, API 403); `/espace` shows "Vous êtes suivi·e par …" and hides the profile form.
- **The dietitian's plan is the order** (user's decision): saving a week in `ProgrammeComposerComponent` creates a `Commande` for the patient with `nutritionniste_id`, no budget (`budget` null), the file's diets and allergens, and per-line `proteine`/`glucide` grams. The patient sees it read-only (`/commandes/:id` shows "Semaine composée par votre Diététicien" and the portions); only the dietitian can change it while `validee`, or delete it before delivery. One order per patient and week, whoever placed it.
- **Ending a follow-up** ("Arrêter le suivi" by the dietitian, or by the patient in `/espace`, or an admin refusing the dietitian) cancels the dietitian's weeks not delivered yet. Stopped by the dietitian: the patient goes back to the requests. Stopped by the patient: the request is withdrawn too.
- Front: `PatientService` (requests + patients, flattened account + file; loaded when a dietitian logs in) and `ProgrammeService` (per-patient weeks and taken Mondays) use `/api/patients`; the old `hfa.patients` / `hfa.programmes` copies are cleared. "Nouveau patient" and "Supprimer le patient" are gone (patients are accounts). `CommandeService` uses `/api/commandes` (ordering needs a login; `hfa.commandes` cleared); `estModifiable` = `validee` and not composed by a dietitian.
- Guards: `connecteGuard` (composer, orders), `patientAutonomeGuard` (composer: a client not followed), `nutritionnisteGuard` (every `/nutritionniste` route, `?role=nutritionniste` notice on `/connexion`), `adminGuard`, `espacePatientGuard` (on `/espace`, 2026-12-11: sends an admin to `/admin/plats` and a dietitian to `/nutritionniste` instead of the patients-only notice). After login each role lands on its home: admin `/admin/plats`, dietitian `/nutritionniste`, client `/espace`; the header's "Mon espace" follows the role (admin → `/admin/plats` since 2026-12-11).
- Demo accounts (seed, from `.env`): admin, autonomous client, `PATIENT_…` (asked for follow-up) and `NUTRITIONNISTE_…` (validated, "Nadia Trabelsi"). `docker-compose.yml` passes the four pairs to the API.
- Checked in the browser on 2026-12-09 against the Docker stack: patient sign-up with follow-up (errors, focus, password mismatch, auto-login), dietitian sign-up (required fields, pending message, login 403), admin validation, dietitian login → requests, take in charge with "Proposer", compose + "Ajuster" + copy to all days + save (= order), reopen with portions kept, patient sees the read-only week and is sent from `/composer` to `/espace`, patient stops the follow-up (week cancelled), then composes and orders through the API and reopens the order for editing; `/inscription` at 375 px. Not tested in the browser: the dietitian's "Arrêter le suivi" and an admin refusal (covered by pytest).

### Dietitian account (decided 2026-12-11)

- `/nutritionniste` starts with an identity card ("Connecté en tant que <prénom nom>, diététicien", e-mail, phone, professional number) read from `AuthService.utilisateur`, with "Modifier mon compte" → `/nutritionniste/compte` (`MonCompteComponent`, lazy, `nutritionnisteGuard`).
- The form changes first name, last name, e-mail, phone (required for a dietitian), office address and, optionally, the password (new + confirmation, `motsDePasseIdentiquesValidator` reused). The professional number is read-only (checked by the admin). The **current password is required for every change** (protects an open session). After saving: `/nutritionniste?ok=compte` with "Votre compte est enregistré."; the session signal is updated, so the card shows the new values at once.
- API: `PUT /api/auth/moi` (`CompteModifIn`, `services/utilisateurs.modifier_compte`): 403 wrong current password, 409 e-mail taken, 422 phone missing for a dietitian or new password under 8 characters; role, status and professional number never change there; the token stays valid (it holds the id). Open to any role, but only the dietitian space has a page for it. 6 tests in `tests/test_compte.py` (67 pytest pass). Checked in the browser on 2026-12-11 with a temporary dietitian (deleted afterwards): card, empty submit → focus on current password, wrong password → alert, save → card updated, page at 375 px.

### Dietitians manage meals and foods (decided 2026-12-10)

- The admin meal and food pages are **reused** in the dietitian space: `/nutritionniste/plats`, `/nutritionniste/plats/nouveau`, `/nutritionniste/plats/:id/modifier`, `/nutritionniste/aliments`, `/nutritionniste/aliments/nouveau`, `/nutritionniste/aliments/:id/modifier` (same 4 components, `nutritionnisteGuard`). The route's `data: { base: '/nutritionniste' }` tells the page which space it is in: its links, the redirect after saving, and the eyebrow ("Espace Diététicien" instead of "Administration"). Reached from "Gérer les plats" / "Gérer les aliments" on `/nutritionniste`. The "Diététiciens" button is shown only to admins.
- **Ownership (user's decision)**: `plat.auteur_id` and `aliment.auteur_id` (FK to `utilisateur`, ON DELETE SET NULL, migration `5b8e2c4f7a19`). NULL = house catalogue / base foods. A dietitian sees every meal and food, creates new ones (she becomes the author), and changes or deletes **only hers**; an admin manages everything, and the author is kept when an admin edits. Extra rule: a dietitian can change her own food only while every meal using it is hers too, because changing a food recalculates those meals. The API enforces it (`GestionnaireCatalogue` dependency = admin or dietitian, then `peut_gerer` in `services/plats.py`, 403 `Interdit` with a French message); the front only hides the buttons (`AuthService.peutGerer`, same rule) and shows a notice instead of the form on a typed URL.
- **The author's name is shown**: the API returns `auteur: { id, prenom, nom } | null` (`AuteurOut`); the meal page says "Recette proposée par <prénom nom>, Diététicien", the catalogue card adds "· par <prénom nom>, Diététicien" next to the cuisine, the management lists show "Par … , Diététicien" or "Catalogue Healthy4all", and the food list "ajouté par …". The dietitian's meal list has "Tous les plats / Mes plats (N)" chips.
- 61 pytest tests (7 in `tests/test_catalogue_dieteticiennes.py`) pass on SQLite and PostgreSQL; migration applied to the Docker database (downgrade/upgrade checked). Checked in the browser on 2026-12-10 as the demo dietitian: list (51 meals, none editable, author line), create via the API with her token (author returned), edit of a house meal refused (403 + notice instead of the form), edit and save of her own meal back to `/nutritionniste/plats`, meal page and card at 375 px, food list (no editable base food), delete of her meal. Not run in the browser: creating a meal through the form, and a dietitian's own food.

### Login (decided 2026-12-09, plan task 5.3, front)

- `/connexion` (`ConnexionComponent`, lazy-loaded): reactive form (e-mail with `Validators.email`, password with a Afficher/Masquer toggle button using `aria-pressed`), errors next to the fields, focus on the first wrong field, the API's message ("E-mail ou mot de passe incorrect.") in a `role="alert"` notice, password cleared after a failure. After login: back to `?retour=` if it is an internal path (starts with one `/`) and, for `/admin…`, only if the user is an admin; otherwise `/admin/plats` for an admin and `/espace` for a client. Notices for `?expiree=1` (session ran out) and `?role=admin` (a logged-in client tried an admin page). A logged-in user sees who they are, a link to their space and "Se déconnecter". Sign-up is on `/inscription` since 2026-12-09 (see "Accounts and dietitian follow-up").
- `AuthService` (`services/auth.service.ts`): the session (`{ jeton, expireLe, utilisateur }`, `models/auth.model.ts`) is a signal saved in `localStorage` as `hfa.session` (survives reloads; dropped on load once expired); computed `utilisateur`, `connecte`, `estAdmin`; `connexion(email, motDePasse)` posts the OAuth2 form the API expects as a **string** built with `URLSearchParams` (casseInterceptor only converts objects, and `URLSearchParams` encodes `+`/`&` correctly, unlike `HttpParams`); `deconnexion()`; `jetonValide()` returns the token or null and clears an expired session.
- `jetonInterceptor` (registered **last**, after `casseInterceptor` and `erreurApiInterceptor`, so it sees the raw `HttpErrorResponse`): adds `Authorization: Bearer …` only to calls to `environment.apiUrl`; on a 401 to a request that carried a token, clears the session and goes to `/connexion?retour=<page>&expiree=1`. A 401 without a token (wrong password) is left to the page.
- `adminGuard` (`guards/admin.guard.ts`): valid token and role `admin`, else `/connexion?retour=<url>` (+ `role=admin` if logged in as a client). It only hides pages; the API checks the token on every write.
- Header: "Se connecter" or "Se déconnecter" next to "Mon espace"; the mobile menu also shows the name and, for admins, "Administration". Logging out from an `/admin` page goes to `/`.
- Checked in the browser on 2026-12-09 (development build against the local API): guard redirect with `retour`, empty-submit errors and focus, wrong password, client login → `/espace` with session saved, client on `/admin/plats` → admin notice, logout, admin login → `/admin/plats`, token sent (CORS preflight on API calls), expired session dropped and redirected, header without overflow at 1181/1280/1440 px, mobile menu at 375 px. Not tested live: the 401-with-token redirect (no protected GET exists yet; it will show once orders use the API).

### Meal data rules

- **Herbs and spices use the European carbohydrate convention (fixed 2026-12-04)**: their carbs were US "total" values that include fibre; the API's rule protein + carbs + fibre + fat ≤ 100 g caught it on thyme (117 g). Carbs = US total − fibre for the 18 herbs and spices; 27 meals moved by a few tenths of a gram. **Other foods (legumes, cooked grains…) may still mix conventions**: checking all values against Ciqual matters for carb counting (diabetes).
- **Healthy only (decided 2026-12-03)**: no fried food, no fatty stews (mloukhia removed). **The 5 g saturated fat per portion ceiling was removed on 2026-12-10 (user's decision)**: `SATURES_MAX`, `nutrimentsValidator` and the API checks (meal create/edit, food change) are gone; saturated fat is still calculated and shown, and `pour100gValidator` / the API still require saturated ≤ fat per 100 g. The recipes adapted for the old ceiling stay as they are: tajine without cheese, souvlaki with half the feta and 40 g of tzatziki, curry with yoghurt instead of coconut milk, bowl quinoa-feta with 20 g of feta, ricotta toast without olive oil.

- Pregnancy-safe rules applied to the data: eggs cooked through (no raw-egg mousses), pasteurised or aged hard cheese only, fish and seafood always cooked (poke uses cooked salmon), low-mercury fish, no liver.

## Course requirements (from the énoncé, all mandatory unless marked bonus)

### Angular
- [x] Reusable components communicating with `@Input` / `@Output` (`regime-picker`, `plat-card`, `aliments-picker`, `portion-stepper`, `objectifs-jauges`)
- [x] Structural directives (`*ngIf`, `*ngFor`, see template rules) **and at least one custom pipe** (`PrixPipe`, `RegimeNomPipe`)
- [x] Business logic and data access in services, via dependency injection (`PlatService`, `RegimeService`)
- [x] Routing with navigation **and route parameters** (`/plats/:slug`, `/commandes/:id`, `/admin/plats/:id/modifier`, `/nutritionniste/patients/:id/programmes/:programmeId`, plus `?regime=` query param; lazy-loaded nutritionist routes)
- [x] Reactive forms with validation, **including a custom validator** (profile form in `espace`, `budgetValidator`; admin meal form with `auMoinsUnValidator`, `nomUniqueValidator`, `rolesUniquesValidator`; patient form with `objectifsValidator`; food form with `pour100gValidator`)
- [x] `HttpClient` consuming our own REST API with **full CRUD** (since 2026-12-04 for meals and foods: `PlatService`, `AlimentService`; since 2026-12-09 also orders, patients and dietitian weeks: `CommandeService`, `PatientService`, `ProgrammeService`, `NutritionnisteService`; only the client's profile and the week in progress stay in localStorage)
- [x] State management with services **and Signals** (diet, profile, catalogue, week plan, orders, patients and patient plans are all signals in services)
- [x] Unit tests for **at least one service and one component** (2026-12-10, 32 Vitest tests in 8 files, all passing: `NutritionService` (pure rules, values worked out by hand), `AuthService` (`HttpTestingController`; URLs built from `environment.apiUrl` because `ng test` uses the development environment), `InscriptionComponent` (reactive form, `AuthService` replaced by a `vi.fn()` double), `PortionStepperComponent` (`@Input`/`@Output`), `PrixPipe`, `budgetValidator`, `motsDePasseIdentiquesValidator`, plus `app.spec.ts`. `ng test` is blocked on Windows, so they run in Docker from the repo root: `docker run --rm -v "${PWD}/frontend:/app" -v hfa-test-node-modules:/app/node_modules -w /app node:22-alpine sh -c "npm ci && npx ng test --watch=false"` (the named volume keeps the Linux `node_modules`; from Git Bash add `MSYS_NO_PATHCONV=1`). A spec that builds `TestBed` itself calls `TestBed.resetTestingModule()` first.)
- [x] Bonus: guards (auth / roles) (`adminGuard` on every `/admin/*` route, `nutritionnisteGuard` on `/nutritionniste/*`, `connecteGuard` + `patientAutonomeGuard` + `profilCompletGuard` on the composer, since 2026-12-09)
- [x] Bonus: interceptors (`casseInterceptor` camelCase ↔ snake_case, `erreurApiInterceptor` central error messages, `jetonInterceptor` adds the JWT and handles an expired one)

### REST API
- [x] Our own API, documented with OpenAPI, Swagger UI served at `/swagger` (FastAPI, `backend/`)
- [x] Every endpoint documented: description, parameters, request body, response codes (keep doing it for each new router)
- [x] At least **2 entities with full CRUD** (`Plat`, `Aliment`, `Commande`, with PostgreSQL; meals and foods also by dietitians, on their own items, since 2026-12-10)
- [x] Swagger UI screenshot in the root `README.md` (`docs/swagger-ui.png`, taken 2026-12-09 from the Docker stack with headless Edge at 1280 px; retake it when routes change)

### Docker
- [x] Whole project starts with **one command**: `docker compose up --build` (verified 2026-12-09 with Docker Desktop 29.10 / Compose v5.8: both images build, the API container runs both migrations and the seed (131 foods, 51 meals, the demo accounts (4 since 2026-12-09), demo order), the app on :4200 reaches the API through Nginx's `/api/` proxy, admin login and an admin write with the token work, a write without token gets 401, and a restart re-runs the seed without adding anything). A `.env` copied before 2026-12-09 lacks `POSTGRES_DB/USER/PASSWORD`: Compose then stops with "Copiez .env.example en .env"; add them with the same values as `DATABASE_URL`.
- [x] Dev mode with hot reload (2026-12-10): `docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build`. `frontend/Dockerfile` has a first stage `dev` (`ng serve`, `--poll 1000` because file events from Windows folders don't reach containers) used by `target: dev`; the default (last) stage stays Nginx. The API gets `./backend` mounted and `uvicorn --reload` with `WATCHFILES_FORCE_POLLING=true`. An anonymous volume keeps the image's Linux `node_modules`.
- [x] `frontend/Dockerfile`: multi-stage, Node build then Nginx (`node:22-alpine` → `nginxinc/nginx-unprivileged`, `frontend/nginx.conf`: SPA fallback, `/api/` proxied to `api:5000`). Written and built 2026-12-09
- [x] `backend/Dockerfile` (`python:3.12-slim`, non-root user `api`, runs `alembic upgrade head && python seed.py && uvicorn` on port 5000). Written and built 2026-12-09
- [x] `docker-compose.yml` orchestrating frontend (4200→8080), API (5000, healthcheck on `/api/sante`), database (`postgres:16-alpine`, volume `db-data`, healthcheck, host port **5433** because the Windows PostgreSQL uses 5432) and Adminer (`127.0.0.1:8080`). The API mounts `./frontend/public/data` at `/frontend/public/data` for `seed.py`. Run 2026-12-09
- [x] `.dockerignore` files (`frontend/`, `backend/`)
- [x] `.env.example` committed; **no secrets in the repo** (`.env` is git-ignored). Compose fails fast with a message if `.env` is missing
- [x] README lists prerequisites, the launch command and access URLs (incl. Adminer and the demo accounts)

### GitHub
- [x] Repo inside the course organisation: decided 2026-12-02, it is **`Developpement-Web-IGL3/bentekaya-emna-healthy-for-all`** (the `origin` remote), not `Angluar-ICE4`. Teacher added as collaborator: still to check.
- [ ] GitHub Project "Suivi du projet - Healthy4all" with columns 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé, owned by the `Developpement-Web-IGL3` org. The user creates it by hand from [docs/github/kanban-manuel.md](docs/github/kanban-manuel.md) (project setup, labels, milestones, the 38 Issue texts with their starting column). [docs/github/creer-kanban.ps1](docs/github/creer-kanban.ps1) automates the same thing with `gh` if ever wanted.
- [ ] Every task is an Issue (assignee, description, due date, status)
- [ ] One branch per feature, merged through Pull Requests
- [ ] Regular commits with clear messages, spread over the semester (no big last-minute commit)

### Deliverables
- [x] App running with `docker compose up --build`
- [x] PDF report: `rapport/rapport.pdf` (28 pages, French; section 4.5 explains why and where Signals are used), written 2026-12-10 as `rapport/rapport.html` and printed with headless Edge; screenshots in `rapport/images/` (puppeteer-core driving headless Edge against the Docker stack). Cover filled on 2026-12-11 (FST, supervisor M. Slim Kassis); GitHub Project screenshot is figure 16 in part 9.2 (`rapport/images/github-project.png`), no link (user's choice); 29 pages
- [x] Presentation: `presentation/soutenance-healthy-for-all.pptx` (18 slides incl. one on Signals and one on the shared catalogue, French, speaker notes on each, built 2026-12-10 with pptxgenjs; Cambria/Calibri in the app's greens and terracotta) + PDF copy
- [ ] Complete, up-to-date repo (commit and PR of `feature/tests-rapport-presentation`) · individual defence with demo

## Repository layout (required by the course, in place since 2026-12-02)

```
healthy-for-all/                 (repo root)
├── README.md
├── docker-compose.yml
├── .env.example
├── frontend/      Angular app + Dockerfile + nginx.conf + .dockerignore
├── backend/       REST API + Dockerfile + .dockerignore
├── docs/          plan, specs, mockups, Swagger screenshot
├── rapport/       PDF report
└── presentation/  slides
```

- Angular files (`package.json`, `angular.json`, `src/`…) live in `frontend/`. Paths in the Angular sections below are relative to `frontend/`.
- Repo-wide config stays at the root: `.gitignore`, `.editorconfig`, `.vscode/` (tasks run with `"path": "frontend"`), `CLAUDE.md`, `README.md`.
- `.claude/launch.json` (preview servers) is committed, but its `dist-static` entry points to a machine-specific temp script (a ~10-line Node static server with SPA fallback, recreated in the session scratchpad when missing); don't rely on it elsewhere.

## Backend (decided 2026-12-02: FastAPI)

Stack: **Python (3.14 locally; the planned Docker image says 3.12, to align), FastAPI, SQLModel** (ORM + Pydantic models), **Alembic** (migrations), **PostgreSQL 16**, PyJWT (tokens), pwdlib with Argon2 (password hashing), pytest. Served by `uvicorn` on port 5000 in its container.

```
backend/
  app/
    main.py        FastAPI app: docs_url="/swagger", CORS, routers mounted under /api
    config.py      settings read from environment variables (pydantic-settings)
    database.py    engine + session dependency
    security.py    JWT creation/verification, password hashing, role dependencies
    models/        SQLModel tables (database): plat.py, commande.py, utilisateur.py
    schemas/       Pydantic request/response models: PlatCreate, PlatUpdate, PlatOut…
    routers/       one router per resource: plats.py, commandes.py, auth.py, regimes.py
    services/      business logic (budget and diet-rule checks), no HTTP code here
  alembic/         migrations
  seed.py          demo data (Tunisian dishes, an admin and a client account)
  tests/           pytest
  pyproject.toml   pytest settings only
  requirements.txt · Dockerfile · .dockerignore
```

Initialised 2026-12-04 (plan task 1.1, committed and merged as `effdcf2` on the `github` remote): `.venv` (git-ignored), `requirements.txt` = full `pip freeze` with a header comment, `config.py` (`Parametres` via pydantic-settings, read from `../.env` then `.env`; `CORS_ORIGINES` as a JSON list, default `["http://localhost:4200"]`), `main.py` (`creer_application()`: title/description/version, `docs_url="/swagger"`, Swagger tags with descriptions, CORS limited to the configured origins and GET/POST/PUT/DELETE, all routers under an `/api` `APIRouter`), `GET /api/sante` (`routers/sante.py`, `schemas/sante.py` `SanteOut`), 4 pytest tests (health, Swagger + OpenAPI path, CORS allowed and refused). Root `.env.example` lists `CORS_ORIGINES` and, commented, the variables of tasks 1.2 and 1.4.

- **Always run tools as `python -m …`** (`pip`, `fastapi`, `pytest`, `alembic`): Smart App Control blocks the `.exe` launchers pip creates, not `python.exe`. Compiled packages (pydantic-core, argon2, psycopg) load fine.
- **`opentelemetry-*` pinned at 1.45.3**: FastAPI 0.165.1 (latest) requires `opentelemetry-api>=1.44` but 1.46.0 changed `get_logger`'s signature, so every request failed with a `TypeError`. Re-check before upgrading.
- **Database (tasks 1.2, 1.3, 1.3b, 2026-12-04)**: tables `aliment`, `plat`, `plat_ingredient` (`app/models/`), migration `alembic/versions/f2c0faf1e941_aliments_et_plats.py`. Lists (créneaux, régimes, allergènes, atouts, familles) and nested values (`pour100g`, a meal's calculated `macros`/`micros`) are JSON columns: always read and written whole, and portable between PostgreSQL and the SQLite used by tests. Recipe lines are a real table with foreign keys (`plat_id` ON DELETE CASCADE, `aliment_id` ON DELETE RESTRICT). `prix` is `Numeric(8, 3)` (millimes). `DATABASE_URL` has no default (it holds a password): `.env` at the root, copied from `.env.example`; Alembic's `env.py` reads it from the settings too.
- Services raise `Introuvable` (404), `Conflit` (409), `Invalide` (422) from `services/erreurs.py`; one exception handler in `main.py` turns them into `{"detail": "…"}`. `services/nutrition.py` repeats Angular's calculation exactly, including rounding half up (`math.floor(x + 0.5)`, not Python's `round()`), and `tests/test_seed.py` checks that all 51 meals give the same values as `plats.json`. Meal ids from `plats.json` are kept by the seed (orders in browsers point to them); the PostgreSQL id sequence is moved past them.
- API JSON is snake_case (`graisses_saturees`, `aliment_id`); Angular's `casseInterceptor` converts keys both ways for calls to `environment.apiUrl`, so models stay camelCase. `environment.ts` (`/api`, for Nginx in Docker) and `environment.development.ts` (`http://localhost:5000/api`, via `fileReplacements`): build with `--configuration development` to use a local API.
- **Connected to PostgreSQL 16 on 2026-12-04** (Windows install, service `postgresql-x64-16`, port 5432): user `healthy` and database `healthy_for_all` made by `backend/creer-base.sql` (run as `postgres`, whose password stays with the user; the script resets `healthy` to the `.env.example` dev password), migration applied, seed loaded (131 foods, 51 meals, 319 recipe lines, no difference with `plats.json`). The local `.env` also allows `http://localhost:4300` in `CORS_ORIGINES` for the static preview.
- **PostgreSQL can't compare `json` columns**: no `DISTINCT`, `GROUP BY` or `=` on rows holding them (SQLite accepts it, so SQLite tests miss it). `plats_utilisant` uses a subquery (`Plat.id.in_(select(PlatIngredient.plat_id)…)`) for that reason. Run the tests on PostgreSQL before merging backend changes: `TEST_DATABASE_URL=… python -m pytest` uses a throwaway `tests` schema.
- The `--reload` of the `api` preview didn't pick up file changes once; restart the API after editing `services/` if behaviour doesn't change.
- 25 pytest tests (SQLite in memory by default, or PostgreSQL with `TEST_DATABASE_URL`; catalogue seeded per test): seed and Angular parity, foods and meals CRUD, recalculation, saturated fat, name conflicts, unknown food, roles, slug kept.
- Run `fastapi dev` from `backend/`: from the repo root the reloader watches `frontend/node_modules` and the worker never starts. The `api` entry of `.claude/launch.json` uses `uvicorn --app-dir backend --reload-dir backend/app` for that reason.

Rules:
- **Auth and orders (tasks 1.4 and 1.5, 2026-12-09, branch `feature/api-commandes-auth` from `database-addition`)**: tables `utilisateur` (email unique, lower case; Argon2 hash via pwdlib; `role` `client`|`admin`), `commande` (`utilisateur_id`, `regime_id`, `budget`, `allergenes_exclus` JSON, `semaine_du` = next Monday, `statut` `validee`|`livree`|`annulee`, `total` Numeric(9,3), `cree_le`, `modifie_le`) and `ligne_commande` (`jour` 0–6, `creneau`, `plat_id` ON DELETE SET NULL, `nom_plat` and `prix_unitaire` copied at order time, `quantite`); migration `98b1045fbe3b`. `app/security.py`: JWT HS256 signed with `JWT_SECRET` (required, no default), 120 min; dependencies `UtilisateurCourant` (401) and `AdminCourant` (403); `OAuth2PasswordBearer(tokenUrl="/api/auth/connexion")` so Swagger's Authorize button works. Routes: `/api/auth/inscription` (always `client`), `/api/auth/connexion` (OAuth2 form, returns token + user), `/api/auth/moi`; `/api/commandes` CRUD + `POST /{id}/annulation` + `POST /{id}/livraison` (admin). **Writes on `/api/plats` and `/api/aliments` now need an admin token**: the Angular admin pages get 401 until login and a token interceptor exist in the front. Order rules in `services/commandes.py` (all problems listed at once in `erreurs`, status 422 like the other business rules): ≥ 1 meal, meal exists, served in that slot, fits the diet, no excluded allergen, server-computed total ≤ budget; same meal/day/slot merged; a modified order keeps the prices of meals already in it; someone else's order answers 404. Deleting a meal in a `validee` order → 409; otherwise its order lines keep name and price with `plat_id = NULL`. `ErreurMetier` gained an optional `erreurs` list (added to the body only when non-empty) and an `Interdit` (403) subclass. `seed.py` also creates the `ADMIN_…`/`CLIENT_…` accounts of `.env` and one demo order. 42 pytest tests pass on SQLite and on PostgreSQL (`TEST_DATABASE_URL`). Applied to the local database on 2026-12-09 (accounts and demo order n°1 created).
- Every endpoint is fully documented for Swagger: `summary`, docstring description, `Path`/`Query` parameter descriptions, `response_model`, `status_code`, and `responses={...}` for each error code it can return (400, 401, 403, 404, 422).
- Routers stay thin: they validate input via schemas, call a service, return a schema. Never return a database model directly.
- Business rules (budget, diet, draft-only edits) are enforced in `services/` on the server, even though the frontend checks them too.
- Field names in French, matching the Angular models (`nom`, `prix`, `creneaux`…), in snake_case on the API.
- Secrets (`DATABASE_URL`, `JWT_SECRET`) come from environment variables only; defaults for local Docker go in `.env.example`.

## Commands (Angular app, run from `frontend/`)

- `npm start`: dev server on http://localhost:4200
- `npm run build`: production build (fails if a component stylesheet is over 8 kB, warns over 4 kB)
- `npm test`: unit tests (Vitest)
- Locally, Windows Smart App Control blocks Rollup's native binary, so `ng serve` and `ng test` fail on this machine; `ng build` works. Run dev server and tests through Docker, or allow the file in Windows Security.

## Angular folder structure (required)

Flat, by kind. Do **not** use `core/`, `shared/` or `features/` folders.

```
src/app/
  components/    one folder per component: <name>/<name>.component.{ts,html,scss,spec.ts}
  models/        interfaces and types: <name>.model.ts
  services/      injectable services: <name>.service.ts (+ .spec.ts)
  pipes/         custom pipes: <name>.pipe.ts
  validators/    custom form validators: <name>.validator.ts
  guards/        route guards: <name>.guard.ts
  interceptors/  HTTP interceptors: <name>.interceptor.ts
  app.ts / app.html / app.routes.ts / app.config.ts
```

- Pages (routed components such as `home`) also live in `components/`.
- Class names carry the suffix: `HeaderComponent`, `RegimeService`, `PrixPipe`. Model files hold interfaces only (plus small constant maps tied to them).
- Data comes from services. Once the API exists, services call it with `HttpClient`; the API base URL comes from environment config, never hard-coded in a service.
- Shared state (selected profile, budget, weekly plan, logged-in user) lives in services as **Signals** (`signal`, `computed`); components read them, never duplicate them.
- Child components receive data with `@Input` and report user actions with `@Output`; only pages talk to services (pipes may inject a service for lookups, e.g. `RegimeNomPipe`).
- The app runs with `LOCALE_ID = 'fr'`: use the `number` pipe for decimals (2,5 not 2.5) and `PrixPipe` for prices (12,500 DT).
- Static data files go in `frontend/public/data/`. Styles used by several components go in `src/styles.scss`: `.ig`, `.sr-only`, `.page`, `.page-title`, `.panel`, `.notice*`, `.back`, `.statut`, and form primitives `.field`, `.input`, `.hint`, `.field-error`.

## Template rules (required)

- Use the structural directives `*ngIf` and `*ngFor` (import `NgIf` / `NgFor` from `@angular/common` in the component's `imports`). The course accepts either syntax; this project uses these.
- Do **not** use the built-in control flow blocks `@if`, `@for`, `@switch`.
- Add `trackBy` to `*ngFor` on lists that get re-filtered.
- Read signals in templates by calling them: `*ngIf="plan()"`.

## Styling

- Design tokens (colours, radii, fonts) and shared primitives (`.container`, `.section`, `.btn*`, `.chip`, `.eyebrow`) live in `src/styles.scss`. Reuse them instead of redefining per component.
- Fonts: Bricolage Grotesque (headings), Inter (body), loaded from Google Fonts in `src/index.html`.
- Tab icon (2026-12-10, replaces the Angular logo): `public/favicon.svg` is the header logo (white leaf on a #1d3b2c circle), with `favicon.ico` (16/32/48 px, made from it) as fallback and `apple-touch-icon.png` (180 px); `theme-color` #1d3b2c in `index.html`. No `--` inside an SVG comment: it makes the file invalid XML and the browser drops the icon.
- Every layout must work down to 375 px wide.
- The initial bundle was back under 500 kB on 2026-12-09 by lazy-loading the composer and the order page (475 kB).
- The header switches to the mobile menu below **1180 px** (was 1080 px; raised on 2026-12-09 because "Se connecter" / "Se déconnecter" joined "Mon espace"). The container is 1160 px wide, so the desktop header has no room for the user's name or an "Administration" link: those show in the mobile menu and on `/connexion` (admins also have the footer link).

## Accessibility (required)

- Text contrast at least 4.5:1 against its background. Check new colour tokens before adding them (`--ink-muted` was darkened to `#636e67` for this).
- No text smaller than 12px (`0.75rem`); descriptions and body copy at least 14px (`0.875rem`).
- Tap targets at least 44×44px on touch screens (`.btn` and `.chip` get `min-height: 44px` under `@media (pointer: coarse)`).
- Toggle chips (filters, profile picker) are `<button>`s with `aria-pressed`, inside a `role="group"` with an `aria-label`. Don't use `role="tab"` / `role="radio"` without the matching keyboard handling.
- Icon-only buttons need an `aria-label` that reflects their state (e.g. "Ouvrir le menu" / "Fermer le menu").
- Form fields have visible labels; validation errors appear next to the field.
- Keep `prefers-reduced-motion` support and visible focus outlines.

## Git workflow (required by the course)

- Never commit directly to `main`/`master`: one branch per feature (`feature/catalogue-plats`, `feature/auth`, `fix/...`), merged by Pull Request.
- Small, regular commits with clear messages. Each PR closes its Issue (`Closes #12`).
- Never commit `.env`, secrets, `node_modules/`, `dist/`.

## Academic integrity

- The student must be able to explain and justify every line at the defence. When writing code, Claude explains the choices made (why this pattern, what the alternative was) so they can be justified.
- External sources, libraries and AI assistance are cited in the README "Sources" section.

## Placeholders still to fill

`[PRIX]`, `[VOTRE ZONE]`, `[JOURS / CRÉNEAUX]`, `[ADRESSE]`, `[TÉLÉPHONE]`, `[EMAIL]` in `services/content.service.ts`, the hero and the footer.

## Working rules for Claude

- Keep this file updated with every alteration or decision agreed in conversation, and tick the requirement checkboxes as they are completed.
- Log each skill actually used in the "Skills used" section below (skill, date, what it was used for).

## Skills used

| Date | Skill | Used for |
|------|-------|----------|
| 2026-11-30 | `docker-skills:docker-build-strategies` | Planning the Dockerfile (multi-stage Node build + non-root nginx), `.dockerignore` and Compose setup. Written and run on 2026-12-09. |
| 2026-12-10 | `anthropic-skills:pdf` | Producing the PDF report (HTML printed by headless Edge rather than reportlab, for French typography and screenshots); pypdf and pypdfium2 to check pages. |
| 2026-12-10 | `anthropic-skills:pptx` | Building the defence deck with pptxgenjs as a structured deck (theme, layouts, sections, speaker notes), `validate.py`, visual QA with slides exported through PowerPoint. |
| 2026-12-02 | `ui-ux-pro-max:ui-ux-pro-max` | Accessibility review of the homepage (contrast, text size, touch targets, ARIA). Its search tool and data files are missing from the install, so only its built-in priority rules were applied. |
