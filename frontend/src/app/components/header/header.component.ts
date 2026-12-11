import { Component, computed, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ContentService } from '../../services/content.service';
import { NavLink } from '../../models/content.model';

@Component({
  selector: 'app-header',
  imports: [NgFor, NgIf, RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly content = inject(ContentService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Logged-in user (null when nobody is): the header switches between "Se connecter" and their name. */
  readonly utilisateur = this.auth.utilisateur;
  readonly estAdmin = this.auth.estAdmin;
  /** "Mon espace" leads to each role's own space (same label, so the header width doesn't change). */
  readonly lienEspace = computed(() =>
    this.auth.estAdmin() ? '/admin/plats' : this.auth.estNutritionniste() ? '/nutritionniste' : '/espace',
  );

  readonly links: NavLink[] = this.content.getNavLinks();
  menuOpen = false;

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  seDeconnecter(): void {
    this.auth.deconnexion();
    this.closeMenu();
    // Leave pages that need the account; public pages (and /espace, which explains) can stay.
    if (['/admin', '/nutritionniste', '/composer', '/commandes'].some((debut) => this.router.url.startsWith(debut))) {
      this.router.navigateByUrl('/');
    }
  }
}
