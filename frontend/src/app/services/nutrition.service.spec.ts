import { TestBed } from '@angular/core/testing';
import { NutritionService } from './nutrition.service';

/**
 * Pure business rules (no HTTP, no DOM): the formulas the dietitian's "Proposer selon le profil"
 * button uses. Expected values are worked out by hand in the comments, so a change in a formula
 * shows up as a failing test.
 */
describe('NutritionService', () => {
  let service: NutritionService;

  beforeEach(() => {
    service = TestBed.inject(NutritionService);
  });

  it('calcule l’IMC avec une décimale et sa catégorie', () => {
    // 82 / 1.75² = 26.78 → 26.8
    expect(service.imc(82, 175)).toBe(26.8);
    expect(service.categorieImc(18.4)).toBe('maigreur');
    expect(service.categorieImc(24.9)).toBe('normal');
    expect(service.categorieImc(26.8)).toBe('surpoids');
    expect(service.categorieImc(30)).toBe('obesite');
  });

  it('applique Mifflin-St Jeor (+5 homme, −161 femme)', () => {
    // 10·82 + 6.25·175 − 5·48 + 5 = 1678.75
    expect(service.metabolismeBase({ sexe: 'homme', age: 48, taille: 175, poids: 82 })).toBe(1678.75);
    // 10·60 + 6.25·165 − 5·30 − 161 = 1320.25
    expect(service.metabolismeBase({ sexe: 'femme', age: 30, taille: 165, poids: 60 })).toBe(1320.25);
  });

  it('propose des objectifs pour un homme diabétique en surpoids (−15 %, 40 % de glucides)', () => {
    // 1678.75 × 1.2 = 2014.5 ; IMC 26.8 ≥ 25 → × 0.85 = 1712.3 → 1710 kcal
    // protéines : poids plafonné à IMC 25 = 76.56 kg × 1.2 = 92 g
    // glucides : 1710 × 40 % / 4 = 171 g ; lipides : (1710 − 368 − 684) / 9 = 73 g
    const objectifs = service.proposerObjectifs({
      sexe: 'homme', age: 48, taille: 175, poids: 82, activite: 'sedentaire', regimes: ['diabete-type-2'],
    });
    expect(objectifs).toEqual({ calories: 1710, proteines: 92, glucides: 171, lipides: 73 });
  });

  it('ajoute 300 kcal pendant la grossesse et ne réduit jamais', () => {
    // 1320.25 × 1.375 + 300 = 2115.3 → 2120 kcal ; 60 kg × 1.2 = 72 g
    // glucides 2120 × 45 % / 4 = 238.5 → 239 g ; lipides (2120 − 288 − 956) / 9 = 97 g
    const objectifs = service.proposerObjectifs({
      sexe: 'femme', age: 30, taille: 165, poids: 60, activite: 'leger', regimes: ['grossesse'],
    });
    expect(objectifs).toEqual({ calories: 2120, proteines: 72, glucides: 239, lipides: 97 });
  });

  it('ne propose jamais moins de 1200 kcal pour une femme', () => {
    // 876.5 × 1.2 = 1051.8 → plancher 1200
    const objectifs = service.proposerObjectifs({
      sexe: 'femme', age: 70, taille: 150, poids: 45, activite: 'sedentaire', regimes: ['menopause'],
    });
    expect(objectifs.calories).toBe(1200);
  });

  it('classe une journée : vide, dans les objectifs (±10 %) ou en écart', () => {
    const objectifs = { calories: 2000, proteines: 100, glucides: 200, lipides: 70 };
    const proche = { calories: 2150, proteines: 95, glucides: 215, lipides: 66 };
    const loin = { ...proche, glucides: 260 };
    expect(service.statutJour(proche, objectifs, 0)).toBe('vide');
    expect(service.statutJour(proche, objectifs, 4)).toBe('cible');
    expect(service.statutJour(loin, objectifs, 4)).toBe('ecart');
  });

  it('donne la part d’énergie de chaque macro', () => {
    // 171 g × 4 kcal × 100 / 1710 = 40 %
    expect(service.pourcentageEnergie(171, 'glucides', 1710)).toBe(40);
    expect(service.pourcentageEnergie(10, 'lipides', 0)).toBe(0);
  });
});
