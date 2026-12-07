import {
  Component,
  DOCUMENT,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { LowerCasePipe, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MarkdownService } from 'ngx-markdown';
import { CatalogService } from '../catalog/catalog.service';
import { Collection, Field } from '../catalog/catalog.types';

/** A section of the page: the common category fields, a category or an entity */
export interface DefinitionSection {
  /** anchor and first url segment: 'common', a category id or an entity id */
  id: string;
  title: string;
  description?: string;
  definition?: string;
  /** list page of the collection */
  route?: string;
  fields: Field[];
  /** wallets only: the technology support fields added by the categories */
  support?: { definition?: string; fields: Field[] };
}

/** Section of the fields every category has */
export const COMMON_SECTION = 'common';

/** Titles of the previous, hand-written definitions that differ from the current ones */
const LEGACY_SECTIONS: Record<string, string> = {
  corevalues: COMMON_SECTION,
  walletagent: 'wallets',
  statusalgorithmstatusmanagement: 'status-managements',
};
const LEGACY_FIELDS: Record<string, string> = {
  identifiername: 'name',
  statusalgorithm: 'statusManagement',
  credentialprofiledescription: 'description',
  recognitionbygovernmentorganizations: 'governmentRecognition',
  unlinkabilityuncorrelatabilityblindsignatures: 'unlinkability',
  richschemassemantics: 'richSchemasSemantic',
  downloadsource: 'downloadSource',
  urlwebsite: 'urlWebsite',
  appstorelinks: 'urlAppStore',
  supportedtechnologies: 'credentialProfiles',
  imageurl: 'imageUrl',
};

/** lowercase letters and digits only, to compare titles of different spellings */
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const TYPE_LABELS: Record<string, string> = {
  text: 'text',
  longtext: 'text (multi-line)',
  url: 'URL',
  contact: 'URL or e-mail address',
  boolean: 'yes/no',
  date: 'date (YYYY-MM-DD)',
  flag: 'yes/no, optionally with a description explaining the answer',
  enum: 'one of the values',
  'enum[]': 'list of the values',
  'text[]': 'list of texts',
  'link[]': 'list of links (name, url)',
  'contact[]': 'list of contacts (name, contact)',
};

/**
 * Definitions of all categories, entities and their fields, generated from config/overview.yaml.
 *
 * Deep links: /definitions/<category or entity id>/<field key>. Links of the previous version
 * used titles (/definitions/Credential%20Format/Selective%20Disclosure) and are redirected.
 */
@Component({
  selector: 'app-definition',
  imports: [RouterModule, NgTemplateOutlet, LowerCasePipe],
  templateUrl: './definition.component.html',
  styleUrl: './definition.component.scss',
})
export class DefinitionComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private markdown = inject(MarkdownService);
  private document = inject(DOCUMENT);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  catalog = inject(CatalogService);

  readonly sections = this.buildSections();
  readonly configUrl = `https://github.com/${this.catalog.config.site.repository}/blob/${this.catalog.config.site.branch}/config/overview.yaml`;
  /** anchor of the highlighted field or section */
  readonly target = signal<string | undefined>(undefined);
  private html = new Map<string, string>();
  private rendered = false;

  constructor() {
    afterNextRender(() => {
      this.rendered = true;
      this.scrollToTarget();
    });
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const resource = params.get('resource');
      const id = params.get('id');
      if (!resource) {
        this.target.set(undefined);
        return;
      }
      const section = this.findSection(resource);
      if (!section) {
        this.target.set(undefined);
        return;
      }
      const found = id ? this.findField(section, id) : undefined;
      const canonical = found ? [found.section.id, found.field.key] : [section.id];
      if (canonical.join('/') !== [resource, id].filter(Boolean).join('/')) {
        // legacy link using titles, redirect to the canonical one
        this.router.navigate(['/definitions', ...canonical], { replaceUrl: true });
        return;
      }
      this.target.set(found ? this.anchor(found.section, found.field) : section.id);
      if (this.rendered) setTimeout(() => this.scrollToTarget());
    });
  }

  /** id of the element of a field */
  anchor(section: DefinitionSection, field: Field): string {
    return `${section.id}--${field.key}`;
  }

  /** Markdown of a definition as html; sanitized by Angular when bound to innerHTML */
  toHtml(markdown: string): string {
    let html = this.html.get(markdown);
    if (html === undefined) {
      const result = this.markdown.parse(markdown);
      html = typeof result === 'string' ? result : '';
      if (typeof result !== 'string') result.then(value => this.html.set(markdown, value));
      this.html.set(markdown, html);
    }
    return html;
  }

  /** Type of a field; for references followed by the target, see `targetTitle` */
  typeLabel(field: Field): string {
    if (field.type === 'ref') return 'reference to an entry of';
    if (field.type === 'ref[]') return 'list of references to';
    if (field.type === 'support') return 'list of supported';
    return TYPE_LABELS[field.type] ?? field.type;
  }

  targetTitle(field: Field): string {
    return this.collection(field.to)?.titlePlural ?? field.to ?? '';
  }

  private collection(id?: string): Collection | undefined {
    if (!id) return undefined;
    return (
      this.catalog.category(id) ?? (this.catalog.config.entities as Record<string, Collection>)[id]
    );
  }

  private buildSections(): DefinitionSection[] {
    const config = this.catalog.config;
    const common = config.commonCategoryFields ?? [];
    const commonKeys = new Set(common.map(f => f.key));
    const { wallets, dependencies } = config.entities;
    const caseStudies = config.entities['case-studies'];
    const entity = (c: Collection, route: string): DefinitionSection => ({
      id: c.id,
      title: c.title,
      description: c.description,
      definition: c.definition,
      route,
      fields: c.fields.filter(f => f.type !== 'support'),
    });
    return [
      {
        id: COMMON_SECTION,
        title: 'All technology categories',
        description: 'Fields every technology category has, in addition to its own fields.',
        fields: common,
      },
      ...config.categories.map(c => ({
        id: c.id,
        title: c.title,
        description: c.description,
        definition: c.definition,
        route: c.route,
        fields: c.fields.filter(f => !commonKeys.has(f.key)),
      })),
      {
        ...entity(wallets, '/wallets'),
        support: {
          definition: wallets.supportDefinition,
          fields: wallets.fields.filter(f => f.type === 'support'),
        },
      },
      entity(dependencies, '/dependencies'),
      entity(caseStudies, '/case-studies'),
    ];
  }

  /** Finds a section by id or title (also titles of the previous version) */
  private findSection(value: string): DefinitionSection | undefined {
    const decoded = decodeURIComponent(value);
    const key = normalize(decoded);
    return (
      this.sections.find(s => s.id === decoded) ??
      this.sections.find(
        s =>
          normalize(s.title) === key ||
          normalize(this.collection(s.id)?.titlePlural ?? '') === key ||
          s.id === LEGACY_SECTIONS[key]
      ) ??
      this.sections.find(s => s.id === this.catalog.category(decoded)?.id)
    );
  }

  /**
   * Finds a field by key or title. Fields every category has are found in the common section,
   * e.g. /definitions/credential-formats/status.
   */
  private findField(
    section: DefinitionSection,
    value: string
  ): { section: DefinitionSection; field: Field } | undefined {
    const decoded = decodeURIComponent(value);
    const key = normalize(decoded);
    const common = this.sections.find(s => s.id === COMMON_SECTION)!;
    // fields every category has are defined once, shared fields per category
    const candidates = this.catalog.category(section.id)
      ? [section, common]
      : section === common
        ? this.sections.filter(s => s === common || this.catalog.category(s.id))
        : [section];
    const matchers: ((f: Field) => boolean)[] = [
      f => f.key === decoded,
      f => normalize(f.title) === key || f.key === LEGACY_FIELDS[key],
      // titles that got more specific, e.g. "Standardization (Body, Process)"
      f => key.length > 3 && normalize(f.title).startsWith(key),
    ];
    for (const matches of matchers) {
      for (const s of candidates) {
        const field = [...s.fields, ...(s.support?.fields ?? [])].find(matches);
        if (field) return { section: s, field };
      }
    }
    return undefined;
  }

  private scrollToTarget() {
    const target = this.target();
    if (!this.isBrowser || !target) return;
    this.document.getElementById(target)?.scrollIntoView({ block: 'start' });
  }
}
