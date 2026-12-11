/** Same roles as the API (`app/models/utilisateur.py`). A client is also called a patient. */
export type Role = 'client' | 'nutritionniste' | 'admin';

/** en_attente / refuse: a dietitian not (yet) validated by an administrator. */
export type StatutCompte = 'actif' | 'en_attente' | 'refuse';

/** An account as the API returns it (without the password hash). */
export interface Utilisateur {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  adresse: string | null;
  role: Role;
  statut: StatutCompte;
  /** Dietitians: professional registration number, checked by the admin. */
  numeroProfessionnel: string | null;
  /** Patients: asked to be followed by a dietitian. */
  souhaiteSuivi: boolean;
  /** Patients: the dietitian who follows them (she composes their weeks), null otherwise. */
  nutritionnisteId: number | null;
  nutritionnisteNom: string | null;
  creeLe: string;
}

/** Body of POST /api/auth/inscription (patient, active at once). */
export interface InscriptionPatient {
  email: string;
  motDePasse: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  adresse: string | null;
  souhaiteSuivi: boolean;
}

/** Body of POST /api/auth/inscription-nutritionniste (waits for an admin's validation). */
export interface InscriptionNutritionniste {
  email: string;
  motDePasse: string;
  nom: string;
  prenom: string;
  telephone: string;
  adresse: string | null;
  numeroProfessionnel: string;
}

/** Body of PUT /api/auth/moi. The current password confirms every change; the new one is optional. */
export interface CompteModification {
  prenom: string;
  nom: string;
  email: string;
  telephone: string | null;
  adresse: string | null;
  motDePasseActuel: string;
  nouveauMotDePasse: string | null;
}

/** Answer of POST /api/auth/connexion (keys already converted to camelCase by casseInterceptor). */
export interface JetonReponse {
  accessToken: string;
  tokenType: string;
  /** Seconds. */
  expireDans: number;
  utilisateur: Utilisateur;
}

/** What the browser keeps between visits: the token, when it expires, and who it belongs to. */
export interface Session {
  jeton: string;
  /** Milliseconds since 1970 (Date.now() format), so it compares directly with Date.now(). */
  expireLe: number;
  utilisateur: Utilisateur;
}

export const STATUT_COMPTE_LABELS: Record<StatutCompte, string> = {
  actif: 'Validée',
  en_attente: 'En attente',
  refuse: 'Refusée',
};
