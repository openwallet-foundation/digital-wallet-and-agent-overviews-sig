// Generates the GitHub issue form for new wallets from the config, and parses a submitted
// issue back into a wallet JSON file (used by the issue-to-pr workflow).
import { stringify } from 'yaml';

/** field types that can be entered in the issue form */
const SKIPPED = ['date', 'contact[]', 'text[]', 'ref'];

const yes = 'Yes';
const no = 'No';

/**
 * @param {ReturnType<import('./model.mjs').loadModel>} model
 * @param {ReturnType<import('./data.mjs').loadData>} data
 * @returns {{ field: import('./model.mjs').Field, options?: {label: string, value: string}[] }[]}
 */
function formFields(model, data) {
  return model.entities.wallets.fields
    .filter(f => !SKIPPED.includes(f.type))
    .map(field => {
      if (field.type === 'boolean') {
        return { field, options: [{ label: yes, value: 'true' }, { label: no, value: 'false' }] };
      }
      if (field.type === 'enum' || field.type === 'enum[]') {
        return { field, options: field.values.map(v => ({ label: v.label, value: v.value })) };
      }
      // only technology categories become dropdowns; they rarely change, so the generated
      // form does not have to be updated whenever a wallet or dependency is added
      if (field.type === 'support') {
        const options = data.entries[field.to]
          .map(e => ({ label: e.data.name, value: e.id }))
          .sort((a, b) => a.label.localeCompare(b.label));
        return { field, options };
      }
      return { field };
    });
}

/**
 * @param {ReturnType<import('./model.mjs').loadModel>} model
 * @param {ReturnType<import('./data.mjs').loadData>} data
 */
export function issueForm(model, data) {
  const body = [
    {
      type: 'markdown',
      attributes: {
        value: [
          'Use this form to add a wallet or agent to the overview. A maintainer will turn it into a pull request.',
          'You can also open a pull request directly: see the "Add Wallet" button in the overview.',
          '',
          '_This form is generated from `config/overview.yaml`, do not edit it by hand._',
        ].join('\n'),
      },
    },
  ];
  for (const { field, options } of formFields(model, data)) {
    const attributes = { label: field.title, description: field.description ?? '' };
    const validations = { required: !!field.required };
    if (options) {
      for (const o of options) {
        if (o.label.includes(', ')) throw new Error(`issue form: option "${o.label}" must not contain ", "`);
      }
      body.push({
        type: 'dropdown',
        id: field.key,
        attributes: {
          ...attributes,
          multiple: !['boolean', 'enum'].includes(field.type),
          options: options.map(o => o.label),
        },
        validations,
      });
    } else if (field.type === 'ref[]') {
      body.push({
        type: 'input',
        id: field.key,
        attributes: { ...attributes, placeholder: `comma separated ids (file names in data/${field.to})` },
        validations,
      });
    } else if (field.type === 'link[]') {
      body.push({
        type: 'textarea',
        id: field.key,
        attributes: { ...attributes, placeholder: 'One per line: name | https://...' },
        validations,
      });
    } else {
      body.push({
        type: field.type === 'longtext' ? 'textarea' : 'input',
        id: field.key,
        attributes: { ...attributes, ...(field.type === 'url' && { placeholder: 'https://' }) },
        validations,
      });
    }
  }
  body.push({
    type: 'checkboxes',
    id: 'confirm',
    attributes: {
      label: 'Confirmation',
      options: [
        {
          label: 'The information is correct to the best of my knowledge and I agree that it is published under the license of this repository.',
          required: true,
        },
      ],
    },
  });
  const form = {
    name: 'Add a wallet or agent',
    description: 'Request a new entry in the overview',
    title: '[Wallet]: ',
    labels: ['new-wallet'],
    body,
  };
  return `# GENERATED from config/overview.yaml by \`cd viewer && npm run data\`. Do not edit by hand.\n${stringify(form, { lineWidth: 0 })}`;
}

/**
 * Parses the markdown body of a submitted issue form into a wallet object.
 * @param {string} markdown
 * @param {ReturnType<import('./model.mjs').loadModel>} model
 * @param {ReturnType<import('./data.mjs').loadData>} data
 * @param {string} date YYYY-MM-DD used as lastReviewed
 */
export function parseIssue(markdown, model, data, date) {
  // sections look like "### <label>\n\n<value>"
  const sections = {};
  for (const part of markdown.split(/^### /m).slice(1)) {
    const [label, ...rest] = part.split('\n');
    sections[label.trim()] = rest.join('\n').trim();
  }
  const wallet = {};
  for (const { field, options } of formFields(model, data)) {
    const raw = sections[field.title];
    if (!raw || raw === '_No response_' || raw === 'None') continue;
    if (options) {
      const values = raw.split(', ').map(label => {
        const option = options.find(o => o.label === label.trim());
        if (!option) throw new Error(`${field.title}: unknown option "${label}"`);
        return option.value;
      });
      if (field.type === 'boolean') wallet[field.key] = values[0] === 'true';
      else if (field.type === 'enum') wallet[field.key] = values[0];
      else wallet[field.key] = values;
    } else if (field.type === 'ref[]') {
      wallet[field.key] = raw.split(',').map(s => s.trim()).filter(Boolean);
    } else if (field.type === 'link[]') {
      wallet[field.key] = raw
        .split('\n')
        .map(line => line.split('|').map(s => s.trim()))
        .filter(([name, url]) => name && url)
        .map(([name, url]) => ({ name, url }));
    } else {
      wallet[field.key] = raw;
    }
  }
  wallet.lastReviewed = date;
  return wallet;
}
