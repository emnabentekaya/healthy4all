import { FormControl } from '@angular/forms';
import { budgetValidator } from './budget.validator';

describe('budgetValidator', () => {
  const valider = (valeur: unknown) => new FormControl(valeur, budgetValidator(20, 1500)).errors;

  it('accepte un budget entre 20 et 1500 DT, avec au plus 3 décimales', () => {
    expect(valider(20)).toBeNull();
    expect(valider(150.5)).toBeNull();
    expect(valider(12.345 + 100)).toBeNull();
    expect(valider('')).toBeNull(); // laissé à Validators.required
  });

  it('refuse un budget hors limites, en donnant la limite pour le message', () => {
    expect(valider(19.999)).toEqual({ budgetTropBas: { min: 20 } });
    expect(valider(1500.001)).toEqual({ budgetTropHaut: { max: 1500 } });
  });

  it('refuse plus de 3 décimales (en dessous du millime) et le texte', () => {
    expect(valider(100.0001)).toEqual({ budgetInvalide: true });
    expect(valider('abc')).toEqual({ budgetInvalide: true });
  });
});
