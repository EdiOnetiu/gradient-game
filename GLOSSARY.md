# Gradient Game

Players restore a gradient by exchanging tiles.

## Language

**Position** is a fixed cell on the board.

**Tile** is a colored piece with one home **position**. Its color travels with it.

**Locked position** is a **position** that always holds its home **tile**.
The four corners are locked.

**Focus** marks the current keyboard target. Moving focus leaves the
**selection** in place.

**Selection** is the movable **position** chosen for the first half of a swap.

**Move** is a completed exchange of two distinct movable **tiles**.

**Solution** is the arrangement with every **tile** in its home **position**.

**Attempt** is one run at solving a shuffled board. Start, Shuffle Tiles and Restart
each begin an attempt with zero **moves** and no **selection**.

**Preview** is the solved board before Start or after Reset. The player
can inspect the gradient but cannot move **tiles** or shuffle it.

**Victory** ends an **attempt** when the board matches the **solution**.
The final **move** counts. The solved board and final count
remain visible with the announcement until Reset or **Restart**.

**Opening** is the arrangement of **tiles** at the start of an **attempt**.

**Puzzle** combines a target gradient, its **locked positions** and an **opening**.

**Difficulty** sets the board size in Afterglow. Easy is 4×4, Medium is 5×5 and Hard is 6×6.

**Seed** is a number that identifies a **puzzle** together with its generator version
and, for Afterglow, its board size.

**Restart** begins a new **attempt** at the same **opening**.
Reset returns to **preview** instead.

**Undo** reverses the most recent **move** during play. It subtracts one
from the count and clears the **selection**. Another move is required
before Undo is available again.
