# Viewer

The website of the overview, built with Angular. It contains no knowledge about the data model: columns, filters, detail views and forms are derived from [`config/overview.yaml`](../config/overview.yaml).

## How it works

`npm run data` (run automatically before `start` and `build`) executes [`scripts/data.mjs`](scripts/data.mjs), which

1. loads and validates the config (`scripts/lib/model.mjs`)
2. generates the JSON schemas and validates all files in `/data`, including references between them (`scripts/lib/schemas.mjs`, `scripts/lib/data.mjs`)
3. writes the generated schemas to `/schemas` and the issue form to `.github/ISSUE_TEMPLATE/wallet.yml`
4. builds `src/generated/catalog.json` for the viewer and the public API files in `src/generated/api` (`scripts/lib/catalog.mjs`)

In the viewer, `src/app/catalog/catalog.service.ts` gives access to the catalog and `src/app/catalog/field-value.component.ts` renders any field based on its type.

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Dev server on http://localhost:4200 |
| `npm run build` | Production build into `dist/` |
| `npm run data` | Validate data, regenerate schemas, catalog and API |
| `npm run validate` | Validate only and fail if generated files are outdated (CI) |
| `npm run data:fix` | Rewrite data files in canonical form |
| `npm run freshness` | List wallets not reviewed within the configured period |
| `npm run link-check` | Check all links in the data |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run e2e` | Playwright end-to-end tests |
