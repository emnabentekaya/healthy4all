/** Meal slot in the day. Values match the API enum (`PETIT_DEJEUNER`…) once it exists, in kebab-case here. */
export type Creneau = 'petit-dejeuner' | 'dejeuner' | 'diner' | 'collation';

export type IndexGlycemique = 'bas' | 'moyen' | 'eleve';

/** Ingredients whose amount the nutritionist may change for one patient (one of each per meal at most). */
export type RoleIngredient = 'proteine' | 'glucide';

export const ROLE_LABELS: Record<RoleIngredient, string> = {
  proteine: 'Protéine principale',
  glucide: 'Glucide principal',
};

/** One line of a recipe: a food of AlimentService and its weight. */
export interface Ingredient {
  /** Id of the food (see AlimentService): its values per 100 g give the meal's nutrition. */
  alimentId: string;
  /** Name shown to clients; can be more precise than the food ("Saumon cuit à cœur"). */
  nom: string;
  /** Weight in grams, used for the calculation. */
  grammes: number;
  /** Household measure shown instead of the grams when they say little: "2 (100 g)", "1 c. à café", "au goût". */
  quantite?: string;
  /** Main protein or main carb: its amount can be adjusted per patient. */
  role?: RoleIngredient;
}

/** Macronutrients for one portion. Energy in kcal, everything else in grams. */
export interface Macros {
  calories: number;
  proteines: number;
  glucides: number;
  sucres: number;
  fibres: number;
  lipides: number;
  graissesSaturees: number;
}

/** Micronutrients for one portion. Units are given in MICRO_UNITES below. */
export interface Micros {
  sodium: number;
  potassium: number;
  calcium: number;
  fer: number;
  magnesium: number;
  folates: number;
  vitamineC: number;
  vitamineD: number;
}

/**
 * The main protein (chicken, fish, eggs, legumes…) or the main carb (bread, rice, quinoa…) of a meal,
 * as PortionService sees it: not stored, built from the ingredient that has the role and its food.
 * The meal's macros are given for `grammes`; for another amount, PortionService adds or removes
 * the difference using `pour100g`.
 */
export interface ComposantAjustable {
  /** Name of the ingredient, as shown in the meal. */
  ingredient: string;
  /** Amount in the standard portion, in grams. */
  grammes: number;
  pour100g: Macros;
}

/** The dietitian who created a meal or a food (shown on the meal page). */
export interface Auteur {
  id: number;
  prenom: string;
  nom: string;
}

export interface Plat {
  id: number;
  /** URL-friendly name, unique: used in /plats/:slug instead of the id. */
  slug: string;
  nom: string;
  /** Culinary origin shown on the card: "Tunisienne", "Libanaise", "Healthy"… Free text, display only. */
  cuisine: string;
  description: string;
  /** Price in Tunisian dinars (TND). */
  prix: number;
  /** Portion weight in grams. */
  poids: number;
  creneaux: Creneau[];
  /** Ids of the diets this meal is suitable for (see RegimeService). */
  regimes: string[];
  indexGlycemique: IndexGlycemique;
  ingredients: Ingredient[];
  macros: Macros;
  micros: Micros;
  allergenes: string[];
  /** Why the dietitian chose this dish: one short sentence per benefit. */
  atouts: string[];
  /**
   * The dietitian who created the meal; null for the house catalogue (created by an administrator).
   * Only she or an administrator may change or delete it. Set by the API, never sent.
   */
  auteur?: Auteur | null;
}

/**
 * What the admin or a dietitian fills in. The id, the slug and the author are set by the API, and
 * so are the macros and micros: they are calculated from the ingredients, never typed.
 */
export type PlatSaisie = Omit<Plat, 'id' | 'slug' | 'macros' | 'micros' | 'auteur'>;

export const MACROS_CLES: (keyof Macros)[] = ['calories', 'proteines', 'glucides', 'sucres', 'fibres', 'lipides', 'graissesSaturees'];
export const MICROS_CLES: (keyof Micros)[] = ['sodium', 'potassium', 'calcium', 'fer', 'magnesium', 'folates', 'vitamineC', 'vitamineD'];

export const IG_VALEURS: IndexGlycemique[] = ['bas', 'moyen', 'eleve'];

export const CRENEAUX: Creneau[] = ['petit-dejeuner', 'dejeuner', 'diner', 'collation'];

export const CRENEAU_LABELS: Record<Creneau, string> = {
  'petit-dejeuner': 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  diner: 'Dîner',
  collation: 'Collation',
};

/** "Servi au déjeuner" but "servi en collation": the preposition depends on the slot. */
export const CRENEAU_MOMENT: Record<Creneau, string> = {
  'petit-dejeuner': 'au petit-déjeuner',
  dejeuner: 'au déjeuner',
  diner: 'au dîner',
  collation: 'en collation',
};

export const IG_LABELS: Record<IndexGlycemique, string> = {
  bas: 'IG bas',
  moyen: 'IG moyen',
  eleve: 'IG élevé',
};

export const MICRO_LABELS: Record<keyof Micros, string> = {
  sodium: 'Sodium',
  potassium: 'Potassium',
  calcium: 'Calcium',
  fer: 'Fer',
  magnesium: 'Magnésium',
  folates: 'Folates (B9)',
  vitamineC: 'Vitamine C',
  vitamineD: 'Vitamine D',
};

export const MICRO_UNITES: Record<keyof Micros, string> = {
  sodium: 'mg',
  potassium: 'mg',
  calcium: 'mg',
  fer: 'mg',
  magnesium: 'mg',
  folates: 'µg',
  vitamineC: 'mg',
  vitamineD: 'µg',
};
