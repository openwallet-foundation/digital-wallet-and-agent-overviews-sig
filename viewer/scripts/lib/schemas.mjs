// Generates the JSON schemas in /schemas from the normalized model.
import { schemaPath } from './model.mjs';

/**
 * @param {import('./model.mjs').Field} field
 * @param {Record<string, string[]>} idsByCategory ids of the technology categories, used as enums
 *   so editors can offer auto completion. References to entities (wallets, dependencies) are
 *   plain strings, so adding a wallet never changes a schema; they are checked by the validator.
 */
function fieldSchema(field, idsByCategory) {
  const base = {};
  if (field.title) base.title = field.title;
  if (field.description) base.description = field.description;
  const refSchema = to =>
    idsByCategory[to]?.length ? { type: 'string', enum: idsByCategory[to] } : { type: 'string' };

  switch (field.type) {
    case 'text':
    case 'longtext':
      return { ...base, type: 'string', minLength: 1, ...(field.maxLength && { maxLength: field.maxLength }) };
    case 'contact':
      return { ...base, type: 'string', minLength: 1 };
    case 'url':
      return { ...base, type: 'string', format: 'uri' };
    case 'boolean':
      return { ...base, type: 'boolean' };
    case 'date':
      return { ...base, type: 'string', format: 'date' };
    case 'flag':
      return {
        ...base,
        anyOf: [
          { type: 'boolean' },
          {
            type: 'object',
            additionalProperties: false,
            required: ['value'],
            properties: {
              value: { type: 'boolean' },
              description: { type: 'string', description: 'Explains the answer' },
            },
          },
        ],
      };
    case 'enum':
      return { ...base, type: 'string', enum: field.values.map(v => v.value) };
    case 'enum[]':
      return {
        ...base,
        type: 'array',
        uniqueItems: true,
        items: { type: 'string', enum: field.values.map(v => v.value) },
      };
    case 'text[]':
      return { ...base, type: 'array', items: { type: 'string', minLength: 1 } };
    case 'ref':
      return { ...base, ...refSchema(field.to) };
    case 'ref[]':
      return { ...base, type: 'array', uniqueItems: true, items: refSchema(field.to) };
    case 'link[]':
      return {
        ...base,
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'url'],
          properties: {
            name: { type: 'string', minLength: 1 },
            url: { type: 'string', format: 'uri' },
          },
        },
      };
    case 'contact[]':
      return {
        ...base,
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1 },
            contact: { type: 'string', description: 'URL or e-mail address' },
          },
        },
      };
    case 'support':
      return {
        ...base,
        type: 'array',
        items: {
          anyOf: [
            refSchema(field.to),
            {
              type: 'object',
              additionalProperties: false,
              required: ['id'],
              properties: {
                id: refSchema(field.to),
                version: { type: 'string', description: 'Supported version(s), e.g. "1.0" or "draft 13"' },
                note: { type: 'string', description: 'Additional remarks, e.g. limitations' },
                evidence: {
                  type: 'string',
                  format: 'uri',
                  description: 'Link proving the support, e.g. conformance test results or documentation',
                },
              },
            },
          ],
        },
      };
    default:
      throw new Error(`unknown field type ${field.type}`);
  }
}

/**
 * @param {import('./model.mjs').Collection} collection
 * @param {Record<string, string[]>} idsByCategory
 * @param {{repository: string, branch: string}} site
 */
export function collectionSchema(collection, idsByCategory, site) {
  const properties = {
    $schema: { type: 'string', description: 'Relative path to this schema, enables validation in editors' },
  };
  for (const field of collection.fields) {
    properties[field.key] = fieldSchema(field, idsByCategory);
  }
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: `https://raw.githubusercontent.com/${site.repository}/${site.branch}/${schemaPath(collection.id)}`,
    $comment: 'GENERATED from config/overview.yaml by `cd viewer && npm run data`. Do not edit by hand.',
    title: collection.title,
    ...(collection.description && { description: collection.description }),
    type: 'object',
    additionalProperties: false,
    required: collection.fields.filter(f => f.required).map(f => f.key),
    properties,
  };
}
