import { Injectable } from '@angular/core';
import catalogJson from '../../generated/catalog.json';
import {
  Catalog,
  Category,
  CategoryEntry,
  Collection,
  Field,
  Flag,
  Support,
  Wallet,
} from './catalog.types';

const catalog = catalogJson as unknown as Catalog;

/** Columns of the wallet table that are not fields */
export const VIRTUAL_COLUMNS = ['apps', 'caseStudies'] as const;

/**
 * Access to the generated catalog. Everything the viewer displays is derived from here,
 * so adding a category or a field to config/overview.yaml needs no change in the viewer.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  readonly catalog = catalog;
  readonly config = catalog.config;

  /** technology categories in the configured order */
  get categories(): Category[] {
    return this.config.categories;
  }

  /** all categories except the ones with their own page (credential profiles) */
  get resourceCategories(): Category[] {
    return this.categories.filter(c => c.route.startsWith('/resources/'));
  }

  get walletEntity() {
    return this.config.entities.wallets;
  }

  get wallets(): Wallet[] {
    return catalog.wallets;
  }

  /**
   * Finds a category by its id. Titles are accepted as well, so links of the previous
   * version (e.g. /resources/Credential%20Format/...) keep working.
   */
  category(idOrTitle: string | null | undefined): Category | undefined {
    if (!idOrTitle) return undefined;
    const value = decodeURIComponent(idOrTitle).toLowerCase();
    const legacy: Record<string, string> = {
      'status algorithm': 'status-managements',
      'key management (issuer)': 'key-managements',
      'key management (holder)': 'key-managements',
    };
    return this.categories.find(
      c =>
        c.id === value ||
        c.title.toLowerCase() === value ||
        c.titlePlural.toLowerCase() === value ||
        c.id === legacy[value]
    );
  }

  /** Category of a wallet support field */
  categoryOfField(field: Field): Category | undefined {
    return field.to ? this.category(field.to) : undefined;
  }

  entries(categoryId: string): CategoryEntry[] {
    return Object.values(catalog.categories[categoryId] ?? {});
  }

  /** Finds an entry by id, or by name for links of the previous version */
  entry(categoryId: string, idOrName: string | null | undefined): CategoryEntry | undefined {
    if (!idOrName) return undefined;
    const entries = catalog.categories[categoryId];
    if (!entries) return undefined;
    const value = decodeURIComponent(idOrName);
    return (
      entries[value] ??
      Object.values(entries).find(e => e.name.toLowerCase() === value.toLowerCase())
    );
  }

  /** Display name of a referenced entry; falls back to the id */
  entryName(collectionId: string, id: string): string {
    if (collectionId === 'wallets') return this.wallet(id)?.name ?? id;
    if (collectionId === 'dependencies')
      return catalog.dependencies.find(d => d.id === id)?.name ?? id;
    return catalog.categories[collectionId]?.[id]?.name ?? id;
  }

  /** Router link to an entry of any collection */
  entryLink(collectionId: string, id: string): string[] {
    if (collectionId === 'wallets') return ['/wallets', id];
    if (collectionId === 'dependencies') return ['/dependencies', id];
    if (collectionId === 'case-studies') return ['/case-studies', id];
    const category = this.category(collectionId);
    return category ? [category.route, id] : [];
  }

  /** Fields of a category that describe the technology (without name and lifecycle) */
  detailFields(collection: Collection): Field[] {
    return collection.fields.filter(f => !['name', 'status', 'supersededBy'].includes(f.key));
  }

  walletField(key: string): Field | undefined {
    return this.walletEntity.fields.find(f => f.key === key);
  }

  wallet(id: string): Wallet | undefined {
    return catalog.wallets.find(w => w.id === id);
  }

  /** wallets that support the given entry (directly or via a profile) */
  walletsSupporting(categoryId: string, entryId: string): Wallet[] {
    return catalog.wallets.filter(w => w.support[categoryId]?.some(s => s.id === entryId));
  }

  /** entries of other categories referencing this entry, e.g. profiles using a format */
  referencedBy(categoryId: string, entryId: string) {
    const result: { category: Category; field: Field; entry: CategoryEntry }[] = [];
    for (const category of this.categories) {
      for (const field of category.fields.filter(f => f.type === 'ref' && f.to === categoryId)) {
        for (const entry of this.entries(category.id).filter(e => e[field.key] === entryId)) {
          result.push({ category, field, entry });
        }
      }
    }
    return result;
  }

  /** Label of an enum value */
  enumLabel(field: Field, value: string): string {
    return field.values?.find(v => v.value === value)?.label ?? value;
  }

  flagValue(value: Flag | undefined): boolean | undefined {
    if (value === undefined || value === null) return undefined;
    return typeof value === 'boolean' ? value : value.value;
  }

  /** Whether the entry was not reviewed within the configured period */
  isStale(wallet: Wallet, now = new Date()): boolean {
    if (!wallet.lastReviewed) return true;
    const limit = new Date(now);
    limit.setMonth(limit.getMonth() - this.config.freshness.staleAfterMonths);
    return new Date(wallet.lastReviewed) < limit;
  }

  supportLabel(categoryId: string, support: Support): string {
    const name = this.entryName(categoryId, support.id);
    return support.version ? `${name} (${support.version})` : name;
  }

  supportTooltip(support: Support): string {
    const parts: string[] = [];
    if (support.via?.length) {
      parts.push(
        `implied by ${support.via.map(id => this.entryName(this.profileCategoryId, id)).join(', ')}`
      );
    }
    if (support.note) parts.push(support.note);
    return parts.join(' – ');
  }

  /** id of the category whose references are inherited by wallets (credential profiles) */
  get profileCategoryId(): string {
    return this.categories.find(c => c.inheritReferences)?.id ?? 'credential-profiles';
  }

  /** Logo url: absolute url or path relative to the assets folder */
  logo(url?: string): string | undefined {
    if (!url) return undefined;
    return url.startsWith('http') ? url : `assets/${url}`;
  }

  /** link to edit a file of a collection on GitHub */
  newFileUrl(collectionId: string): string {
    const { repository, branch } = this.config.site;
    return `https://github.com/${repository}/new/${branch}/data/${collectionId}`;
  }
}
