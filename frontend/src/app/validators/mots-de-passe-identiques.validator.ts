import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Group validator: the password and its confirmation must be the same.
 * On the group, not on one field, because it compares two fields: a field validator only sees its
 * own value. The error is left on the group ({ motsDePasseDifferents: true }), shown under the
 * confirmation field. An empty confirmation is left to Validators.required.
 */
export function motsDePasseIdentiquesValidator(champ = 'motDePasse', confirmation = 'confirmation'): ValidatorFn {
  return (groupe: AbstractControl): ValidationErrors | null => {
    const valeur = groupe.get(champ)?.value;
    const confirme = groupe.get(confirmation)?.value;
    if (!confirme) {
      return null;
    }
    return valeur === confirme ? null : { motsDePasseDifferents: true };
  };
}
