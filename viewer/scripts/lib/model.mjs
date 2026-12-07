// Loads config/overview.yaml, validates it and turns it into a normalized model that the
// rest of the tooling (schema generation, validation, catalog build) works with.
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const CONFIG_FILE = join(ROOT, 'config/overview.yaml');
export const CONFIG_SCHEMA_FILE = join(ROOT, 'config/overview.schema.json');
export const DATA_DIR = join(ROOT, 'data');
export const SCHEMA_DIR = join(ROOT, 'schemas');

/** Default pattern for ids (= file names without .json) */
export const DEFAULT_ID_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';

/**
 * @typedef {object} Field
 * @property {string} key
 * @property {string} type
 * @property {string} title
 * @property {string} [description]
 * @property {string} [definition]  long-form markdown for the definitions page
 * @property {boolean} [required]
 * @property {boolean} [filter]
 * @property {string} [to]
 * @property {{value: string, label: string, description?: string}[]} [values]
 * @property {number} [maxLength]
 * @property {unknown} [default]
 *
 * @typedef {object} Collection
 * @property {string} id             folder name in /data, also the schema file name
 * @property {'category'|'entity'} kind
 * @property {string} title
 * @property {string} titlePlural
 * @property {string} [description]
 * @property {string} [definition]   long-form markdown for the definitions page
 * @property {string} [supportDefinition]  wallets only: explains the technology support fields
 * @property {string} [walletField]  categories only
 * @property {string} [route]        categories only
 * @property {boolean} [inheritReferences]
 * @property {string} idPattern
 * @property {Field[]} fields
 * @property {{columns: string[]}} [table]
 */

/**
 * Reads and validates the configuration.
 * @returns {{ raw: any, site: any, freshness: any, commonCategoryFields: Field[], categories: Collection[], entities: Record<string, Collection>, collections: Collection[] }}
 */
export function loadModel() {
  const raw = parse(readFileSync(CONFIG_FILE, 'utf8'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(JSON.parse(readFileSync(CONFIG_SCHEMA_FILE, 'utf8')));
  if (!validate(raw)) {
    throw new Error(
      `config/overview.yaml is invalid:\n${validate.errors
        .map(e => `  ${e.instancePath || '/'} ${e.message}`)
        .join('\n')}`
    );
  }

  const toFields = (map = {}) => Object.entries(map).map(([key, field]) => ({ key, ...field }));
  const problems = [];

  /** @type {Collection[]} */
  const categories = raw.categories.map(cat => {
    const shared = (cat.use ?? []).map(name => {
      const field = raw.sharedFields?.[name];
      if (!field) problems.push(`category ${cat.id}: unknown shared field "${name}"`);
      return { key: name, ...field };
    });
    const fields = [...toFields(raw.commonCategoryFields), ...shared, ...toFields(cat.fields)];
    // `to: self` points to the own category
    fields.forEach(f => {
      if (f.to === 'self') f.to = cat.id;
    });
    return {
      id: cat.id,
      kind: 'category',
      title: cat.title,
      titlePlural: cat.titlePlural,
      description: cat.description,
      definition: cat.definition,
      walletField: cat.walletField,
      route: cat.route ?? `/resources/${cat.id}`,
      inheritReferences: cat.inheritReferences ?? false,
      idPattern: DEFAULT_ID_PATTERN,
      fields: dedupeFields(fields, cat.id, problems),
    };
  });

  /** @type {Record<string, Collection>} */
  const entities = {};
  for (const [id, entity] of Object.entries(raw.entities)) {
    entities[id] = {
      id,
      kind: 'entity',
      title: entity.title,
      titlePlural: entity.titlePlural,
      description: entity.description,
      definition: entity.definition,
      supportDefinition: entity.supportDefinition,
      idPattern: entity.idPattern ?? DEFAULT_ID_PATTERN,
      fields: toFields(entity.fields),
      table: entity.table,
    };
  }

  // every category adds a "support" field to the wallets
  for (const cat of categories) {
    if (entities.wallets.fields.some(f => f.key === cat.walletField)) {
      problems.push(`walletField "${cat.walletField}" of ${cat.id} collides with a wallet field`);
    }
    entities.wallets.fields.push({
      key: cat.walletField,
      type: 'support',
      to: cat.id,
      title: cat.titlePlural,
      filter: true,
      description: `Supported ${cat.titlePlural.toLowerCase()}. Each entry is an id of data/${cat.id} or an object { id, version, note, evidence }.`,
    });
  }

  const collections = [...categories, ...Object.values(entities)];
  const ids = new Set(collections.map(c => c.id));
  for (const c of collections) {
    for (const f of c.fields) {
      if (f.to && !ids.has(f.to)) problems.push(`${c.id}.${f.key}: unknown reference target "${f.to}"`);
    }
  }
  const walletColumns = entities.wallets.table?.columns ?? [];
  const knownColumns = new Set([
    ...entities.wallets.fields.map(f => f.key),
    ...categories.map(c => c.id),
    'apps',
    'caseStudies',
  ]);
  walletColumns
    .filter(c => !knownColumns.has(c))
    .forEach(c => problems.push(`wallets.table.columns: unknown column "${c}"`));

  if (problems.length) {
    throw new Error(`config/overview.yaml is inconsistent:\n  ${problems.join('\n  ')}`);
  }
  return {
    raw,
    site: raw.site,
    freshness: raw.freshness,
    commonCategoryFields: toFields(raw.commonCategoryFields),
    categories, entities, collections };
}

function dedupeFields(fields, owner, problems) {
  const seen = new Set();
  for (const f of fields) {
    if (seen.has(f.key)) problems.push(`${owner}: field "${f.key}" is defined twice`);
    seen.add(f.key);
  }
  return fields;
}

/**
 * Path of the schema file of a collection, relative to the repository root.
 * @param {string} id
 */
export function schemaPath(id) {
  return `schemas/${id}.json`;
}

/** Value of `$schema` inside a data file */
export function schemaRef(id) {
  return `../../${schemaPath(id)}`;
}
