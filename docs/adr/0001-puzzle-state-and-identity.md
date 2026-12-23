# 0001 Keep tile identity and game state in TypeScript

Accepted

## Context

The original board stored CSS colors and compared them to determine victory.
Selection, move count and board updates lived in separate React state variables.
Testing a sequence of moves required rendering the UI.

## Decision

Identify each [tile](../../GLOSSARY.md) by its zero-based home position in
reading order. The board maps positions to tile IDs. For example, after
swapping positions 1 and 2 on a solved board, the first row holds 0, 2, 1,
3, 4, 5. The rendered cells keep their position keys.

Use a pure reducer for selection, exchanges, counts and game controls.
React now supplies a [seed](0005-self-contained-puzzle-ids.md) and announces a solution after committing
the board. Replaying a reducer action consumes no randomness.

## Consequences

The reducer can be tested without a browser. Each swap copies one ID per tile.
Changing how a color is formatted cannot change the solution. If a future
palette contains identical colors, revisit whether visually interchangeable
tiles should count as solved in either order.
