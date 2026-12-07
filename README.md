# Digital Wallet and Agent Overviews Special Interest Group (SIG)

![Wallets](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fopenwallet-foundation%2Fdigital-wallet-and-agent-overviews-sig%2Fbadge-info%2Fwallets.json)

The goal of this SIG is to continuously develop and maintain a comprehensive overview of wallets, agents, and more. You can access the overview [here](https://openwallet-foundation.github.io/digital-wallet-and-agent-overviews-sig/). This resource aims to provide transparency regarding the characteristics of wallets and agents, facilitating comparison and informed decision-making for selecting the most suitable wallet for your use case. Additionally, it offers insights into dependencies, algorithms, protocols, and case studies related to wallets and agents.

## Overview

The overview is **config driven**. Everything lives in this repository as plain files:

| Path | Purpose |
| --- | --- |
| [`config/overview.yaml`](config/overview.yaml) | The data model: technology categories, wallet attributes, which fields are shown as columns or filters. The single source of truth. |
| [`data/`](data) | One JSON file per entry, one folder per category or entity (`data/wallets`, `data/credential-formats`, ...). The file name is the id. |
| [`schemas/`](schemas) | JSON schemas **generated** from the config. Every data file points to its schema via `$schema`, so editors offer validation and auto completion. |
| [`viewer/`](viewer) | The Angular website. It reads columns, filters, detail views and forms from the config, so it needs no change when the model changes. |

```mermaid
flowchart LR
    config[config/overview.yaml] --> build["npm run data<br/>(validate + generate)"]
    data[data/**/*.json] --> build
    build --> schemas[schemas/*.json]
    build --> issue[.github/ISSUE_TEMPLATE/wallet.yml]
    build --> catalog[catalog.json]
    catalog --> viewer[Website]
    catalog --> api["/api/*.json, wallets.csv"]
```

The data model:

```mermaid
classDiagram
    direction TB
    class WalletAndAgent["Wallet and Agent"]
    class Dependency
    class CaseStudy["Case Study"]
    class CredentialProfile["Credential Profile"]
    class Technology["Technology categories<br/>(formats, signing algorithms, key management,<br/>status management, issuance and presentation protocols,<br/>trust management)"]

    WalletAndAgent --> Dependency : 0..*
    CaseStudy --> WalletAndAgent : 1..*
    WalletAndAgent --> CredentialProfile : supports 0..*
    WalletAndAgent --> Technology : supports 0..*
    CredentialProfile --> Technology : combines
```

A wallet that supports a credential profile automatically supports the technologies the profile is made of; the overview shows them as "implied".

### Common tasks

All commands are run in the `viewer` folder after `npm install`.

| Task | How |
| --- | --- |
| Validate everything | `npm run data` (also regenerates `schemas/` and the issue form) |
| Format data files (key order, `$schema`) | `npm run data:fix` |
| Run the website locally | `npm start`, then open http://localhost:4200 |
| List entries not reviewed for a long time | `npm run freshness` |
| Add a technology (e.g. a new presentation protocol) | Add a JSON file to the category folder, e.g. `data/presentation-protocols/my-protocol.json` |
| Add a technology category | Add an entry to `categories` in `config/overview.yaml` and create the folder in `data/` |
| Add a wallet attribute | Add a field to `entities.wallets.fields` in `config/overview.yaml`; to show it in the table, add it to `table.columns` |

Supported field types are documented at the top of [`config/overview.yaml`](config/overview.yaml). The CI validates the config and all data on every pull request and fails if the generated files are outdated.

### Public data

The website publishes the complete data set for reuse, e.g. `https://openwallet-foundation.github.io/digital-wallet-and-agent-overviews-sig/api/wallets.json`:

- `api/catalog.json`: everything, including the config
- `api/wallets.json` and `api/wallets.csv`: all wallets and agents
- `api/categories/<category>.json`: all entries of a technology category
- `api/schemas/<collection>.json`: the JSON schemas

### Wallet and Agent Overview

The core of this project is the overview of digital wallets and agents. It should help users to compare different entries based on objective characetristics like supported algorithms or standards.

### Dependencies

Each wallet and agent is capable to link to relevant dependencies like frameworks or libraries that are relevant. The linking will support the overview of the technology stack of the wallet or agent. We encourage developers to only link to relevant dependencies that are specific for the wallet or agent to avoid a long list of dependencies.

The dependencies are added as a new file in the `data/dependencies` folder and then linked by their id (the file name without `.json`) in the `dependencies` list of a wallet or agent. To generate the JSON object, you can use the form provided when clicking "Add Dependency" in the upper right corner of the overview.

### Case Studies

We are looking for case studies of the use of wallets and agents in the field. These case studies can be used to show the applicability of the wallets and agents in real life situations. The case studies are added as a new file in the `data/case-studies` folder, referencing the wallets or agents by their id (file name). To generate the JSON object, you can use the form provided when clicking "Add Case Study" in the upper right corner of the overview.

### Credential profiles

When dealing with digital credentials, it is important to know which credential profiles are supported by the wallet or agent. Each profile is based on specific formats, algorithms or protocols. These resources can be compared objectify in an overview to pick the right profile and therefore the best fitting wallet or agent for a specific use case. The content is based on the [credential format comparison SIG](https://github.com/openwallet-foundation/credential-format-comparison-sig) that got merged into this overview. Technologies that are superseded or deprecated stay listed, marked with their `status`.

## Participating

This SIG is an open group and we welcome new participants. There is no requirement to be a member of the OpenWallet Foundation to participate.

If you are interested in participating, please join the [OpenWallet Foundation Discord](https://discord.gg/fYEbfjWAkP) and participate in the discussion in the [#digital-wallet-and-agent-overviews-sig](https://discord.gg/fYEbfjWAkP) channel.

In case you have an [openprofile](https://openprofile.dev/) with the same mail address as your calendar invitation, you can access all the recordings of the past meetings.

## Contributing

### Why should I add my digital wallet or agent?

We strive to create a comprehensive and unbiased platform where every provider can showcase their solution at no cost. Recognizing the challenge in quantifying subjective aspects, such as user-friendliness, our focus is on objective parameters. These include resource links and compliance with specific standards, ensuring clear, fact-based comparisons. By allowing and encouraging community contributions through pull requests, we maintain an up-to-date and inclusive matrix. Your active participation by submitting updates or new entries is invaluable, as it not only ensures the overview is correct and complete, but also supports a more informed and diverse user base.

### How can I add my digital wallet or agent?

There are three ways:

1. **Website:** click "Add Wallet" in the [overview](https://openwallet-foundation.github.io/digital-wallet-and-agent-overviews-sig/), fill in the form and click "Create on GitHub". GitHub opens a prefilled file in your fork and guides you to a pull request.
2. **Issue form:** open an [issue](https://github.com/openwallet-foundation/digital-wallet-and-agent-overviews-sig/issues/new?template=wallet.yml). A maintainer turns it into a pull request.
3. **Pull request:** add `data/wallets/<your-wallet>.json` yourself. Set `"$schema": "../../schemas/wallets.json"` to get validation and auto completion in your editor.

Technologies are referenced by their id, e.g. `"credentialFormats": ["sd-jwt-vc", "mdoc"]`. To add details, use an object instead: `{ "id": "openid4vp", "version": "1.0", "evidence": "https://link-to-conformance-results" }`.

### Keeping entries up to date

Each wallet has a `lastReviewed` date. Entries not reviewed for 12 months are marked as possibly outdated on the website and listed in a monthly "Entries due for review" issue. Please check your entry regularly and update the date, even if nothing else changed. Products that are no longer available can be marked with `"status": "discontinued"` instead of being removed.

You can add yourself as code owner of your entry in [`.github/CODEOWNERS`](.github/CODEOWNERS), so you are asked to review changes to it.

## Target Audience

This overview should be usable by persons and organizations. Anyone willing to use digital wallets or agents for digital credential purposes should be able to objectively compare the characteristics of wallets/agents and create a short-list of candidates for their use case. It can also serve as resource for market awareness and visibility of wallets/agents for wallet/agent vendors.

## Connection to other OWF groups

This SIG was accepted by the TAC on September 20, 2023. See [Digital Wallet and Agent Overviews SIG Proposal](https://github.com/openwallet-foundation/tac/issues/56) for more details.
