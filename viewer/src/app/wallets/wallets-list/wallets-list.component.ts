import {
  AfterViewInit,
  Component,
  Input,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatChipsModule } from '@angular/material/chips';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Wallet } from '../../catalog/catalog.types';
import { CatalogService } from '../../catalog/catalog.service';
import { FieldValueComponent } from '../../catalog/field-value.component';
import { WalletColumn, WalletFilter, WalletsService } from '../wallets.service';
import { WalletsListFilterComponent } from '../wallets-list-filter/wallets-list-filter.component';
import { WalletsAddComponent } from '../wallets-add/wallets-add.component';

@Component({
  selector: 'app-wallets-list',
  imports: [
    CommonModule,
    RouterModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatTooltipModule,
    MatSortModule,
    FlexLayoutModule,
    MatDialogModule,
    MatChipsModule,
    MatSlideToggleModule,
    FieldValueComponent,
  ],
  templateUrl: './wallets-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './wallets-list.component.scss',
})
export class WalletsListComponent implements OnInit, AfterViewInit {
  walletsService = inject(WalletsService);
  catalog = inject(CatalogService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly platformId = inject(PLATFORM_ID);

  /** when set, only these wallets are shown (embedded mode) */
  @Input() wallets?: Wallet[];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dataSource = new MatTableDataSource<Wallet>();
  columns: WalletColumn[] = this.walletsService.columns();
  displayedColumns: string[] = this.columns.map(c => c.id);
  filter: WalletFilter = {};
  /** hide entries that are deprecated or discontinued */
  activeOnly = true;
  mobile = true;
  private base?: Wallet[];

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.breakpointObserver
        .observe([Breakpoints.XSmall])
        .subscribe(res => (this.mobile = res.matches));
    }
  }

  ngOnInit() {
    this.walletsService.getErrors();
    this.route.fragment.subscribe(fragment => {
      if (fragment === 'add') {
        this.addWallet();
        this.filter = {};
      } else {
        try {
          this.filter = JSON.parse(fragment ?? '{}');
        } catch {
          this.filter = {};
        }
      }
      this.loadWallets();
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
    this.dataSource.sortData = (data, sort: MatSort) => {
      // no sort direction: keep the shuffled order
      if (!sort.active || sort.direction === '') return data;
      const column = this.columns.find(c => c.id === sort.active)!;
      const factor = sort.direction === 'asc' ? 1 : -1;
      const isEmpty = (v: string | number) => v === '￰';
      return data.sort((a, b) => {
        const valueA = this.walletsService.sortValue(a, column);
        const valueB = this.walletsService.sortValue(b, column);
        // empty values are always at the end
        if (isEmpty(valueA) !== isEmpty(valueB)) return isEmpty(valueA) ? 1 : -1;
        if (typeof valueA === 'string' && typeof valueB === 'string') {
          return valueA.toLowerCase().localeCompare(valueB.toLowerCase()) * factor;
        }
        return (valueA < valueB ? -1 : valueA > valueB ? 1 : 0) * factor;
      });
    };
    this.dataSource.paginator = this.paginator;
  }

  addWallet() {
    this.dialog.open(WalletsAddComponent, { disableClose: true });
  }

  countCaseStudies(wallet: Wallet): number {
    return this.walletsService.getCaseStudies(wallet).length;
  }

  openFilter() {
    this.dialog
      .open<WalletsListFilterComponent, WalletFilter>(WalletsListFilterComponent, {
        data: this.filter,
      })
      .afterClosed()
      .subscribe((res?: WalletFilter) => {
        if (!res) return;
        this.applyFilter(res);
      });
  }

  removeFilter(key: string) {
    const rest = { ...this.filter };
    delete rest[key];
    this.applyFilter(rest);
  }

  private applyFilter(filter: WalletFilter) {
    const reduced = Object.fromEntries(
      Object.entries(filter).filter(
        ([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)
      )
    );
    this.router.navigate([], {
      relativeTo: this.route,
      fragment: Object.keys(reduced).length ? JSON.stringify(reduced) : undefined,
    });
  }

  toggleActiveOnly() {
    this.activeOnly = !this.activeOnly;
    this.loadWallets();
  }

  activeFilters() {
    return Object.keys(this.filter)
      .map(key => ({
        key,
        label: this.walletsService.describeFilter({ [key]: this.filter[key] })[0],
      }))
      .filter(f => f.label);
  }

  private loadWallets() {
    // shuffle once to give all wallets equal visibility
    this.base ??= this.shuffleArray([...(this.wallets ?? this.walletsService.loadWallets())]);
    let values = this.base.filter(w => this.walletsService.matches(w, this.filter));
    if (this.activeOnly && !this.wallets) values = values.filter(w => w.status === 'active');
    this.dataSource.data = values;
  }

  /** Fisher-Yates shuffle */
  private shuffleArray<T>(array: T[]): T[] {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  isInvalid(wallet: Wallet) {
    return this.walletsService.invalidEntry(wallet.id) !== '';
  }
}
