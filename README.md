# Gradient Game

[Play Gradient Game](https://edionetiu.github.io/gradient-game/)

See the [contribution guide](CONTRIBUTING.md) to report a bug, propose a
change or prepare a pull request.

See the [game glossary](GLOSSARY.md) and [puzzle state decision](docs/adr/0001-puzzle-state-and-identity.md).

## Local development

Use Node.js 24 and npm 11. If your version manager supports `.nvmrc`, select
the version it specifies. Check with `node -v` and `npm -v`.

From the repository root, run

```sh
npm ci
npm run dev
```

Open the URL Vite prints, normally http://127.0.0.1:3000/gradient-game/.
The existing `npm start` command also starts Vite.

## Checks and deployment

Use `npm run format` to apply Prettier to source, tests, HTML and tooling
configuration. Use `npm run format:check` to check without writing files.

Run `npm run validate` before opening a PR. It runs Prettier checks, ESLint, tests, TypeScript
checks and the production build. Use `npm run lint`, `npm test` or `npm run typecheck`
for individual checks. After a successful build, use `npm run preview`
to serve the generated site locally.

### Engine coverage

Run `npm run test:coverage` to execute Vitest with V8 coverage. The report
includes production TypeScript under `src/features/game/engine/`, even files
that no test imports. Test files and fixtures are excluded. Aim for at least
95% aggregate branch coverage. This check is separate from CI validation.

### Browser tests

After `npm ci`, install the Playwright browsers once and repeat after Playwright
upgrades. On Linux, add `--with-deps` to the install command for system libraries.

```sh
npx playwright install chromium firefox webkit
npm run validate
npm run test:e2e
```

Playwright starts a preview of the existing production build on port 4173.
Rebuild after source changes and stop any other preview first. The suite
checks start, corner colors, swapping, move count and reset in Chromium,
Firefox, WebKit and emulated iPhone 13 and Pixel 7 browsers. Both phone
profiles tap a locked corner, select and cancel every movable position,
and check that scrolling across the board leaves the move count unchanged.
Layout checks cover all six columns and controls from 320 to 1280 CSS pixels.

### Deployment

Pull requests targeting main run `npm run validate` and `npm run test:e2e`. Pushes
to main run the same checks and publish the resulting build to GitHub Pages.
To redeploy, open Actions → Gradient Game → Run workflow and select main.
The repository Pages source must be GitHub Actions.

## Puzzle generation

Read the [seeded puzzle decision](docs/adr/0002-seeded-puzzles.md) for the
replay rules and an example opening.
