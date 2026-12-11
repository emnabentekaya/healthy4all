import { Injectable } from '@angular/core';
import { NavLink, Step, ValueItem } from '../models/content.model';
import { Plan } from '../models/plan.model';

@Injectable({ providedIn: 'root' })
export class ContentService {
  getNavLinks(): NavLink[] {
    return [
      { label: 'Nos plats', path: '/plats' },
      { label: 'Spécialités', path: '/', fragment: 'specialites' },
      { label: 'Comment ça marche', path: '/', fragment: 'comment-ca-marche' },
      { label: 'Formules', path: '/', fragment: 'formules' },
      { label: 'Professionnels de santé', path: '/', fragment: 'professionnels' },
    ];
  }

  getSteps(): Step[] {
    return [
      {
        number: '01',
        title: 'Choisissez votre profil',
        description: 'Diabète, grossesse, post-partum ou ménopause, avec votre budget et vos allergènes.',
      },
      {
        number: '02',
        title: 'Bilan avec un diététicien',
        description: 'Ordonnance, analyses, allergies : on ajuste calories, glucides, fer et calcium.',
      },
      {
        number: '03',
        title: 'On cuisine pour vous',
        description: "Recettes d'ici et d'ailleurs revisitées, pesées et étiquetées une par une.",
      },
      {
        number: '04',
        title: 'Livré frais, prêt à réchauffer',
        description: 'Chaîne du froid respectée, livraison [JOURS / CRÉNEAUX].',
      },
    ];
  }

  getValues(): ValueItem[] {
    return [
      {
        title: 'Une cuisine variée',
        description: 'Couscous, chich taouk, protein bowls, curry, brownie IG bas : adaptés à votre régime, jamais fades.',
      },
      {
        title: 'Transparence totale',
        description: 'Calories, glucides, protéines, fer, calcium, folates affichés sur chaque plat.',
      },
      {
        title: 'Toute la famille à table',
        description: 'Un même menu décliné : version diabétique pour papa, version grossesse pour maman.',
      },
      {
        title: 'Allergènes maîtrisés',
        description: 'Excluez vos allergènes : les plats qui en contiennent ne vous sont jamais proposés.',
      },
    ];
  }

  getPlans(): Plan[] {
    return [
      {
        id: 'essentiel',
        name: 'Essentiel',
        description: 'Petit-Déjeuner + Déjeuner + Dîner + Collation Choisi par vous',
        price: '200',
        unit: 'DT / sem.',
        featured: false,
      },
      {
        id: 'equilibre',
        name: 'Équilibré',
        description:
          'Petit-Déjeuner + Déjeuner + Dîner + Collation Choisi par nos diététiciens et suivi diététique mensuel.',
        price: '300',
        unit: 'DT / sem.',
        featured: true,
        badge: 'Le plus choisi',
        suiviDieteticien: true,
      },
      // {
      //   id: 'premium',
      //   name: 'Premium',
      //   description: 'Journée complète, collations, suivi hebdomadaire.',
      //   price: '[PRIX]',
      //   unit: 'DT / sem.',
      //   featured: false,
      // },
    ];
  }
}
