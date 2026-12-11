# Healthy4all · Frontend

Application Angular 21 (composants standalone, SCSS, Vitest). Voir le [README principal](../README.md) pour le projet complet.

## Commandes

À lancer depuis ce dossier `frontend/` :

| Commande | Rôle |
|---|---|
| `npm install` | Installer les dépendances |
| `npm start` | Serveur de développement sur http://localhost:4200 |
| `npm run build` | Build de production dans `dist/healthy-for-all/browser` |
| `npm test` | Tests unitaires (Vitest) |

## Organisation du code

```
src/app/
  components/    un dossier par composant
  models/        interfaces TypeScript
  services/      services injectables (données, logique métier)
  pipes/         pipes personnalisés
  validators/    validateurs de formulaires
  guards/        protections de routes
  interceptors/  intercepteurs HTTP
```
