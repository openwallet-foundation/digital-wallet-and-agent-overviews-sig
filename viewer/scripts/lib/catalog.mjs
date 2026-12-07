// Builds the catalog consumed by the viewer and the public API files.
import { supportId } from './data.mjs';

const stripSchema = ({ $schema, ...rest }) => rest;

/**
 * @param {ReturnType<import('./model.mjs').loadModel>} model
 * @param {ReturnType<import('./data.mjs').loadData>} data
 */
export function buildCatalog(model, data) {
  const { repository, branch } = model.site;
  const github = `https://github.com/${repository}`;

  /** @type {Record<string, Record<string, any>>} */
  const categories = {};
  for (const cat of model.categories) {
    categories[cat.id] = Object.fromEntries(
      data.entries[cat.id].map(e => [
        e.id,
        {
          id: e.id,
          ...stripSchema(e.data),
          status: e.data.status ?? 'current',
          editUrl: `${github}/edit/${branch}/${e.file}`,
        },
      ])
    );
  }

  const wallets = data.entries.wallets.map(entry => {
    const { $schema, ...wallet } = entry.data;
    /** @type {Record<string, {id: string, version?: string, note?: string, evidence?: string, via?: string[]}[]>} */
    const support = {};
    for (const cat of model.categories) {
      const values = wallet[cat.walletField] ?? [];
      delete wallet[cat.walletField];
      support[cat.id] = values.map(v => (typeof v === 'string' ? { id: v } : { ...v }));
    }
    // a supported profile implies support of the referenced technologies
    for (const cat of model.categories.filter(c => c.inheritReferences)) {
      for (const { id } of support[cat.id]) {
        const profile = categories[cat.id][id];
        if (!profile) continue;
        for (const field of cat.fields.filter(f => f.type === 'ref' && f.to !== cat.id)) {
          const target = profile[field.key];
          if (!target || !support[field.to]) continue;
          const existing = support[field.to].find(s => s.id === target);
          if (existing) {
            if (existing.via) existing.via = [...new Set([...existing.via, id])];
          } else {
            support[field.to].push({ id: target, via: [id] });
          }
        }
      }
    }
    return {
      id: entry.id,
      ...wallet,
      status: wallet.status ?? 'active',
      support,
      commitHistory: `${github}/commits/${branch}/${entry.file}`,
      editUrl: `${github}/edit/${branch}/${entry.file}`,
    };
  });

  const plain = id =>
    data.entries[id].map(e => ({
      id: e.id,
      ...stripSchema(e.data),
      editUrl: `${github}/edit/${branch}/${e.file}`,
    }));

  return {
    generatedAt: new Date().toISOString(),
    config: {
      site: model.site,
      freshness: model.freshness,
      commonCategoryFields: model.commonCategoryFields,
      categories: model.categories,
      entities: model.entities,
    },
    categories,
    wallets,
    dependencies: plain('dependencies'),
    caseStudies: plain('case-studies'),
  };
}

const csvCell = value => {
  const s = value === undefined || value === null ? '' : String(value);
  return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/**
 * Flat CSV export of the wallets, one column per attribute and category.
 * @param {ReturnType<typeof buildCatalog>} catalog
 */
export function walletsCsv(catalog) {
  const fields = catalog.config.entities.wallets.fields.filter(f => f.type !== 'support');
  const header = ['id', ...fields.map(f => f.key), ...catalog.config.categories.map(c => c.id)];
  const rows = catalog.wallets.map(w => [
    w.id,
    ...fields.map(f => {
      const v = w[f.key];
      if (Array.isArray(v)) return v.map(x => (typeof x === 'object' ? x.url ?? x.id ?? x.name : x)).join('; ');
      return v;
    }),
    ...catalog.config.categories.map(c => w.support[c.id].map(s => supportId(s)).join('; ')),
  ]);
  return [header, ...rows].map(r => r.map(csvCell).join(',')).join('\n') + '\n';
}
