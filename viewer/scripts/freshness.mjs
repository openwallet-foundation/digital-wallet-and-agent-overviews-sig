#!/usr/bin/env node
// Lists wallets whose `lastReviewed` date is older than `freshness.staleAfterMonths`.
//
//   node scripts/freshness.mjs              human readable list
//   node scripts/freshness.mjs --markdown   markdown, used as body of the freshness issue
import { loadModel } from './lib/model.mjs';
import { loadData } from './lib/data.mjs';

const markdown = process.argv.includes('--markdown');
const model = loadModel();
const data = loadData(model);
const { repository, branch } = model.site;
const months = model.freshness.staleAfterMonths;

const limit = new Date();
limit.setMonth(limit.getMonth() - months);
const limitDate = limit.toISOString().slice(0, 10);

const stale = data.entries.wallets
  .filter(w => (w.data.status ?? 'active') !== 'discontinued')
  .filter(w => !w.data.lastReviewed || w.data.lastReviewed < limitDate)
  .sort((a, b) => (a.data.lastReviewed ?? '').localeCompare(b.data.lastReviewed ?? ''));

if (markdown) {
  const lines = [
    `The following ${stale.length} of ${data.entries.wallets.length} entries have not been reviewed for more than ${months} months (before ${limitDate}).`,
    '',
    'If you maintain one of them, please check the entry, update it if needed and set `lastReviewed` to today. If a product is no longer available, set `status` to `discontinued`.',
    '',
    '| Entry | Company | Last reviewed | |',
    '| --- | --- | --- | --- |',
    ...stale.map(
      w =>
        `| ${w.data.name} | ${w.data.company} | ${w.data.lastReviewed ?? 'never'} | [edit](https://github.com/${repository}/edit/${branch}/${w.file}) |`
    ),
    '',
    '_This issue is updated automatically by the freshness workflow._',
  ];
  console.log(lines.join('\n'));
} else {
  for (const w of stale) console.log(`${w.data.lastReviewed ?? 'never'}  ${w.file}`);
  console.log(`\n${stale.length} of ${data.entries.wallets.length} wallets not reviewed since ${limitDate}.`);
}
