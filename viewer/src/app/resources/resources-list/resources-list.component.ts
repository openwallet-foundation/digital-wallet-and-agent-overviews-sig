import {
  AfterViewInit,
  Component,
  OnInit,
  ViewChild,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { CatalogService } from '../../catalog/catalog.service';
import { Category, CategoryEntry, Field, Flag } from '../../catalog/catalog.types';
import { FieldValueComponent } from '../../catalog/field-value.component';
import { FlagFilterComponent, FlagFilterData } from '../flag-filter/flag-filter.component';

export interface Column {
  /** unique id: field key, or "<refField>.<field>" for fields of referenced entries */
  id: string;
  title: string;
  tooltip: string;
  field: Field;
  /** set for columns of referenced entries */
  via?: Field;
}

type Row = CategoryEntry & { wallets: number };

/**
 * Table of all entries of a technology category. Fields of referenced categories
 * (e.g. the credential format of a credential profile) are added as extra columns.
 */
@Component({
  selector: 'app-resources-list',
  imports: [
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatIconModule,
    MatTooltipModule,
    MatButtonModule,
    MatChipsModule,
    MatSlideToggleModule,
    RouterModule,
    FieldValueComponent,
  ],
  templateUrl: './resources-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./resources-list.component.scss'],
})
export class ResourcesListComponent implements OnInit, AfterViewInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  catalog = inject(CatalogService);

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  category?: Category;
  columns: Column[] = [];
  displayedColumns: string[] = [];
  dataSource = new MatTableDataSource<Row>();
  /** ids of flag columns that must be true */
  filter: string[] = [];
  currentOnly = false;

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const param = this.route.snapshot.data['category'] ?? params.get('category');
      const category = this.catalog.category(param);
      if (!category) {
        this.router.navigate(['/']);
        return;
      }
      if (!this.route.snapshot.data['category'] && category.id !== param) {
        // legacy url, e.g. /resources/Credential%20Format
        this.router.navigate([category.route], { replaceUrl: true });
        return;
      }
      this.category = category;
      this.filter = [];
      this.buildColumns();
      this.load();
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.dataSource.sortingDataAccessor = (row, id) => {
      if (id === 'name') return row.name.toLowerCase();
      if (id === 'wallets') return row.wallets;
      const column = this.columns.find(c => c.id === id);
      const value = column ? this.value(row, column) : undefined;
      if (value === undefined || value === null) return '￰';
      if (typeof value === 'object' && 'value' in (value as object)) {
        return (value as { value: boolean }).value ? '0' : '1';
      }
      if (typeof value === 'boolean') return value ? '0' : '1';
      return String(value).toLowerCase();
    };
  }

  private buildColumns() {
    const category = this.category!;
    const columns: Column[] = [];
    for (const field of this.catalog.detailFields(category)) {
      columns.push({ id: field.key, title: field.title, tooltip: field.description ?? '', field });
      const target = field.type === 'ref' ? this.catalog.category(field.to) : undefined;
      if (target && target.id !== category.id) {
        for (const sub of this.catalog.detailFields(target)) {
          columns.push({
            id: `${field.key}.${sub.key}`,
            title: `${field.title} – ${sub.title}`,
            tooltip: sub.description ?? '',
            field: sub,
            via: field,
          });
        }
      }
    }
    this.columns = columns;
    this.displayedColumns = ['name', ...columns.map(c => c.id), 'wallets'];
  }

  private load() {
    const category = this.category!;
    this.dataSource.data = this.catalog
      .entries(category.id)
      .filter(e => !this.currentOnly || e.status === 'current')
      .map(e => ({ ...e, wallets: this.catalog.walletsSupporting(category.id, e.id).length }))
      .filter(row =>
        this.filter.every(id => {
          const column = this.columns.find(c => c.id === id);
          return column && this.catalog.flagValue(this.value(row, column) as Flag) === true;
        })
      );
  }

  value(row: CategoryEntry, column: Column): unknown {
    if (!column.via) return row[column.field.key];
    const ref = row[column.via.key] as string | undefined;
    return ref ? this.catalog.entry(column.via.to!, ref)?.[column.field.key] : undefined;
  }

  filterable(): Column[] {
    return this.columns.filter(c => c.field.type === 'flag' || c.field.type === 'boolean');
  }

  openFilter() {
    this.dialog
      .open<FlagFilterComponent, FlagFilterData, string[]>(FlagFilterComponent, {
        data: { columns: this.filterable(), selected: this.filter },
        minWidth: '400px',
      })
      .afterClosed()
      .subscribe(selected => {
        if (!selected) return;
        this.filter = selected;
        this.load();
      });
  }

  removeFilter(id: string) {
    this.filter = this.filter.filter(f => f !== id);
    this.load();
  }

  toggleCurrentOnly() {
    this.currentOnly = !this.currentOnly;
    this.load();
  }

  columnTitle(id: string) {
    return this.columns.find(c => c.id === id)?.title ?? id;
  }
}
