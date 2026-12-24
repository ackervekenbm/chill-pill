# Documentation

For any change a user or contributor would notice, and for plans, the banner and screenshots.

## README upkeep (mandatory)

`README.md` is the project's public front page, so it has to match the app.
Before opening a PR, check the README against your change and update it in
the **same PR** when you add, remove or rename a feature, a control or a
setting; change a command, script, port, environment variable or image tag;
or change what is stored where. Keep its style: a banner, one-line tagline
and badges up top, short emoji highlights, detail in collapsible `<details>`
sections, plain user-facing wording, no internal jargon. The banner is
`scripts/banner.html`, rendered to `docs/banner.png` by `scripts/banner.mjs`;
re-render it when its wording or the icon changes. Anything shown in it or in
the screenshots is invented, never real data. If nothing in the README is
affected, strike it through in the PR checklist. The agent docs (`AGENTS.md`,
`docs/agents/`) and `docs/deploy/` follow the same rule.

New facts go in the topic file or the nested `AGENTS.md` they belong to; the
root `AGENTS.md` keeps only what every task needs. Aim for about 50 lines there,
but don't cut or squeeze useful rules to hit the number.

## Screenshots

The README images in `docs/screenshots/` (every theme, phone and desktop) come
from `scripts/screenshots.mjs`, which seeds an empty instance with the made-up
demo readings of `npm run seed` and captures it with Playwright (installed with
`--no-save`, deliberately not a dependency; the steps are at the top of the
script). Never put real readings in them. When a screen in the screenshots
changes visibly, regenerate them in the same PR; the PR template asks.

## Running the banner and screenshot scripts

```bash
node scripts/banner.mjs              # docs/banner.png from scripts/banner.html
node scripts/screenshots.mjs [url]   # docs/screenshots/*.png; seeds the empty instance at url
```

The banner and screenshot scripts need Playwright, which is deliberately **not**
a dependency: `npm i --no-save playwright && npx playwright install chromium`,
and leave `package.json` / `package-lock.json` unchanged. The screenshot script
refuses an instance that already has readings; run it against a fresh
`DATA_DIR` (e.g. `npm run build && DATA_DIR=$(mktemp -d) PORT=3991 npm start`).

## Working docs stay out of the repo

Plans, specs, design mockups and screenshots are working documents: write them
locally (`docs/superpowers/` is git-ignored) or in the issue/PR, never commit
them. What outlives the work goes into the README,
`docs/agents/` or `docs/deploy/`.
