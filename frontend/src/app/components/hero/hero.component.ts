import { Component, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RegimeService } from '../../services/regime.service';
import { Regime } from '../../models/regime.model';

@Component({
  selector: 'app-hero',
  imports: [NgFor, NgIf, RouterLink],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.scss',
})
export class HeroComponent {
  private readonly regimeService = inject(RegimeService);

  readonly regimes: Regime[] = this.regimeService.getAll();
  selected: Regime | null = this.regimes[0] ?? null;

  readonly trustPoints = [
    'Menus validés par diététicien',
    'Étiquette nutritionnelle sur chaque plat',
  ];

  select(regime: Regime): void {
    this.selected = regime;
  }
}
