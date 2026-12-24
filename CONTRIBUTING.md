# Contributing to Gradient Game

## Start with an issue

Search [open issues](https://github.com/EdiOnetiu/gradient-game/issues) for
related work. If you find a match, add any new reproduction steps or evidence.
Otherwise, [choose a form](https://github.com/EdiOnetiu/gradient-game/issues/new/choose)
for a bug, feature request or engineering task. Issues are public. Remove
secrets and personal information from text, logs and screenshots.

For behavior changes, architecture or new tooling, agree on the scope and
acceptance criteria with the maintainer before implementing. Identify blockers
and link the issue in your pull request. For an agreed minor correction without
an issue, explain the reason in the PR.

## Make and test the change

1. Fork the repository if you need write access. Create a short-lived branch
   from the latest upstream `main`.
2. Follow the [local setup](README.md#local-development) with Node.js 24 and
   npm 11. Run `npm ci` after dependency changes and follow the
   [browser setup](README.md#browser-tests) after Playwright upgrades.
3. Keep the change focused. Add a regression test for a bug fix. Put Vitest
   tests in `src/` and Playwright flows in `e2e/`. Run `npm run format` if
   formatting needs correction and review the resulting diff.
4. Install the browsers on first use, then run these commands from the
   repository root. Playwright uses the build produced by validation.

```sh
npm run validate
npm run test:e2e
git diff --check
git diff --cached --check
```

Inspect staged changes and untracked files for unrelated edits, credentials
and generated output. Use Conventional Commits such as
`fix: clear tile selection on reset`.

## Open a pull request

Target `main` and fill in the [PR template](.github/pull_request_template.md).
Use a closing keyword only when the change fully resolves the linked issue.
Match test results to acceptance criteria, explain skipped checks and describe
risks and rollback. For visible changes, include before and after evidence,
keyboard and focus behavior, accessibility observations and narrow-screen
results. Identify which checks were manual.

Leave reviewer selection to the owner and keep auto-merge off. Resolve CI
failures before merging. An agent may merge once CI and an
independent review pass. The
[main workflow](.github/workflows/pages.yml) reruns validation and browser
tests before publishing to [GitHub Pages](https://edionetiu.github.io/gradient-game/).

## Review dependency updates

[Dependabot](.github/dependabot.yml) checks npm and GitHub Actions weekly,
with up to two open version-update PRs per ecosystem. Review release notes
and the diff, including lockfile changes for npm and permissions for actions.
Check compatibility with the supported Node.js version. For Playwright
updates, reinstall the browsers and rerun the suite. Dependency PRs follow
the same CI and review process.
