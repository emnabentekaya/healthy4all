export interface Plan {
  id: string;
  name: string;
  description: string;
  price: string;
  unit: string;
  featured: boolean;
  badge?: string;
  /** The plan includes follow-up by a dietitian: sign-up opens with "être suivi·e" ticked. */
  suiviDieteticien?: boolean;
}
