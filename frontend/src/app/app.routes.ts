import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { CatalogueComponent } from './components/catalogue/catalogue.component';
import { PlatDetailComponent } from './components/plat-detail/plat-detail.component';
import { EspaceComponent } from './components/espace/espace.component';
import { AdminPlatsComponent } from './components/admin-plats/admin-plats.component';
import { AdminPlatFormComponent } from './components/admin-plat-form/admin-plat-form.component';
import { profilCompletGuard } from './guards/profil-complet.guard';
import { adminGuard } from './guards/admin.guard';
import { connecteGuard } from './guards/connecte.guard';
import { nutritionnisteGuard } from './guards/nutritionniste.guard';
import { patientAutonomeGuard } from './guards/patient-autonome.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Healthy for All · Des repas qui soignent' },
  { path: 'plats', component: CatalogueComponent, title: 'Nos plats · Healthy for All' },
  // Route parameter: the meal's slug (e.g. /plats/lablabi-leger), readable and shareable.
  { path: 'plats/:slug', component: PlatDetailComponent, title: 'Plat · Healthy for All' },
  {
    path: 'connexion',
    loadComponent: () => import('./components/connexion/connexion.component').then((m) => m.ConnexionComponent),
    title: 'Connexion · Healthy for All',
  },
  {
    // Sign-up: a patient (active at once) or a dietitian (waits for an administrator).
    path: 'inscription',
    loadComponent: () => import('./components/inscription/inscription.component').then((m) => m.InscriptionComponent),
    title: 'Créer un compte · Healthy for All',
  },
  { path: 'espace', component: EspaceComponent, title: 'Mon espace · Healthy for All' },
  {
    path: 'composer',
    // Lazy: only logged-in patients open it, so visitors don't download it.
    loadComponent: () => import('./components/composer/composer.component').then((m) => m.ComposerComponent),
    canActivate: [connecteGuard, patientAutonomeGuard, profilCompletGuard],
    title: 'Composer ma semaine · Healthy for All',
  },
  {
    path: 'commandes/:id',
    loadComponent: () => import('./components/commande-detail/commande-detail.component').then((m) => m.CommandeDetailComponent),
    canActivate: [connecteGuard],
    title: 'Ma commande · Healthy for All',
  },
  {
    // Same page as /composer, pre-filled with the order.
    path: 'commandes/:id/modifier',
    // Lazy: only logged-in patients open it, so visitors don't download it.
    loadComponent: () => import('./components/composer/composer.component').then((m) => m.ComposerComponent),
    canActivate: [connecteGuard, patientAutonomeGuard, profilCompletGuard],
    title: 'Modifier ma commande · Healthy for All',
  },
  // Admin: meal CRUD, for administrators only (adminGuard sends everyone else to /connexion).
  { path: 'admin/plats', component: AdminPlatsComponent, canActivate: [adminGuard], title: 'Gestion des plats · Healthy for All' },
  { path: 'admin/plats/nouveau', component: AdminPlatFormComponent, canActivate: [adminGuard], title: 'Ajouter un plat · Healthy for All' },
  {
    // Route parameter: the meal's id (admin URLs don't need to be readable, and the id never changes).
    path: 'admin/plats/:id/modifier',
    component: AdminPlatFormComponent,
    canActivate: [adminGuard],
    title: 'Modifier un plat · Healthy for All',
  },
  // Admin: foods (values per 100 g that meals are calculated from). Loaded on demand, admins only.
  {
    path: 'admin/aliments',
    canActivate: [adminGuard],
    loadComponent: () => import('./components/admin-aliments/admin-aliments.component').then((m) => m.AdminAlimentsComponent),
    title: 'Gestion des aliments · Healthy for All',
  },
  {
    path: 'admin/aliments/nouveau',
    canActivate: [adminGuard],
    loadComponent: () => import('./components/admin-aliment-form/admin-aliment-form.component').then((m) => m.AdminAlimentFormComponent),
    title: 'Ajouter un aliment · Healthy for All',
  },
  {
    // Route parameter: the food's id (its slug, which never changes because recipes point to it).
    path: 'admin/aliments/:id/modifier',
    canActivate: [adminGuard],
    loadComponent: () => import('./components/admin-aliment-form/admin-aliment-form.component').then((m) => m.AdminAlimentFormComponent),
    title: 'Modifier un aliment · Healthy for All',
  },
  // Admin: dietitian accounts waiting for validation.
  {
    path: 'admin/nutritionnistes',
    canActivate: [adminGuard],
    loadComponent: () => import('./components/admin-nutritionnistes/admin-nutritionnistes.component').then((m) => m.AdminNutritionnistesComponent),
    title: 'Diététiciennes · Healthy for All',
  },
  // Dietitian space, loaded on demand (loadComponent): patients never download it.
  // Validated dietitians only (nutritionnisteGuard on each route).
  {
    path: 'nutritionniste',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/nutritionniste/nutritionniste.component').then((m) => m.NutritionnisteComponent),
    title: 'Mes patients · Healthy for All',
  },
  // Dietitians manage meals and foods too, with the same pages as the admin. `data.base` tells each
  // page which space it is in (its links and its title); the API lets a dietitian change only
  // what she created, and the pages hide the buttons for the rest.
  {
    path: 'nutritionniste/plats',
    component: AdminPlatsComponent,
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    title: 'Gestion des plats · Healthy for All',
  },
  {
    path: 'nutritionniste/plats/nouveau',
    component: AdminPlatFormComponent,
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    title: 'Ajouter un plat · Healthy for All',
  },
  {
    path: 'nutritionniste/plats/:id/modifier',
    component: AdminPlatFormComponent,
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    title: 'Modifier un plat · Healthy for All',
  },
  {
    path: 'nutritionniste/aliments',
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    loadComponent: () => import('./components/admin-aliments/admin-aliments.component').then((m) => m.AdminAlimentsComponent),
    title: 'Gestion des aliments · Healthy for All',
  },
  {
    path: 'nutritionniste/aliments/nouveau',
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    loadComponent: () => import('./components/admin-aliment-form/admin-aliment-form.component').then((m) => m.AdminAlimentFormComponent),
    title: 'Ajouter un aliment · Healthy for All',
  },
  {
    path: 'nutritionniste/aliments/:id/modifier',
    canActivate: [nutritionnisteGuard],
    data: { base: '/nutritionniste' },
    loadComponent: () => import('./components/admin-aliment-form/admin-aliment-form.component').then((m) => m.AdminAlimentFormComponent),
    title: 'Modifier un aliment · Healthy for All',
  },
  {
    // Taking a patient who asked for follow-up in charge = filling in their file (same form).
    path: 'nutritionniste/patients/:id/prise-en-charge',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/patient-form/patient-form.component').then((m) => m.PatientFormComponent),
    title: 'Prendre en charge · Healthy for All',
  },
  // Route parameter: the patient's id.
  {
    path: 'nutritionniste/patients/:id',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/patient-detail/patient-detail.component').then((m) => m.PatientDetailComponent),
    title: 'Dossier patient · Healthy for All',
  },
  {
    path: 'nutritionniste/patients/:id/modifier',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/patient-form/patient-form.component').then((m) => m.PatientFormComponent),
    title: 'Modifier le dossier · Healthy for All',
  },
  {
    path: 'nutritionniste/patients/:id/programmes/nouveau',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/programme-composer/programme-composer.component').then((m) => m.ProgrammeComposerComponent),
    title: 'Composer une semaine · Healthy for All',
  },
  {
    // Two route parameters: the patient and the plan.
    path: 'nutritionniste/patients/:id/programmes/:programmeId',
    canActivate: [nutritionnisteGuard],
    loadComponent: () => import('./components/programme-composer/programme-composer.component').then((m) => m.ProgrammeComposerComponent),
    title: 'Modifier une semaine · Healthy for All',
  },
  { path: '**', redirectTo: '' },
];
