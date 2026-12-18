# Gradient Game

[Play Gradient Game](https://edionetiu.github.io/gradient-game/)

Use Node.js 24 and run `npm ci` followed by `npm start` for local development.

## Checks and deployment

Pull requests targeting main run `npm test` and `npm run build`. The build runs
TypeScript checks before Vite generates the site in `build/`.

Pushes to main run the same checks and publish the resulting build to GitHub Pages.
To redeploy, open Actions → Gradient Game → Run workflow and select main.
The repository Pages source must be GitHub Actions.
