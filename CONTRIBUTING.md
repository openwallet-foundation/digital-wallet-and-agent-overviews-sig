# Contributing to the project

We welcome all contributions to the project. Please make sure that all your commits are signed off (`git commit -s`). This indicates that you agree to the [Developer Certificate of Origin](https://developercertificate.org/).

If you have any feature request, feel free to open an issue first or start the discussion in the Discord channel.

## Adding or updating data

See [How can I add my digital wallet or agent?](README.md#how-can-i-add-my-digital-wallet-or-agent) in the README. In short:

- every entry is a JSON file in `data/<collection>/`, the file name is the id (lowercase, dash separated)
- the model is defined in [`config/overview.yaml`](config/overview.yaml); the files in `schemas/` are generated from it, do not edit them by hand
- run `cd viewer && npm install && npm run data` to validate your change; `npm run data:fix` brings files into the canonical form
- set `lastReviewed` to today when you add or review a wallet

The pre-commit hook validates the data and regenerates the schemas automatically.

## Changing the data model

Changes to `config/overview.yaml` affect all entries, so please discuss them in an issue or in the SIG call first. After changing the config run `cd viewer && npm run data` and commit the regenerated files in `schemas/` and `.github/ISSUE_TEMPLATE/`.

## Review of PRs

The CI validates the structure and all references of every change. It can not check whether the content is correct: each contributor is responsible for the requested changes. Please only add objective, verifiable information; links to specifications, documentation or conformance results are welcome.
