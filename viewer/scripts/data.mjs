#!/usr/bin/env node
// Single entry point for all data tooling.
//
//   node scripts/data.mjs           validate, (re)generate /schemas, write catalog + public API
//   node scripts/data.mjs --check   validate and fail if /schemas is not up to date (CI); writes nothing
//   node scripts/data.mjs --fix     additionally rewrite data files in canonical form (key order, $schema)
//
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadModel, ROOT, schemaPath, schemaRef } from './lib/model.mjs';
import { loadData } from './lib/data.mjs';
import { buildCatalog, walletsCsv } from './lib/catalog.mjs';
import { issueForm } from './lib/issue-form.mjs';

const check = process.argv.includes('--check');
const fix = process.argv.includes('--fix');
const OUT_DIR = join(ROOT, 'viewer/src/generated');
const ISSUE_FORM = '.github/ISSUE_TEMPLATE/wallet.yml';

const json = value => JSON.stringify(value, null, 2) + '\n';
const write = (file, content) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

/**
 * Rewrites all data files in a canonical form: correct "$schema", keys in the order of the
 * config, empty strings and empty lists removed. Values are never changed otherwise.
 */
function fixFiles(model) {
  let changed = 0;
  for (const collection of model.collections) {
    const dir = join(ROOT, 'data', collection.id);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const file = join(dir, name);
      const original = readFileSync(file, 'utf8');
      let data;
      try {
        data = JSON.parse(original);
      } catch {
        continue; // reported by the validation
      }
      const isEmpty = v => v === '' || v === null || (Array.isArray(v) && v.length === 0);
      const out = { $schema: schemaRef(collection.id) };
      for (const field of collection.fields) {
        if (field.key in data && !isEmpty(data[field.key])) out[field.key] = data[field.key];
      }
      // unknown keys are kept at the end so the validation can report them
      for (const [k, v] of Object.entries(data)) {
        if (!(k in out) && k !== '$schema' && !isEmpty(v)) out[k] = v;
      }
      const content = json(out);
      if (content !== original) {
        writeFileSync(file, content);
        changed++;
      }
    }
  }
  console.log(`fixed ${changed} file(s)`);
}

function main() {
  const model = loadModel();
  if (fix) fixFiles(model);
  const data = loadData(model);

  // inside GitHub Actions the problems are shown as annotations on the changed files of a PR
  const gha = process.env.GITHUB_ACTIONS === 'true';
  for (const w of data.warnings) {
    console.warn(gha ? `::warning file=${w.file}::${w.message}` : `warning ${w.file}: ${w.message}`);
  }

  // generated files that are committed (schemas for editors, the issue form for GitHub);
  // they have to stay in sync with the config and the data
  const outdated = [];
  const sync = (path, content) => {
    const file = join(ROOT, path);
    const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (current !== content) {
      outdated.push(path);
      if (!check) write(file, content);
    }
  };
  for (const [id, schema] of Object.entries(data.schemas)) sync(schemaPath(id), json(schema));

  if (data.errors.length) {
    for (const e of data.errors) {
      console.error(gha ? `::error file=${e.file}::${e.message}` : `error   ${e.file}: ${e.message}`);
    }
    console.error(`\n${data.errors.length} error(s) found.`);
    process.exit(1);
  }
  sync(ISSUE_FORM, issueForm(model, data));

  if (check) {
    if (outdated.length) {
      console.error(
        `Generated files are outdated:\n  ${outdated.join('\n  ')}\nRun "cd viewer && npm run data" and commit the result.`
      );
      process.exit(1);
    }
  } else {
    if (outdated.length) console.log(`updated ${outdated.join(', ')}`);
    const catalog = buildCatalog(model, data);
    rmSync(OUT_DIR, { recursive: true, force: true });
    write(join(OUT_DIR, 'catalog.json'), json(catalog));
    // public API, served under /api
    const api = join(OUT_DIR, 'api');
    write(join(api, 'catalog.json'), json(catalog));
    write(join(api, 'wallets.json'), json(catalog.wallets));
    write(join(api, 'wallets.csv'), walletsCsv(catalog));
    write(join(api, 'config.json'), json(catalog.config));
    for (const [id, entries] of Object.entries(catalog.categories)) {
      write(join(api, 'categories', `${id}.json`), json(Object.values(entries)));
    }
    for (const id of Object.keys(data.schemas)) {
      write(join(api, 'schemas', `${id}.json`), json(data.schemas[id]));
    }
  }

  const counts = Object.entries(data.entries)
    .map(([id, list]) => `${list.length} ${id}`)
    .join(', ');
  console.log(`All data is valid (${counts}).`);
}

try {
  main();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
