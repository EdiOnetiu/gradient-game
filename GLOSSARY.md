# Gradient Game

Players restore a gradient by exchanging tiles.

## Language

**Position** is a fixed cell on the board.

**Tile** is a colored piece with one home **position**. Its color travels with it.

**Locked position** is a **position** that always holds its home **tile**.
The four corners are locked.

**Selection** is the movable **position** chosen for the first half of a swap.

**Move** is a completed exchange of two distinct movable **tiles**.

**Solution** is the arrangement with every **tile** in its home **position**.

**Attempt** is one run at solving a shuffled board. Start and Shuffle Tiles
each begin an attempt with zero **moves** and no **selection**.

**Preview** is the solved board before Start or after Reset. The player
can inspect the gradient but cannot move **tiles** or shuffle it.

**Victory** ends an **attempt** when the board matches the **solution**.
The final **move** counts. Dismissing the announcement leaves the solved
board and count in place until Reset.

**Opening** is the arrangement of **tiles** at the start of an **attempt**.

**Puzzle** combines a target gradient, its **locked positions** and an **opening**.

**Seed** is a number that identifies a **puzzle** together with its generator version.
