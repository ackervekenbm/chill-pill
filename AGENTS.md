# chill-pill

A single-user, self-hosted **blood pressure tracker**. One npm package:
Express + better-sqlite3 backend (`src/server/`), React + Vite frontend
(`src/client/`), code shared by both in `src/shared/`.

## Verify every change

```bash
npm run build && npm test   # typecheck, lint, both builds, then vitest
```

## Always

- Create a GitHub issue before starting work; one issue, one branch, one PR.
- Never push to `main`, and merge your own PR only when the maintainer asks.
- Update the README and these docs in the same PR as the change they describe.
- Never commit plans, specs, mockups or working screenshots.
- **Health data:** never commit spreadsheets, CSVs, databases or fixtures made
  from real readings. `.gitignore` covers `data/`, `*.db*`, `*.xlsx` and `*.csv`;
  keep it that way. Tests, fixtures and screenshots use made-up numbers only.

## Copyright headers

The licence is AGPL-3.0-or-later (`LICENSE`). Every tracked `.ts`, `.tsx`, `.js`, `.mjs`
and `.css` file starts with

```ts
// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later
```

(a `/* … */` block in CSS, after a shebang in scripts). `npm run lint` runs
`scripts/check-headers.mjs`, which fails on a tracked file without it; `node
scripts/check-headers.mjs --fix` adds it (files are checked once `git add`ed).

## Read before you work on

- Issues, branches, commits, PRs: [docs/agents/git-workflow.md](docs/agents/git-workflow.md)
- README, docs, plans, banner, screenshots: [docs/agents/documentation.md](docs/agents/documentation.md)
- Scripts, dependencies, tests, CI, Docker image, deployment: [docs/agents/build-and-release.md](docs/agents/build-and-release.md)
