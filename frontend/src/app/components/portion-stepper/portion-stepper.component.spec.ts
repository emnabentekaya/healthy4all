import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PortionStepperComponent } from './portion-stepper.component';

/**
 * Child component: the test plays the parent's role. It sets the @Input values, then checks
 * what is shown and what the @Output sends when the buttons are clicked.
 */
describe('PortionStepperComponent', () => {
  let fixture: ComponentFixture<PortionStepperComponent>;
  let element: HTMLElement;

  function afficher(entrees: Partial<PortionStepperComponent>): void {
    fixture = TestBed.createComponent(PortionStepperComponent);
    const valeurs = { type: 'Protéine', ingredient: 'Blanc de poulet', grammes: 130, reference: 130, min: 65, max: 260, pas: 10, ...entrees };
    for (const [cle, valeur] of Object.entries(valeurs)) {
      fixture.componentRef.setInput(cle, valeur);
    }
    fixture.detectChanges();
    element = fixture.nativeElement;
  }

  const boutons = () => element.querySelectorAll<HTMLButtonElement>('button');

  it('affiche l’ingrédient et la quantité, sans rappel du standard quand rien n’a changé', () => {
    afficher({});
    expect(element.querySelector('.ingredient')?.textContent).toBe('Blanc de poulet');
    expect(element.querySelector('.valeur')?.textContent?.trim()).toBe('130 g');
    expect(element.querySelector('.reference')).toBeNull();
    expect(boutons()[0].getAttribute('aria-label')).toBe('Diminuer Blanc de poulet de 10 g');
  });

  it('rappelle la quantité standard quand la portion a été modifiée', () => {
    afficher({ grammes: 150 });
    expect(element.querySelector('.reference')?.textContent).toBe('standard 130 g');
    expect(element.querySelector('.stepper')?.classList).toContain('modifie');
  });

  it('émet la nouvelle quantité (± le pas) au clic sur − et +', () => {
    afficher({ pas: 5 });
    const emis: number[] = [];
    fixture.componentInstance.grammesChange.subscribe((g: number) => emis.push(g));
    boutons()[0].click();
    boutons()[1].click();
    expect(emis).toEqual([125, 135]);
  });

  it('désactive − au minimum et + au maximum', () => {
    afficher({ grammes: 65 });
    expect(boutons()[0].disabled).toBe(true);
    expect(boutons()[1].disabled).toBe(false);
    afficher({ grammes: 260 });
    expect(boutons()[1].disabled).toBe(true);
  });
});
