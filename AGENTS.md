# Gradient Game

Gradient Game is a browser puzzle built with React, TypeScript and Vite.
Players rearrange colored tiles to restore a continuous gradient.
Preserve existing behavior unless the approved task changes it.

## Before starting

- Confirm the approved scope, acceptance criteria and relevant issue.
- Check the working tree and preserve unrelated local changes.
- For implementation, start a short-lived branch from up-to-date `main`.
- Keep exploratory drafts local. Obtain authorization before publishing.

## Development

Use Node.js 24 and npm 11. Inspect changed package scripts before running them.
Run `npm ci` for a clean setup or after dependency changes.

| Task | Command |
| --- | --- |
| Start the development server | `npm run dev` |
| Run Vitest | `npm test` |
| Check TypeScript | `npm run typecheck` |
| Type-check and build for production | `npm run build` |
| Run tests followed by the production build | `npm run validate` |
| Preview a successful build | `npm run preview` |

## Engineering principles

- Keep changes focused. Reuse existing conventions and platform features.
- Add dependencies only when they solve a clear problem.
- Avoid speculative abstractions and unrelated refactoring.
- Preserve strict TypeScript checks, input validation and error handling.
- Add regression tests for fixed defects. Update affected documentation.

## Architecture

Keep puzzle rules testable independently of React and browser APIs.
Keep rendering and interaction in the UI. For puzzle generation, preserve
reproducibility wherever the same inputs are expected to yield the same puzzle.
Flag conflicts with accepted architectural decisions before changing direction.

## Accessibility and interaction

For affected interactions, check keyboard operation, visible focus, accessible
names and meaningful feedback. Convey state through cues beyond color alone.
Respect reduced-motion preferences. Check touch input and responsive layouts.
Report existing gaps separately from regressions introduced by the change.

## Validation

- **Code and tooling** — Run `npm run validate`. If tests fail, the build is
  skipped. For tooling changes, compare local checks with CI.
- **Puzzle rules** — Test affected invariants and deterministic behavior.
- **Interface** — Exercise the affected flows and the accessibility checks above.
  Separate manual observations from automated results.
- **Documentation** — Check links, commands, examples and whitespace.
- **Every change** — Inspect the full change against the intended base, including
  staged and unstaged edits. Check untracked filenames. Run `git diff --check`
  and `git diff --cached --check`. Check committed changes with
  `git diff --check main...HEAD` when local `main` is current.

Record the revision, any uncommitted changes and the checks performed.
Explain failures, blocked or skipped checks and remaining risks.
Rerun affected checks after edits.

## Agent collaboration

The lead owns implementation, integration, verification and authorized GitHub
actions. Perform a self-review before presenting completed work.

Independent review requires an explicit owner request. Give read-only reviewers
only the relevant diff, base and head, standards, sanitized acceptance criteria
and verification evidence. Reviewers must not edit files, install dependencies,
publish, merge or delegate. The lead verifies findings and reports independent
review separately from self-review.

## Git and pull requests

Use Conventional Commits. Stage only intended files and inspect their contents
before committing. Exclude credentials, private notes and machine-specific paths.
Verify the account, repository and outgoing diff before an authorized push.

Target `main` with a focused PR. Link the issue for substantial work.
Include verification evidence and remaining risks. Do not request GitHub
reviewers or enable auto-merge. Require applicable CI checks to pass.
**Only the repository owner merges.**

After the owner merges, verify the main workflow, Pages deployment and live
assets. Fast-forward local `main` only when the working tree is clean.

## Agent skills

### Issue tracker

Before drafting a specification, managing issues or linking dependencies,
read the [issue tracker conventions](docs/agents/issue-tracker.md).

### Triage labels

Before triaging issues or changing labels, read the
[triage label definitions](docs/agents/triage-labels.md).

### Domain docs

Before changing domain terminology, puzzle rules or architectural decisions,
read the [domain documentation conventions](docs/agents/domain.md).
