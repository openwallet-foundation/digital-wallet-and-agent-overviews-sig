// Loads, validates and links all files in /data based on the model.
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, ROOT, schemaRef } from './model.mjs';
import { collectionSchema } from './schemas.mjs';

/**
 * @typedef {{ file: string, message: string }} Problem
 * @typedef {{ id: string, file: string, data: Record<string, any> }} Entry
 */

/**
 * Reads all entries of a collection.
 * @param {import('./model.mjs').Collection} collection
 * @param {Problem[]} errors
 * @returns {Entry[]}
 */
function readCollection(collection, errors) {
  const dir = join(DATA_DIR, collection.id);
  if (!existsSync(dir)) {
    errors.push({ file: `data/${collection.id}`, message: 'folder is missing (defined in config/overview.yaml)' });
    return [];
  }
  const pattern = new RegExp(collection.idPattern);
  return readdirSync(dir)
    .filter(f => !f.startsWith('.'))
    .sort()
    .flatMap(name => {
      const file = `data/${collection.id}/${name}`;
      if (!name.endsWith('.json')) {
        errors.push({ file, message: 'only .json files are allowed' });
        return [];
      }
      const id = name.slice(0, -5);
      if (!pattern.test(id)) {
        errors.push({ file, message: `file name must match ${collection.idPattern} (lowercase, dash separated)` });
      }
      try {
        return [{ id, file, data: JSON.parse(readFileSync(join(ROOT, file), 'utf8')) }];
      } catch (e) {
        errors.push({ file, message: `invalid JSON: ${e.message}` });
        return [];
      }
    });
}

/** Normalizes a support value (string or object) to an object */
export function supportId(value) {
  return typeof value === 'string' ? value : value?.id;
}

/**
 * Loads and validates everything. Never throws on invalid data, collects problems instead.
 * @param {ReturnType<import('./model.mjs').loadModel>} model
 */
export function loadData(model) {
  /** @type {Problem[]} */
  const errors = [];
  /** @type {Problem[]} */
  const warnings = [];

  /** @type {Record<string, Entry[]>} */
  const entries = {};
  for (const collection of model.collections) {
    entries[collection.id] = readCollection(collection, errors);
  }
  /** @type {Record<string, Set<string>>} */
  const ids = Object.fromEntries(
    Object.entries(entries).map(([id, list]) => [id, new Set(list.map(e => e.id))])
  );
  const idsByCategory = Object.fromEntries(model.categories.map(c => [c.id, [...ids[c.id]].sort()]));

  // schema validation
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const schemas = {};
  for (const collection of model.collections) {
    const schema = collectionSchema(collection, idsByCategory, model.site);
    schemas[collection.id] = schema;
    const validate = ajv.compile(schema);
    for (const entry of entries[collection.id]) {
      if (!validate(entry.data)) {
        for (const e of validate.errors) {
          // anyOf produces noisy sub errors, only report the meaningful ones
          if (e.keyword === 'anyOf') continue;
          const detail = e.params?.allowedValues ? ` (${e.params.allowedValues.slice(0, 8).join(', ')}${e.params.allowedValues.length > 8 ? ', ...' : ''})` : e.params?.additionalProperty ? ` "${e.params.additionalProperty}"` : '';
          errors.push({ file: entry.file, message: `${e.instancePath || '/'} ${e.message}${detail}` });
        }
      }
      const expected = schemaRef(collection.id);
      if (entry.data.$schema !== expected) {
        errors.push({ file: entry.file, message: `"$schema" must be "${expected}"` });
      }
    }
  }

  // reference and consistency checks
  const today = new Date().toISOString().slice(0, 10);
  for (const collection of model.collections) {
    const names = new Map();
    for (const entry of entries[collection.id]) {
      for (const field of collection.fields) {
        const value = entry.data[field.key];
        if (value === undefined) continue;
        if (field.type === 'ref' || field.type === 'ref[]' || field.type === 'support') {
          const values = Array.isArray(value) ? value.map(supportId) : [value];
          for (const v of values) {
            if (typeof v === 'string' && !ids[field.to]?.has(v)) {
              errors.push({ file: entry.file, message: `${field.key}: "${v}" does not exist in data/${field.to}` });
            }
          }
          if (field.type === 'support') {
            const seen = values.filter((v, i) => values.indexOf(v) !== i);
            seen.forEach(v => errors.push({ file: entry.file, message: `${field.key}: "${v}" is listed twice` }));
          }
        }
        if (field.type === 'date' && typeof value === 'string' && value > today) {
          errors.push({ file: entry.file, message: `${field.key}: date ${value} is in the future` });
        }
      }
      // names must be unique within a category
      const name = entry.data.name;
      if (collection.kind === 'category' && name) {
        if (names.has(name)) {
          errors.push({ file: entry.file, message: `name "${name}" is already used by ${names.get(name)}` });
        }
        names.set(name, entry.file);
      }
      if (entry.data.supersededBy && (entry.data.status ?? 'current') === 'current') {
        warnings.push({ file: entry.file, message: 'has supersededBy but status is "current"' });
      }
    }
  }

  // wallet specific checks
  for (const wallet of entries.wallets ?? []) {
    const logo = wallet.data.logo;
    if (logo && !/^https?:\/\//.test(logo) && !existsSync(join(ROOT, 'viewer/src/assets', logo))) {
      errors.push({ file: wallet.file, message: `logo "${logo}" not found in viewer/src/assets` });
    }
    if (wallet.data.openSource && !wallet.data.downloadSource) {
      warnings.push({ file: wallet.file, message: 'openSource is true but downloadSource is missing' });
    }
  }

  return { entries, ids, idsByCategory, schemas, errors, warnings };
}
