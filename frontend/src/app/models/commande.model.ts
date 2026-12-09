import { Creneau, Plat } from './plat.model';

/**
 * validee: placed, the client (or the patient's dietitian) can still change or cancel it.
 * livree: delivered (set by an administrator), read-only.
 * annulee: cancelled, read-only, can be deleted.
 */
export type StatutCommande = 'validee' | 'livree' | 'annulee';

/** One meal in the week. Ordering the same meal twice in the same slot gives quantite = 2. */
export interface LigneCommande {
  /** 0 = Monday … 6 = Sunday. */
  jour: number;
  creneau: Creneau;
  platId: number;
  /** Price when the line was added, so a later price change doesn't alter a placed order. */
  prixUnitaire: number;
  quantite: number;
  /** Name when ordered (from the API), still shown if the meal leaves the catalogue. */
  nomPlat?: string;
  /** Dietitian's weeks: grams of the main protein / main carb for this patient (null = standard). */
  proteine?: number | null;
  glucide?: number | null;
}

export interface Commande {
  id: number;
  /** The dietitian who composed this week; null when the client composed it. */
  nutritionnisteId: number | null;
  /** Diets checked: the one the client chose, or every diet of the patient's file. */
  regimes: string[];
  /** Budget the order was checked against; null for a dietitian's week (no budget). */
  budget: number | null;
  allergenesExclus: string[];
  /** Monday of the delivered week, ISO date (YYYY-MM-DD). */
  semaineDu: string;
  statut: StatutCommande;
  lignes: LigneCommande[];
  total: number;
  /** ISO date-times. */
  creeLe: string;
  modifieLe: string | null;
}

/** A line joined with its meal, for display. */
export interface LigneAffichee {
  plat: Plat;
  quantite: number;
  prixUnitaire: number;
  proteine?: number | null;
  glucide?: number | null;
}

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const STATUT_LABELS: Record<StatutCommande, string> = {
  validee: 'Validée',
  livree: 'Livrée',
  annulee: 'Annulée',
};
