# 0002 Reproduce puzzles from versioned seeds

Superseded by [0005](0005-self-contained-puzzle-ids.md)

## Context

A puzzle identifier must reproduce both the gradient and its opening order.
Shuffling the current board with browser randomness made replay depend on
earlier player actions.

## Decision

Version 1 uses the existing 6×6 RGB gradient and zero-based row-major tile
IDs. The UI supplies an unsigned 32-bit integer seed. For example, v1-0
starts with 0, 31, 23, 25, 27, 5 in the first row.

Start from home order. Omit positions 0, 5, 30 and 35. Visit the remaining
positions in descending list index order from 31 through 1. For each index
i, draw once from Mulberry32 and exchange with the position at index
floor(draw × (i + 1)), including self-picks.

If solved, repeat once from home with the next draws. If still solved,
exchange positions 1 and 2. This bounded fallback introduces a small bias.

## Consequences

The same seed replays independently of previous moves. Distinct seeds can
produce the same opening. Changes to the gradient, locks or generation that
alter an opening require a new version. Keep version 1 reference examples
in the [engine tests](../../src/features/game/engine/puzzle.test.ts).
