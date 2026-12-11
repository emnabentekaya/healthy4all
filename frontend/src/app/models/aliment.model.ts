import { Auteur, Macros, Micros } from './plat.model';

/** Family a food belongs to, to group the lists. */
export type CategorieAliment =
  | 'legumes'
  | 'fruits'
  | 'viandes-poissons'
  | 'laitiers-oeufs'
  | 'cereales'
  | 'legumineuses'
  | 'noix-graines'
  | 'herbes-epices'
  | 'autres';

/**
 * What a person can say they don't like ("Coriandre", "Pain", "Poivron"): broad on purpose.
 * "Pain" covers barley bread, wholemeal bread and pita. Ids are stored in the profile
 * (`Profil.alimentsExclus`, `Patient.alimentsExclus`).
 */
export interface FamilleAliment {
  id: string;
  nom: string;
  categorie: CategorieAliment;
}

/** Energy and nutrients of 100 g of a food: same fields as a meal's macros and micros. */
export interface Nutriments {
  macros: Macros;
  micros: Micros;
}

/**
 * A food with its nutrition values, the building block of a meal ("Pain d'orge", "Blanc de poulet cuit").
 * A meal's macros and micros are the sum of its ingredients: grams × values per 100 g.
 * Values are for the food as weighed in the recipe (cooked meat, cooked rice, raw pasta…).
 */
export interface Aliment {
  id: string;
  nom: string;
  categorie: CategorieAliment;
  /**
   * Families it belongs to, for the dislikes. Usually one; prepared foods have several
   * ("Houmous maison" → pois chiches, sésame, ail, citron), salt has none.
   */
  familles: string[];
  pour100g: Nutriments;
  /** The dietitian who added the food; null for the base foods. Set by the API, never sent. */
  auteur?: Auteur | null;
}

/** What the admin or a dietitian fills in: the id is made from the name and never changes. */
export type AlimentSaisie = Omit<Aliment, 'id' | 'auteur'>;

export const CATEGORIES_ALIMENTS: { id: CategorieAliment; label: string }[] = [
  { id: 'legumes', label: 'Légumes' },
  { id: 'fruits', label: 'Fruits' },
  { id: 'viandes-poissons', label: 'Viandes, poissons, fruits de mer' },
  { id: 'laitiers-oeufs', label: 'Produits laitiers et œufs' },
  { id: 'cereales', label: 'Céréales, pain, féculents' },
  { id: 'legumineuses', label: 'Légumineuses et soja' },
  { id: 'noix-graines', label: 'Fruits à coque et graines' },
  { id: 'herbes-epices', label: 'Herbes et épices' },
  { id: 'autres', label: 'Huiles, sucrants et autres' },
];
