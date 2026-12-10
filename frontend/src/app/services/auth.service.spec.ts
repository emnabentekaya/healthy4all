import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../environments/environment';
import { Utilisateur } from '../models/auth.model';
import { AuthService } from './auth.service';

/**
 * Service that talks to the API: HttpTestingController stands in for the server, so the test
 * checks the request Angular sends (URL, method, body, headers) and what the service does with
 * the answer, without a running API.
 */
describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  const patient: Utilisateur = {
    id: 7, email: 'sami@exemple.tn', nom: 'Testeur', prenom: 'Sami', telephone: null, adresse: null,
    role: 'client', statut: 'actif', numeroProfessionnel: null, souhaiteSuivi: true,
    nutritionnisteId: null, nutritionnisteNom: null, creeLe: '2026-12-09T10:00:00',
  };

  function creer(): void {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify()); // no request left unanswered or unexpected

  it('n’est connecté à personne au départ', () => {
    creer();
    expect(service.connecte()).toBe(false);
    expect(service.jetonValide()).toBeNull();
  });

  it('envoie un formulaire OAuth2 encodé puis garde la session', () => {
    creer();
    let recu: Utilisateur | undefined;
    service.connexion(' sami@exemple.tn ', 'a+b&c').subscribe((u) => (recu = u));

    const requete = http.expectOne(`${environment.apiUrl}/auth/connexion`);
    expect(requete.request.method).toBe('POST');
    expect(requete.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    // e-mail trimmed, "+" and "&" encoded (they would break the form otherwise)
    expect(requete.request.body).toBe('username=sami%40exemple.tn&password=a%2Bb%26c');
    requete.flush({ accessToken: 'jeton-123', tokenType: 'bearer', expireDans: 7200, utilisateur: patient });

    expect(recu?.email).toBe('sami@exemple.tn');
    expect(service.connecte()).toBe(true);
    expect(service.estClient()).toBe(true);
    expect(service.estAdmin()).toBe(false);
    expect(service.jetonValide()).toBe('jeton-123');
    TestBed.tick(); // runs the effect that saves the session
    expect(JSON.parse(localStorage.getItem('hfa.session')!).jeton).toBe('jeton-123');
  });

  it('retrouve une session valide après un rechargement, mais ignore une session expirée', () => {
    localStorage.setItem('hfa.session', JSON.stringify({ jeton: 'ancien', expireLe: Date.now() - 1000, utilisateur: patient }));
    creer();
    expect(service.connecte()).toBe(false);

    TestBed.resetTestingModule();
    localStorage.setItem('hfa.session', JSON.stringify({ jeton: 'valide', expireLe: Date.now() + 60_000, utilisateur: patient }));
    creer();
    expect(service.jetonValide()).toBe('valide');
  });

  it('met à jour le suivi : le patient devient suivi quand une diététicienne le prend en charge', () => {
    localStorage.setItem('hfa.session', JSON.stringify({ jeton: 'j', expireLe: Date.now() + 60_000, utilisateur: patient }));
    creer();
    expect(service.estSuivi()).toBe(false);

    service.rafraichir().subscribe();
    http.expectOne({ method: 'GET', url: `${environment.apiUrl}/auth/moi` }).flush({ ...patient, nutritionnisteId: 3, nutritionnisteNom: 'Nadia Trabelsi' });

    expect(service.estSuivi()).toBe(true);
    expect(service.utilisateur()?.nutritionnisteNom).toBe('Nadia Trabelsi');
  });

  it('oublie la session à la déconnexion', () => {
    localStorage.setItem('hfa.session', JSON.stringify({ jeton: 'j', expireLe: Date.now() + 60_000, utilisateur: patient }));
    creer();
    service.deconnexion();
    TestBed.tick();
    expect(service.connecte()).toBe(false);
    expect(localStorage.getItem('hfa.session')).toBeNull();
  });
});
