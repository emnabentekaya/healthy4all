# Handoff · Healthy for All

Snapshot of where the project stands, for picking it up in a new session. Last updated **2026-12-03**.

Read these first: [CLAUDE.md](CLAUDE.md) (rules and course requirements, binding) and [docs/plan-execution.md](docs/plan-execution.md) (the full task plan, in French).

## The project in brief

Individual university project for the "Développement Angular" module. A therapeutic meal delivery app for Tunisia: someone on a strict diet (diabetes type 1 or 2, pregnancy, post-partum, menopause) picks a diet profile and a weekly budget, then composes a week of meals (breakfast, lunch, dinner, snack) from dishes compatible with their diet. The app checks diet rules and budget before the order.

The course requires: Angular app + our own REST API documented with Swagger UI + PostgreSQL, everything started with `docker compose up --build`, a GitHub Kanban with Issues, one branch and one Pull Request per feature, a PDF report and a presentation.

## Git state

| | |
|---|---|
| Remote | `origin` = `github.com/Developpement-Web-IGL3/bentekaya-emna-healthy-for-all`, the course organisation (confirmed 2026-12-02; `Angluar-ICE4` is not used). `master` there is at `78693ca` and includes the restructure |
| Current branch | `feature/catalogue-plats` (branched from `chore/structure-depot`), **uncommitted**: meal catalogue + CLAUDE.md/HANDOFF.md edits |
| Commits | `588cbb7` initial commit → `f91e774` home-page → `0ace142` structure-repo |
| `master` | Still at `f91e774`; `chore/structure-depot` is **not merged** and has **no Pull Request** yet |

## Done

- **Homepage** (Angular, French copy) built from the user's mockup: header with mobile menu, hero with a working diet-profile picker, 11 diet cards with category filter, "Comment ça marche", values band, pricing, healthcare-professional banner, footer. Data comes from `RegimeService` and `ContentService`.
- **Accessibility pass**: contrast ≥ 4.5:1 (three colours darkened), no text under 12px, 44px tap targets on touch screens, `aria-pressed` toggle chips, stateful menu-button label. Verified at 375px.
- **Repo restructured to the course layout**: Angular moved to `frontend/`; `backend/`, `docs/`, `rapport/`, `presentation/` created; root and frontend READMEs (root README already has a Sources section citing Claude Code); `.gitignore` rewritten for frontend + Python + `.env`; VS Code tasks run in `frontend/`.
- **Decisions recorded in CLAUDE.md**: folder structure, `*ngIf`/`*ngFor`, Signals for state, accessibility rules, Git workflow, academic-integrity rules, FastAPI backend stack and layout, skills-used log.
- **Meal catalogue (plan task 3.6, front only)**: 52 dishes (Tunisian, bowls, Lebanese/Greek/Mediterranean plates, Italian, Asian, Mexican, Indian, French, plus low-GI sweets for snacks), each with a `cuisine` label shown on the card and detail page, in `frontend/public/data/plats.json` for 5 diets (grossesse, post-partum, diabète type 1, diabète type 2, ménopause), with ingredients, macros, micros, GI, allergens, price. Pages `/plats` (diet picker → meals grouped by slot, slot filter, `?regime=` in the URL) and `/plats/:slug` (detail: nutrition table, carb portions for diabetics, micros, ingredients, "pourquoi ce plat", compatibility notice). New: `PlatService`, `PrixPipe`, `RegimeNomPipe`, `regime-picker` and `plat-card` child components; `RegimeService.selected` signal; "Diabète" split into type 1 / type 2 on the homepage; homepage copy reworded so the menu isn't presented as Tunisian-only; header uses router links and a "Nos plats" entry; hero button opens the catalogue for the chosen profile. Built and checked in the browser (desktop + 375px), no console errors.
- **Client space and weekly order (front only, no login, localStorage)**: `/espace` (reactive profile form: diet, budget with custom `budgetValidator`, allergens checkboxes; list of orders with consult / modify / cancel / delete), `/composer` (day tabs, 4 slots per day via the `creneau-repas` child, unlimited meals per slot within budget, live `budget-resume`, daily kcal/carbs, blocking errors), `/commandes/:id` (order detail) and `/commandes/:id/modifier`. Services: `StockageService`, `ProfilService`, `CommandeService` (CRUD), `PlanSemaineService` (rules). `profilCompletGuard` on the composer. Allergen meals hidden in the catalogue. Full flow tested in the browser (guard redirect, validation errors, budget cap, 2 lunches same day, create, modify, allergen conflict, cancel, delete, reload, 375px).
- **Add to week from anywhere**: "+ Ajouter à ma semaine" on catalogue cards and on the meal page opens a day-picker dialog (`ajout-semaine`), confirmation in a `toast`; floating "Ma semaine" pill in the catalogue. Composer meal names link to the meal page and back to the same day. Week in progress saved in localStorage. Tested in the browser (catalogue add, composer → meal → add → back, keyboard Enter/Esc, reload, 375px).
- **Offer narrowed to 5 diets**: untreated diets and the "Accompagnement" category removed from the data and the homepage ("5 régimes", hero, steps, values and meta description reworded; "Textures sécurisées" value replaced by "Allergènes maîtrisés").
- **Admin meal CRUD (plan task 5.4, front only, 2026-12-03)**: `/admin/plats` (list, search, delete, "Rétablir le catalogue d'origine"), `/admin/plats/nouveau` and `/admin/plats/:id/modifier` (one reactive form: info, slots, diets, allergens, ingredients and benefits as growable lists, macros and micros). `PlatService` gained `creer/modifier/supprimer/reinitialiser`, saving the catalogue in localStorage (`hfa.plats`) once changed. Three new custom validators. Footer link "Espace administrateur". Tested in the browser: empty submit errors + focus, duplicate name (incl. œ/oe), sugars > carbs, create, public page of the new meal, edit pre-fill and save, delete blocked by an order to deliver, delete, reset, 375px. Not protected by a guard yet.
- **Disliked ingredients (2026-12-03)**: "Ingrédients que vous n'aimez pas" in the profile (`aliments-picker` child component, ~100 foods in 9 families, search, chips), `AlimentService` with keyword matching that covers all 177 ingredient names, applied in catalogue, composer, meal page and `PlanSemaineService.ajouter()`. Tested in the browser: search, tick, chips, save, 9 Grossesse meals hidden for coriandre + poivron (matches an independent count, no leak), meal page notice and hidden add button, composer, 375px.
- **Nutritionist space + adjustable portions (2026-12-03)**: `/nutritionniste` (patients CRUD: measurements, BMI, diets, notes, allergens, dislikes, daily kcal/macro targets with a "Proposer" button based on Mifflin-St Jeor, `objectifsValidator`), patient file with their weekly plans, and a plan composer (meals filtered for all the patient's diets/allergies/dislikes, per-meal steppers for the main protein and main carb, day gauges vs targets, auto-adjust of the day's portions, copy a day, one plan per week). New services `PatientService`, `ProgrammeService`, `PlanPatientService`, `PortionService`, `NutritionService`; child components `portion-stepper`, `objectifs-jauges`; routes lazy-loaded. Data: mloukhia removed, 4 dishes reworked to ≤ 5 g saturated fat (now an admin-form rule), main protein/carb with per-100 g values on 33/35 meals. Tested in the browser: empty submit errors + focus, proposal (checked by hand), incoherent macros error, create, plan with 5 meals, steppers, auto-adjust (P 78/79, G 160/160), duplicate refused, copy to week, save/reopen with grams kept, allergy added later blocks saving, taken week disabled, admin keeps components and rejects 6 g saturated fat, 375px on all new pages, no console errors.
- **Foods and calculated nutrition (2026-12-04)**: new `Aliment` entity (`public/data/aliments.json`, 131 foods with values per 100 g and their dislike families); the 51 meals converted to food + grams lines (script checked that no meal lost a disliked family; values recalculated, so they differ from the old hand-typed ones); meal nutrition calculated by `AlimentService.calculer` and stored by `PlatService`; admin form ingredient lines = food, grams, display name, measure, role, with a live read-only nutrition preview; main protein/carb are now ingredient roles; dislikes matched exactly through food families. Plan updated (`docs/plan-execution.md`: Aliment + PlatIngredient, Patient, Programme, endpoints, tasks 1.3b and 1.5b). Tested in the browser: new meal 461 kcal / 44.1 g P / 42.8 g G / 11.2 g L matches a hand calculation, 30 g feta → 6,7 g saturated error, two protein roles error, save, meal page, edit pre-fill, nutritionist steppers, 14/48 pregnancy meals hidden for garlic (independent count, no leak), 375px, no console errors. **Food values are estimates: check them against Ciqual.**
- **Admin food management (2026-12-04)**: `/admin/aliments` (list, search, category filter, number of meals using each food) and a create/edit form (name, category, dislike families, values per 100 g, `pour100gValidator`). Saving a food recalculates the meals that use it and is refused if one would exceed 5 g saturated fat; a food used in a recipe can't be deleted. Tested in the browser: empty submit errors + focus, sugars > carbs error, create (offered in the meal form at once), feta change refused naming the 2 meals, chicken 165 → 175 kcal recalculated 8 meals (couscous 538 → 549 kcal, exact), delete refused for garlic (7 meals), delete of an unused food, restoring the meal catalogue keeps the new chicken values, 375px, no console errors.
- **Backend initialised (plan task 1.1, 2026-12-04, not committed)**: FastAPI project in `backend/` (venv, `requirements.txt` freeze, `config.py`, `main.py` with Swagger on `/swagger`, CORS, `/api` prefix, `GET /api/sante`, 4 passing pytest tests, `pyproject.toml`, README in French with the commands), root `.env.example`. Swagger "Try it out" checked in the browser. Gotchas: run everything as `python -m …` (Smart App Control), `opentelemetry-*` pinned to 1.45.3 (1.46.0 breaks FastAPI 0.165.1), run `fastapi dev` from `backend/`.
- **Database and connected endpoints (plan tasks 1.2, 1.3, 1.3b, 2026-12-04, on branch `database-addition`, not committed)**: SQLModel tables `aliment`, `plat`, `plat_ingredient`, Alembic migration, `seed.py` (131 foods, 51 meals, ids kept, values recalculated and identical to Angular), services with the rules (calculated nutrition, ≤ 5 g saturated fat, unique names, slug kept, recalculation when a food changes, food in use can't be deleted), routers `/api/plats` and `/api/aliments` with full Swagger docs, 25 passing tests. Angular: `PlatService` and `AlimentService` on `HttpClient`, `environment(.development).ts`, `casseInterceptor` and `erreurApiInterceptor`. Tested in the browser against the API on a temporary SQLite file: catalogue, meal page, create meal (461 kcal calculated by the API), chicken change recalculated 9 meals (couscous 538 → 549), feta refused, garlic delete refused, meal delete, nutritionist steppers, API down → "Impossible de charger les plats". **PostgreSQL connected the same evening**: `backend/creer-base.sql` (user typed the `postgres` password in the terminal), migration + seed (131 / 51 / 319 rows, identical to `plats.json`), id counter at 52, foreign key refuses deleting a used food. A PostgreSQL-only bug was found and fixed (`DISTINCT` on json columns in "meals using a food"); tests can now run on PostgreSQL (`TEST_DATABASE_URL`, `tests` schema) and pass there too (25/25), and the old query fails there, so the suite catches it. Browser checks on PostgreSQL: catalogue, create meal (id 53, 461 kcal), food change recalculating 8 meals and put back, feta refused, garlic refused, meal deleted; database left identical to the seed. Herb and spice carbs fixed to the European convention.
- **Kanban material**: `docs/github/kanban-manuel.md` (everything to create the GitHub Project by hand in `Developpement-Web-IGL3`) and `docs/github/creer-kanban.ps1` (same thing with `gh`). Not created on GitHub yet.
- **Execution plan** written: architecture, data model, 13 API endpoints, mapping of every mandatory Angular principle, 35 tasks in 8 phases with branch names. Task 0.4 (restructure) is marked done.

## Decisions taken

| Topic | Decision |
|---|---|
| Frontend | Angular 21, standalone components, SCSS, Vitest |
| Angular structure | Flat by kind: `components/ models/ services/ pipes/ validators/ guards/ interceptors/`. No `core/`, `shared/`, `features/` |
| Templates | `*ngIf` / `*ngFor` only, never `@if` / `@for` |
| State | Services + Signals |
| Backend | FastAPI (Python 3.12), SQLModel, Alembic, PostgreSQL 16, PyJWT, pwdlib (Argon2), pytest; Swagger at `/swagger`; port 5000 |
| BaaS | Rejected: conflicts with the course's "our own API + API Dockerfile + documented Swagger" requirements |
| Orders | Stored in localStorage until the API; editable/cancellable while `validee`, deletable once `annulee`; no per-slot limit, budget is the only cap |
| Meal URLs | `/plats/:slug` (readable name, not the id); diabetes split into type 1 and type 2 |
| Entities | `Plat` and `Commande` (full CRUD each) + `Utilisateur` for auth; diet profiles are read-only reference data |
| Frontend serving | Multi-stage Dockerfile: Node build → `nginxinc/nginx-unprivileged`, SPA fallback, proxy `/api` |
| Target URLs | App http://localhost:4200 · API http://localhost:5000/api · Swagger http://localhost:5000/swagger |

## Open questions (waiting on the user)

0. **Git remotes**: this clone has `origin` = `emnabentekaya/healthy-for-all` and `github` = `emnabentekaya/projet-web`; the backend was merged into `github/main` only, and `origin/main` doesn't have it. Neither is the course organisation repo named in CLAUDE.md (`Developpement-Web-IGL3/bentekaya-emna-healthy-for-all`). Which one is the official repo? `database-addition` was fast-forwarded to `github/main` (it had been branched from a `main` without the backend).
0. **Python version**: 3.14 locally, 3.12 planned for the Docker image. Recommended: use `python:3.14-slim` in `backend/Dockerfile` so both match.
0. **Foods**: derive a meal's allergens from its foods (add `allergenes` to each food) instead of ticking them by hand? Saved nutritionist plans were tuned on the old meal values: re-run "Ajuster les portions du jour" on them.
0. **Nutritionist space**: should a bigger portion cost more (price per 100 g of the main protein/carb)? Should a patient plan become an order (budget, delivery), and should a patient be linked to a client account once login exists? Should clients also get calorie/macro targets in `/espace`? Should the admin form edit the main protein/carb of a meal?

1. **Deadline** of the project, to put dates on the plan and on the Issues.
2. **Repo name** in the organisation: proposed `ben-tekaya-emna-healthy-for-all`.
3. **Product rules**: free budget amount or fixed tiers? Must every day have all 4 meals? Can diets be combined (e.g. diabetes + pregnancy)? Does a dietitian approve each week, or only automatic rules? Can one order cover several family members?

## Blockers and gotchas

- **Windows Smart App Control** blocks Rollup's native binary (`rollup.win32-x64-msvc.node`), so `ng serve` and `ng test` fail on this machine. `ng build` works. Plan: run the dev server and tests in Docker (phase 2), or the user allows the file in Windows Security. **No unit test has run yet.**
- **GitHub CLI (`gh`) is not installed.** Needed to create the 35 Issues automatically. The user must install it (`winget install --id GitHub.cli`), log in themselves (`gh auth login`) and add the project scope (`gh auth refresh -s project`).
- **Kanban script ready, not run yet:** [docs/github/creer-kanban.ps1](docs/github/creer-kanban.ps1) creates the Project in `Developpement-Web-IGL3`, labels, phase milestones and the 38 Issues with their starting column. Run it once `gh` is installed and logged in. Afterwards, set by hand: Board layout, workflows (added → Backlog, closed/merged → Terminé, auto-add), due dates.
- **`.claude/launch.json` is committed** but its `dist-static` entry points to a temp script on this machine (`serve.js` in the session scratchpad). To preview without `ng serve`: build in `frontend/`, then serve `frontend/dist/healthy-for-all/browser` with any static server.
- **ui-ux-pro-max skill is incompletely installed** (only `SKILL.md`, no search script or data), so its design-system search can't be used.
- **Commit preference**: the user decides when to commit. Never commit or push without being asked.

## Next steps (in order)

0. Review and commit on `feature/catalogue-plats` (it now also holds the client space and composer; consider splitting into a second commit/branch `feature/composer-semaine`), then open the PR(s). Data gap: with gluten + fish excluded, Diabète type 2 has only 1 lunch; add gluten-free lunches. Add unit tests for `PlatService` and `PrixPipe` once tests can run (Docker). Get the meal values checked by a dietitian if possible, and add meals for the 7 other diets.
1. **User:** send GitHub username via Classroom, accept the `Angluar-ICE4` invitation, create the repo there, push the history, add the teacher as collaborator (plan tasks 0.1, 0.2).
2. Open a Pull Request from `chore/structure-depot` into the default branch (course workflow: everything goes through PRs).
3. **User:** create the Kanban "Suivi du projet - Healthy for All" (Board template; columns 📌 Backlog, 📝 À faire, 🔄 En cours, 👀 En revue, ✅ Terminé; a `Date limite` date field; workflows for added / closed / merged). Then create the Issues, manually or via `gh` (task 0.3).
4. Tasks 0.5–0.7: cahier des charges, mockups, design diagrams in `docs/`.
5. Phase 1: FastAPI backend (`feature/api-init` first).
6. Phase 2: Docker (`frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, `.env.example`) early, to work around the Smart App Control block.

## Working rules to keep (from the user)

- After every change or decision, update CLAUDE.md and log the skills actually used in its "Skills used" table.
- Explain technical choices as code is written: the student must justify every line at the defence.
- One branch per task, named as in the plan; no direct commits to `master`.
//fhdhb
