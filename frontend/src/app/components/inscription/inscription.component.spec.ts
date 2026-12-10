import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { InscriptionComponent } from './inscription.component';

/**
 * Page with a reactive form. AuthService is replaced by a fake (vi.fn()), so the test only checks
 * the page: validation messages, focus, the switch between patient and dietitian, and which
 * service method is called with which data.
 */
describe('InscriptionComponent', () => {
  let fixture: ComponentFixture<InscriptionComponent>;
  let page: InscriptionComponent;
  let element: HTMLElement;
  const auth = {
    inscription: vi.fn(),
    inscriptionNutritionniste: vi.fn(),
    connexion: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [InscriptionComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    fixture = TestBed.createComponent(InscriptionComponent);
    page = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  const erreurs = () => [...element.querySelectorAll('.field-error')].map((e) => e.textContent?.trim());
  const envoyer = () => {
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  const remplir = (valeurs: Record<string, string | boolean>) => {
    page.form.patchValue(valeurs);
    fixture.detectChanges();
  };
  const commun = { prenom: 'Sami', nom: 'Testeur', email: 'sami@exemple.tn', motDePasse: 'Secret-2026', confirmation: 'Secret-2026' };

  it('montre toutes les erreurs et met le focus sur le premier champ faux', () => {
    envoyer();
    expect(erreurs()).toEqual([
      'Indiquez votre prénom.',
      'Indiquez votre nom.',
      'Indiquez votre adresse e-mail.',
      'Choisissez un mot de passe.',
      'Confirmez le mot de passe.',
    ]);
    expect(document.activeElement?.id).toBe('prenom');
    expect(auth.inscription).not.toHaveBeenCalled();
  });

  it('refuse deux mots de passe différents', () => {
    remplir({ ...commun, confirmation: 'Autre-2026' });
    envoyer();
    expect(erreurs()).toEqual(['Les deux mots de passe sont différents.']);
  });

  it('crée un compte patient avec la demande de suivi, puis le connecte', () => {
    auth.inscription.mockReturnValue(of({}));
    auth.connexion.mockReturnValue(of({}));
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    remplir({ ...commun, souhaiteSuivi: true });
    envoyer();

    expect(auth.inscription).toHaveBeenCalledWith({
      email: 'sami@exemple.tn', motDePasse: 'Secret-2026', prenom: 'Sami', nom: 'Testeur',
      adresse: null, telephone: null, souhaiteSuivi: true,
    });
    expect(auth.connexion).toHaveBeenCalledWith('sami@exemple.tn', 'Secret-2026');
    expect(navigation).toHaveBeenCalledWith('/espace');
  });

  it('exige téléphone et numéro professionnel pour une diététicienne', () => {
    page.choisirType('nutritionniste');
    remplir(commun);
    envoyer();
    expect(erreurs()).toEqual(['Indiquez un numéro de téléphone.', 'Indiquez votre numéro professionnel.']);
    expect(auth.inscriptionNutritionniste).not.toHaveBeenCalled();
  });

  it('envoie la demande de la diététicienne et annonce l’attente de validation', () => {
    auth.inscriptionNutritionniste.mockReturnValue(of({}));
    page.choisirType('nutritionniste');
    remplir({ ...commun, telephone: '+216 20 000 000', numeroProfessionnel: 'DT-42' });
    envoyer();

    expect(auth.inscriptionNutritionniste).toHaveBeenCalledWith(
      expect.objectContaining({ telephone: '+216 20 000 000', numeroProfessionnel: 'DT-42' }),
    );
    expect(element.textContent).toContain('Demande envoyée');
    expect(element.querySelector('form')).toBeNull();
  });

  it('affiche le message de l’API en cas de refus (e-mail déjà utilisé)', () => {
    auth.inscription.mockReturnValue(throwError(() => new Error('Cette adresse e-mail est déjà utilisée.')));
    remplir(commun);
    envoyer();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Cette adresse e-mail est déjà utilisée.');
    expect(page.envoi()).toBe(false);
  });
});
