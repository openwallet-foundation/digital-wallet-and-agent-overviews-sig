import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterModule } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { filter, Subscription } from 'rxjs';
import { CaseStudiesListEmbeddedComponent } from '../../case-studies/case-studies-list-embedded/case-studies-list-embedded.component';
import { DependencyListEmbeddedComponent } from '../../dependencies/dependencies-list-embedded/dependencies-list-embedded.component';
import { CatalogService } from '../../catalog/catalog.service';
import { Category, Field, Wallet } from '../../catalog/catalog.types';
import { FieldValueComponent } from '../../catalog/field-value.component';
import { WalletsService } from '../wallets.service';

/** fields that are shown in the header instead of the attribute list */
const HEADER_FIELDS = [
  'name',
  'company',
  'companyUrl',
  'urlWebsite',
  'logo',
  'contact',
  'urlAppStore',
  'urlGooglePlayStore',
  'dependencies',
  'status',
  'lastReviewed',
];

@Component({
  selector: 'app-wallets-show',
  imports: [
    RouterModule,
    MatSnackBarModule,
    MatButtonModule,
    FlexLayoutModule,
    MatIconModule,
    MatListModule,
    MatTooltipModule,
    MatChipsModule,
    MatCardModule,
    CaseStudiesListEmbeddedComponent,
    DependencyListEmbeddedComponent,
    FieldValueComponent,
  ],
  templateUrl: './wallets-show.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './wallets-show.component.scss',
})
export class WalletsShowComponent implements OnInit, OnDestroy {
  walletsService = inject(WalletsService);
  catalog = inject(CatalogService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  wallet?: Wallet;
  logoError = true;
  invalid?: string;
  private routerSubscription?: Subscription;

  /** attributes shown in the overview list, taken from the config */
  attributes: Field[] = this.catalog.walletEntity.fields.filter(
    f => f.type !== 'support' && !HEADER_FIELDS.includes(f.key)
  );
  categories: Category[] = this.catalog.categories;

  async ngOnInit(): Promise<void> {
    this.routerSubscription = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.loadWallet());
    this.loadWallet();
    await this.walletsService.getErrors();
    if (this.wallet) this.invalid = this.walletsService.invalidEntry(this.wallet.id);
  }

  ngOnDestroy(): void {
    this.routerSubscription?.unsubscribe();
  }

  private loadWallet() {
    const id = this.route.snapshot.paramMap.get('id') as string;
    this.wallet = this.walletsService.find(id);
    if (!this.wallet) {
      this.router.navigate(['/wallets']).then(() => this.snackBar.open(`${id} not found`, 'Close'));
      return;
    }
    this.invalid = this.walletsService.invalidEntry(id);
  }

  supportField(category: Category) {
    return this.catalog.walletField(category.walletField)!;
  }

  supported(category: Category) {
    return this.wallet?.support[category.id] ?? [];
  }

  isStale() {
    return this.wallet ? this.catalog.isStale(this.wallet) : false;
  }

  getSupport(value?: string) {
    if (!value) return;
    if (value.includes('@') && !value.startsWith('http')) return `mailto:${value}`;
    return value;
  }

  share() {
    if (!navigator.share) {
      navigator.clipboard?.writeText(window.location.href);
      this.snackBar.open('Link copied to clipboard', 'Close', { duration: 3000 });
      return;
    }
    navigator.share({
      title: this.wallet?.name,
      text: `${this.wallet?.name} by ${this.wallet?.company}`,
      url: window.location.href,
    });
  }
}
