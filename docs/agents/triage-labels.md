# Triage labels

Use at most one triage state per issue. Keep applicable type labels such as
`bug`, `documentation`, `enhancement` and `question` alongside that state.

| State | Meaning |
| --- | --- |
| `needs-triage` | A maintainer needs to assess the issue. |
| `needs-info` | The reporter needs to supply missing information. |
| `ready-for-agent` | The task is sufficiently specified for an agent to implement after approval. |
| `ready-for-human` | The task requires human implementation. |
| `wontfix` | A maintainer has decided against proceeding. |

## Changing state

1. Read the issue and relevant discussion. Identify what remains unresolved.
2. Confirm authorization for the change and check that the target label exists.
   If it is missing, report the gap and leave the issue unchanged.
3. Replace the previous triage state while preserving unrelated labels.
4. Verify the resulting labels. Report any discrepancy.

Use `question` to describe the issue type. Use `needs-info` when a specific
answer is needed from the reporter. Reassess the issue when that answer arrives.

Readiness does not authorize implementation. Applying `wontfix` does not
authorize closing the issue. Follow the [tracker rules](issue-tracker.md).
