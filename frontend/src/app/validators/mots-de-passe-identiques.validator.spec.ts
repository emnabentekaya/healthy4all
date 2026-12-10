import { FormControl, FormGroup } from '@angular/forms';
import { motsDePasseIdentiquesValidator } from './mots-de-passe-identiques.validator';

describe('motsDePasseIdentiquesValidator', () => {
  const groupe = (motDePasse: string, confirmation: string) =>
    new FormGroup(
      { motDePasse: new FormControl(motDePasse), confirmation: new FormControl(confirmation) },
      { validators: motsDePasseIdentiquesValidator() },
    );

  it('ne signale rien quand les deux mots de passe sont identiques', () => {
    expect(groupe('Secret-2026', 'Secret-2026').errors).toBeNull();
  });

  it('signale deux mots de passe différents, sur le groupe', () => {
    expect(groupe('Secret-2026', 'Secret-2025').errors).toEqual({ motsDePasseDifferents: true });
  });

  it('attend que la confirmation soit remplie', () => {
    expect(groupe('Secret-2026', '').errors).toBeNull();
  });
});
