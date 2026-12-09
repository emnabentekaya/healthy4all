/** Same roles as the API (`app/models/utilisateur.py`). */
export type Role = 'client' | 'admin';

/** An account as the API returns it (without the password hash). */
export interface Utilisateur {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  adresse: string | null;
  role: Role;
  creeLe: string;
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
