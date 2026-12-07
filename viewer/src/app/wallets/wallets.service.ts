import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from '../catalog/catalog.service';
import { Field, Wallet } from '../catalog/catalog.types';
import { CaseStudiesService } from '../case-studies/case-studies.service';
import { DependenciesService } from '../dependencies/dependencies.service';

type ErrorFile = Record<
  'wallets' | 'case-studies' | 'dependencies',
  Record<string, Record<string, string>>
>;

/** Filter of the wallet list: field key -> selected value(s) */
export type WalletFilter = Record<string, string | string[] | null | undefined>;

export type ColumnKind = 'name' | 'company' | 'apps' | 'caseStudies' | 'field';

export interface WalletColumn {
  id: string;
  title: string;
  tooltip?: string;
  kind: ColumnKind;
  field?: Field;
}

@Injectable({
  providedIn: 'root',
})
export class WalletsService {
  private httpClient = inject(HttpClient);
  private caseStudiesService = inject(CaseStudiesService);
  private dependenciesService = inject(DependenciesService);
  readonly catalog = inject(CatalogService);

  private errors?: Record<string, Record<string, string>>;
  private errorsRequest?: Promise<Record<string, Record<string, string>>>;

  loadWallets(): Wallet[] {
    return this.catalog.wallets;
  }

  find(id: string) {
    return this.catalog.wallet(id);
  }

  getCompany(id: string) {
    return this.find(id)?.company;
  }

  getCaseStudies(wallet: Wallet) {
    return this.caseStudiesService.getByWallet(wallet);
  }

  getDependencies(wallet: Wallet) {
    return this.dependenciesService.getByWallet(wallet);
  }

  /** Field of a wallet: attribute key or category id (mapped to its support field) */
  field(keyOrCategory: string): Field | undefined {
    const category = this.catalog.category(keyOrCategory);
    return this.catalog.walletField(category?.walletField ?? keyOrCategory);
  }

  /** Value of a field, support fields are read from wallet.support */
  value(wallet: Wallet, field: Field): unknown {
    return field.type === 'support' ? wallet.support[field.to!] : wallet[field.key];
  }

  getTooltip(key: string) {
    return this.field(key)?.description ?? '';
  }

  /** Columns of the table as configured in config/overview.yaml */
  columns(): WalletColumn[] {
    const ids = this.catalog.walletEntity.table?.columns ?? ['name', 'company'];
    return ids.map(id => {
      switch (id) {
        case 'name':
        case 'company':
          return { id, kind: id, title: this.field(id)!.title, tooltip: this.getTooltip(id) };
        case 'apps':
          return {
            id,
            kind: 'apps',
            title: 'Apps',
            tooltip: 'Links to the app stores and web app',
          };
        case 'caseStudies':
          return {
            id,
            kind: 'caseStudies',
            title: 'Case Studies',
            tooltip: 'Number of case studies',
          };
        default: {
          const field = this.field(id)!;
          return { id, kind: 'field', title: field.title, tooltip: field.description, field };
        }
      }
    });
  }

  /** Fields offered in the filter dialog */
  filterFields(): Field[] {
    return this.catalog.walletEntity.fields.filter(f => f.filter);
  }

  /** Options of a filter field */
  options(field: Field): { value: string; label: string }[] {
    if (field.type === 'boolean') {
      return [
        { value: 'true', label: 'Yes' },
        { value: 'false', label: 'No' },
      ];
    }
    if (field.type === 'support' || field.type === 'ref[]') {
      if (field.to === 'dependencies') {
        return this.dependenciesService
          .getDependencies()
          .map(d => ({ value: d.id, label: d.name }));
      }
      return this.catalog
        .entries(field.to!)
        .map(e => ({
          value: e.id,
          label: e.status === 'current' ? e.name : `${e.name} (${e.status})`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    return (field.values ?? []).map(v => ({ value: v.value, label: v.label }));
  }

  /** Whether the wallet matches all active filters */
  matches(wallet: Wallet, filter: WalletFilter): boolean {
    return Object.entries(filter).every(([key, selected]) => {
      if (selected === null || selected === undefined || selected === '') return true;
      if (Array.isArray(selected) && selected.length === 0) return true;
      const field = this.catalog.walletField(key);
      if (!field) return true;
      const value = this.value(wallet, field);
      switch (field.type) {
        case 'boolean':
          return String(value ?? false) === selected;
        case 'enum':
          return Array.isArray(selected) ? selected.includes(value as string) : value === selected;
        case 'support':
          return (selected as string[]).every(id =>
            (value as { id: string }[] | undefined)?.some(s => s.id === id)
          );
        default:
          return (selected as string[]).every(v => (value as string[] | undefined)?.includes(v));
      }
    });
  }

  /** Human readable description of the active filters */
  describeFilter(filter: WalletFilter): string[] {
    return Object.entries(filter).flatMap(([key, selected]) => {
      const field = this.catalog.walletField(key);
      if (!field || selected === null || selected === undefined || selected === '') return [];
      const values = Array.isArray(selected) ? selected : [selected];
      if (values.length === 0) return [];
      const options = this.options(field);
      const labels = values.map(v => options.find(o => o.value === v)?.label ?? v);
      return [`${field.title}: ${labels.join(', ')}`];
    });
  }

  /** Value used to sort a column */
  sortValue(wallet: Wallet, column: WalletColumn): string | number {
    const empty = '￰';
    switch (column.kind) {
      case 'name':
        return wallet.name;
      case 'company':
        return wallet.company ?? empty;
      case 'apps':
        return wallet.urlGooglePlayStore ?? wallet.urlAppStore ?? wallet.urlWebApp ?? empty;
      case 'caseStudies':
        return this.getCaseStudies(wallet).length;
    }
    const field = column.field!;
    const value = this.value(wallet, field);
    if (value === undefined || value === null || value === '') return empty;
    if (field.type === 'boolean') return value ? '0' : '1';
    if (field.type === 'support') {
      const list = value as { id: string }[];
      return list.length
        ? list.map(s => this.catalog.entryName(field.to!, s.id)).join(', ')
        : empty;
    }
    if (Array.isArray(value)) return value.length ? value.join(', ') : empty;
    return String(value);
  }

  /**
   * Errors found by the weekly link checker, published on the "errors" branch.
   */
  invalidEntry(id: string) {
    if (!this.errors?.[id]) return '';
    return Object.keys(this.errors[id])
      .map(key => `${key}: ${this.errors![id][key]}`)
      .join(', ');
  }

  getErrors(): Promise<Record<string, Record<string, string>>> {
    if (this.errors) return Promise.resolve(this.errors);
    const { repository } = this.catalog.config.site;
    this.errorsRequest ??= firstValueFrom(
      this.httpClient.get<ErrorFile>(
        `https://raw.githubusercontent.com/${repository}/refs/heads/errors/errors.json`
      )
    )
      .then(res => (this.errors = res.wallets ?? {}))
      .catch(() => (this.errors = {}));
    return this.errorsRequest;
  }
}
