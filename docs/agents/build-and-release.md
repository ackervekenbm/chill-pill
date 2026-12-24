# Build and release

For scripts, dependencies, tests, CI, the Docker image and deployment.

## Installs

Installs are **script-free**: `.npmrc` sets `ignore-scripts=true`.
`better-sqlite3` ships `prebuilds/<platform>.node` (glibc + musl, amd64 +
arm64), so nothing needs compiling, but npm would otherwise run its legacy
implicit `node-gyp rebuild` on every install, which wants python3/make/g++ and
discards the shipped binary. A dependency that genuinely needs an install
script cannot be added without revisiting `.npmrc`.

## Build output

The server compiles with `tsc` (CommonJS) into `dist-server/server/`
(`rootDir` is `src/` because the server imports `src/shared/`), so the entry
point is `dist-server/server/index.js` (`npm start`).

## Tests

Tests sit next to the code they test (`foo.ts` -> `foo.test.ts`): server and
shared tests run in node, client tests in jsdom (vitest `projects`). Shared
test code lives in `src/server/test/` (`helpers.ts`: temp databases) and
`src/client/test/` (setup). Use those rather than a local copy. The server
build leaves tests and `src/server/test/` out.

## Scripts

```bash
npm run dev                          # API on :3094 + Vite on :5184 (proxies /api)
npm run seed -- --to <url>           # made-up demo readings into an EMPTY instance
npm run import -- <file.xlsx> --to <url> [--dry-run]   # one-time spreadsheet import
npm run icons                        # regenerate public/ icons from scripts/gen-icons.mjs
```

The banner and screenshot scripts are in [documentation.md](documentation.md).

## CI and Docker

- `.github/workflows/ci.yml` — job `check`: `npm ci`, `npm run build`,
  `npm test` on every PR and on `main`.
- `.github/workflows/docker-build.yml` — job `smoke` on every PR: builds the
  image, boots it with no settings, polls `/api/health`, asserts
  `/api/readings` is `[]`, the app shell is `no-cache` and `/assets/*` is
  `immutable`, the app runs as `node` (uid 1000), and a root-owned data volume
  is taken over. On `main`, native amd64 + arm64 builds are merged into
  `ghcr.io/ackervekenbm/chill-pill:latest` and `:<sha7>`.
- `check` and `smoke` are the required checks. Actions are pinned by SHA;
  Dependabot (`.github/dependabot.yml`) bumps npm (grouped), actions and the
  digest-pinned `node:22-alpine` base image.
- The image: a two-stage `Dockerfile`, production deps only, data in
  `/app/data` (`chill-pill.db`), port `3000`, `HEALTHCHECK` on `/api/health`.
  `docker-entrypoint.sh` (installed as `chill-pill-entrypoint`) hands the data
  folder to `node` and drops root with `su-exec`. Settings: `PORT`, `HOST`,
  `DATA_DIR`, `ALLOWED_HOSTS` (see `docs/deploy/operations.md`). `hostGuard`
  (`src/server/guard.ts`) answers only to `localhost`, IP addresses and those
  names, which closes DNS rebinding. Keep `.dockerignore` excluding
  `data/`, so a local database never ends up in an image.
- Deployment docs: one guide per route in `docs/deploy/` (`README.md` picks
  the route and states the contract they share): prebuilt image, OpenMediaVault
  (reference), Docker from a checkout, bare Node under systemd. Settings,
  backups, rollback and the spreadsheet import are in `operations.md`, next to
  `https.md` and `troubleshooting.md`.

## Dependabot

- Every `updates:` entry in `.github/dependabot.yml` assigns its PRs to
  `ackervekenbm` (`assignees`), so each Dependabot PR notifies the maintainer.
  Keep it on any entry you add.
- Dependabot majors stay enabled. The `typescript` major is ignored in
  `.github/dependabot.yml` (it can outrun typescript-eslint's peer range); lift
  it once typescript-eslint supports it.
- Dependabot also watches GitHub Actions (pinned to commit SHAs, version in a
  comment) and the Docker base image (pinned by digest; Node majors are a
  deliberate move, so they are ignored there).
- Dependabot security alerts and security updates are on; a security update
  opens its own PR outside the weekly group. CodeQL (default setup) scans
  every PR.
- The runtime image is `node:22-alpine` and installs production dependencies
  only; `better-sqlite3` majors that change the native ABI or drop a musl
  prebuild are caught by the smoke job before merge.
