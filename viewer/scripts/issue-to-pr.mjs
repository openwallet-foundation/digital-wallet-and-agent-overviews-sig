#!/usr/bin/env node
// Turns a submitted "Add a wallet or agent" issue into a data file.
// Reads the issue body from the ISSUE_BODY environment variable (never from the command line,
// it is untrusted input) and writes data/wallets/<id>.json. Prints the id.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadModel, ROOT, schemaRef } from './lib/model.mjs';
import { loadData } from './lib/data.mjs';
import { parseIssue } from './lib/issue-form.mjs';

const body = process.env.ISSUE_BODY ?? '';
const model = loadModel();
const data = loadData(model);
const wallet = parseIssue(body, model, data, new Date().toISOString().slice(0, 10));

if (!wallet.name) {
  console.error('The issue does not contain a name');
  process.exit(1);
}
const base = wallet.name
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 60);
let id = base || 'wallet';
for (let i = 2; existsSync(join(ROOT, 'data/wallets', `${id}.json`)); i++) id = `${base}-${i}`;

// canonical key order as in the config
const out = { $schema: schemaRef('wallets') };
for (const field of model.entities.wallets.fields) {
  if (wallet[field.key] !== undefined) out[field.key] = wallet[field.key];
}
writeFileSync(join(ROOT, 'data/wallets', `${id}.json`), JSON.stringify(out, null, 2) + '\n');
console.log(id);
