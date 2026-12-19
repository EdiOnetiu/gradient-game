# Domain documentation

Gradient Game uses one project glossary and numbered architecture decision
records (ADRs). All paths below are relative to the repository root.

## Glossary

Before writing specifications, naming domain concepts or changing puzzle rules,
read relevant definitions in `GLOSSARY.md` when present. Use the same vocabulary
in issues, code, tests and documentation.

If a term has several plausible meanings that would change behavior, resolve
the ambiguity before implementing it. Add a definition once the meaning is
agreed. Include an example when it helps distinguish closely related terms.

## Architecture decision records

Read relevant records in `docs/adr/` before proposing or implementing an
architectural change. If a proposal conflicts with an accepted decision,
identify the conflict and resolve it with the owner before proceeding.

For each significant accepted decision, use the next available four-digit
number and a descriptive filename such as `docs/adr/NNNN-short-title.md`.

Include the following information in each record.

- **Title and status** — Identify the decision and whether it still applies.
- **Context** — Explain the problem and constraints.
- **Decision** — State the chosen approach and why it was selected.
- **Consequences** — Describe benefits, trade-offs and follow-up obligations.
- **Supersession** — When replacing a decision, retain the original record,
  update its status and link the two records.

## When records are absent

Use available project evidence and continue where the requirements are clear.
Create the glossary or first ADR only when there is an agreed definition or
accepted decision to record. Leave speculative proposals out of these files.
