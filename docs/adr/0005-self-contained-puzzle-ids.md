# 0005 Carry size, colors and locks in the puzzle ID

Accepted. Supersedes [0002](0002-seeded-puzzles.md) and [0003](0003-afterglow.md).

## Context

Version 1 and 2 IDs name a generator and a seed. The gradient lives in the
code, so every new gradient needs another generator version or a lookup table.
The game should offer many gradients, on more board sizes, without either.

## Decision

A version 3 ID describes the whole puzzle.

`v3-<width>x<height>-<corners>-<locks>-<seed>`

For example, `v3-5x5-35236fda346627c1c9ffd572-c-42` is Afterglow on a 5×5 board.

- **Size** is `4x4`, `5x5`, `6x6`, `7x7`, `8x8` or `4x6`, width first.
- **Corners** are four sRGB colors as 24 lowercase hex digits, in the order
  top left, top right, bottom left, bottom right.
- **Locks** are `c` for the four corners or `e` for the whole edge. A `4x6` board
  allows only `c`, because a locked edge would leave just eight tiles to move.
- **Seed** is an integer from 0 to 4294967295 without leading zeros.

Colors live in the ID so that a link or save always shows the same gradient,
even after the game's own lists of gradients change. Each puzzle has exactly
one spelling. Anything else is invalid, and parsing returns null.

Convert the corners to OKLab. Interpolate the top and bottom edges, then
interpolate between them vertically. Round to 8-bit sRGB. If any color falls
outside sRGB, the ID is invalid. Clipping it would distort the gradient.

Tile IDs are zero-based home positions in reading order. Start from home and
list the unlocked positions in reading order. Visit that list from its last
index down to 1. For each index i, draw once from Mulberry32 and exchange with
the position at index floor(draw × (i + 1)), including self-picks. If the
result is solved, repeat once from home with the next draws. If it is still
solved, exchange the first two unlocked positions. This is the version 2
shuffle, so the same seed gives Afterglow the same opening and colors in both.

A lock icon is white or ink (#171625), whichever contrasts more with its tile.

## Color distance

Afterglow keeps 5.0 or more between any two tiles, measured as Euclidean
distance in OKLab multiplied by 100. That stays the normal target. Some Daily
puzzles will go lower on purpose, to 4.0 or 3.6, because closer colors are how
the week gets gradually harder on a fixed board size. The distance is a choice
made when picking gradients. Parsing does not enforce it, so an ID made by
hand can contain colors that are hard or impossible to tell apart.

## Consequences

New gradients need no code or version change. IDs and links get longer.
Colors are calculated at runtime, so a channel may differ by one step between
browsers. Tiles are identified by position, which keeps the puzzle the same.
The [reference puzzles](../../src/features/game/engine/fixtures/puzzles.json)
fix the expected colors, openings and lock icons. A change that alters any of
them requires version 4.

Versions 1 and 2 are gone. Their links open the start screen, and their saves,
scores and favorites are deleted without migration. That is acceptable while
the game is a pre-release.
