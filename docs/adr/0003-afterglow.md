# 0003 Version Afterglow puzzles by board size

Superseded by [0005](0005-self-contained-puzzle-ids.md)

## Context

The [v1 generator](0002-seeded-puzzles.md) fixes the board at 6×6.
Changing its colors or dimensions would change the puzzle identified by a seed.

## Decision

Use `v2-<size>-<seed>` for Afterglow. For example, `v2-4-0` is Easy with
seed zero. The first row contains tile IDs 0, 11, 13 and 3. Medium uses
size 5 and Hard uses 6. Keep the four corners locked and apply the v1
shuffle to the remaining positions in reading order for that size.
Calling `createPuzzle(seed)` without a size retains v1.

Use the [fixed sRGB samples](../../src/features/game/engine/afterglow.ts)
for each size. The corners in reading order are #35236F, #DA3466,
#27C1C9 and #FFD572. Interpolate the top and bottom edges in OKLab,
then interpolate between them vertically. Round to 8-bit sRGB.
Storing the samples keeps rendering consistent without runtime conversion.

## Consequences

The [palette tests](../../src/features/game/engine/afterglow.test.ts)
require a minimum Euclidean distance of 5.0 in OKLab multiplied by 100
across every pair of displayed colors, including locked tiles.
This is a gameplay target. Players may still find some pairs hard to distinguish.
Changes that alter an existing puzzle require another generator version.
