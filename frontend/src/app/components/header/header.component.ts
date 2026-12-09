import { Component, inject } from '@angular/core';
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
    // Leave pages that need the account (admin); public pages can stay as they are.
    if (this.router.url.startsWith('/admin')) {
      this.router.navigateByUrl('/');
    }
  }
}
