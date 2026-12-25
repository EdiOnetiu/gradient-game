# Gradient Game

Players restore a gradient by exchanging tiles.

## Language

**Position** is a fixed cell on the board.

**Tile** is a colored piece with one home **position**. Its color travels with it.

**Locked position** is a **position** that always holds its home **tile**.
The four corners are locked. A puzzle can lock its whole edge instead.

**Focus** marks the current keyboard target. Moving focus leaves the
**selection** in place.

**Selection** is the movable **position** chosen for the first half of a swap.

**Move** is a completed exchange of two distinct movable **tiles**. The game calls it a swap.

**Duet swap** is a **move** that brings both of its **tiles** home. One swap, two tiles home.
The last move of every **attempt** is one.

**Solution** is the arrangement with every **tile** in its home **position**.

**Attempt** is one run at solving a shuffled board. Start, Shuffle Tiles, New puzzle and Restart
each begin an attempt with zero **moves** and no **selection**.
Each mode keeps one unfinished attempt.

**Preview** is the solved board of today's **Daily** on the start screen. The player
can inspect the gradient but cannot move **tiles** or shuffle it.

**Victory** ends an **attempt** when the board matches the **solution**.
The final **move** counts. The solved board and final count
remain visible with the announcement until Back to start, **Restart** or New puzzle.

**Opening** is the arrangement of **tiles** at the start of an **attempt**.

**Puzzle** combines a target gradient, its **locked positions** and an **opening**.

**Difficulty** sets the board size in Afterglow. Easy is 4×4, Medium is 5×5 and Hard is 6×6.

**Seed** is the number that sets the **opening** of a **puzzle**.

**Puzzle ID** describes a whole **puzzle** with its size, corner colors, **locked positions**
and **seed**. For example, `v3-5x5-35236fda346627c1c9ffd572-c-42` is Afterglow at Medium.

**Restart** begins a new **attempt** at the same **opening**.
Back to start keeps the attempt.

**Zen** is untimed play without scores or visible counters.

**Daily** is a shared 6×6 puzzle with its own gradient for each UTC date, Classic scoring and unlimited retries.
Its number counts the days since the first Daily. Its name stays hidden until it is solved.
On Sundays **preview** shows only the corner colors.
The UTC date at Start determines the **seed** in YYYYMMDD form.
For example, 20 December 2026 uses 20261220.

**Classic** is the scored untimed game. Its **minimum** is the fewest swaps needed
to solve the opening. A perfect solve earns 1000 points under the
[Classic scoring rules](README.md#classic-scoring).

**Hint** suggests one exchange that reduces the remaining minimum by one.
It leaves the arrangement unchanged and costs two swaps in scored modes.

**Undo** reverses the most recent remaining move during play. It subtracts
one from the move count and clears selection and the active hint.
It can be repeated until the opening is restored. The undone swap still
counts toward the score.

**Continue** restores an unfinished **attempt** with its original puzzle and scoring costs.

**Solve** is the stored record of one victory. Best scores and the **streak** are calculated from all solves.

**Gallery** shows each restored **puzzle** once, with its best **solve**.

**Favorite** marks a solved **puzzle** that the player picked. It hangs in the gallery and under Favorites.

**Late** marks an **attempt** at a **Daily** that began after its UTC day had ended.

**Streak** counts consecutive **Daily** puzzle dates ending today or yesterday in UTC. A date counts when solved in an attempt that was not **late**, or as the week's **repair**.

**Repair** is the one missed **Daily** per Monday to Sunday week that still counts because it was solved within seven days.

**Challenge** is a link to a **Daily** date or a **puzzle ID**. Its read-only view shows the opening. Starting it begins a fresh attempt.

**Shared puzzle** is a puzzle opened from a **puzzle ID** link. It uses Classic scoring but sets no personal best.

**Tile patterns** are optional marks that travel with a tile. Dot counts increase across each solved row and bar counts increase down each solved column.
