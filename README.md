# Gradient Game

[Play Gradient Game](https://edionetiu.github.io/gradient-game/)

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

Run `npm run validate` before opening a PR. It runs the tests and production
build, including TypeScript checks. Use `npm test` or `npm run typecheck`
for individual checks. After a successful build, use `npm run preview`
to serve the generated site locally.

Pull requests targeting main run the tests and production build. Pushes
to main run the same checks and publish the resulting build to GitHub Pages.
To redeploy, open Actions → Gradient Game → Run workflow and select main.
The repository Pages source must be GitHub Actions.
