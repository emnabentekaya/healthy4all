import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { CatalogueComponent } from './components/catalogue/catalogue.component';
import { PlatDetailComponent } from './components/plat-detail/plat-detail.component';
import { EspaceComponent } from './components/espace/espace.component';
import { ComposerComponent } from './components/composer/composer.component';
import { CommandeDetailComponent } from './components/commande-detail/commande-detail.component';
import { AdminPlatsComponent } from './components/admin-plats/admin-plats.component';
import { AdminPlatFormComponent } from './components/admin-plat-form/admin-plat-form.component';
import { profilCompletGuard } from './guards/profil-complet.guard';
import { adminGuard } from './guards/admin.guard';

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
  { path: 'espace', component: EspaceComponent, title: 'Mon espace · Healthy for All' },
  {
    path: 'composer',
    component: ComposerComponent,
    canActivate: [profilCompletGuard],
    title: 'Composer ma semaine · Healthy for All',
  },
  { path: 'commandes/:id', component: CommandeDetailComponent, title: 'Ma commande · Healthy for All' },
  {
    // Same page as /composer, pre-filled with the order.
    path: 'commandes/:id/modifier',
    component: ComposerComponent,
    canActivate: [profilCompletGuard],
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
  // Nutritionist space, loaded on demand (loadComponent): clients never download it.
  // Open to everyone until login exists; a role guard will protect it (task 5.3).
  {
    path: 'nutritionniste',
    loadComponent: () => import('./components/nutritionniste/nutritionniste.component').then((m) => m.NutritionnisteComponent),
    title: 'Mes patients · Healthy for All',
  },
  {
    path: 'nutritionniste/patients/nouveau',
    loadComponent: () => import('./components/patient-form/patient-form.component').then((m) => m.PatientFormComponent),
    title: 'Nouveau patient · Healthy for All',
  },
  // Route parameter: the patient's id.
  {
    path: 'nutritionniste/patients/:id',
    loadComponent: () => import('./components/patient-detail/patient-detail.component').then((m) => m.PatientDetailComponent),
    title: 'Fiche patient · Healthy for All',
  },
  {
    path: 'nutritionniste/patients/:id/modifier',
    loadComponent: () => import('./components/patient-form/patient-form.component').then((m) => m.PatientFormComponent),
    title: 'Modifier un patient · Healthy for All',
  },
  {
    path: 'nutritionniste/patients/:id/programmes/nouveau',
    loadComponent: () => import('./components/programme-composer/programme-composer.component').then((m) => m.ProgrammeComposerComponent),
    title: 'Composer une semaine · Healthy for All',
  },
  {
    // Two route parameters: the patient and the plan.
    path: 'nutritionniste/patients/:id/programmes/:programmeId',
    loadComponent: () => import('./components/programme-composer/programme-composer.component').then((m) => m.ProgrammeComposerComponent),
    title: 'Programme de la semaine · Healthy for All',
  },
  { path: '**', redirectTo: '' },
];
