# 0006 Record every solve

Accepted.

## Context

The game stored only the best score per board size and Daily date. That is
enough for a personal best but loses which gradients were solved, when and how.
Storing each new statistic separately would let the values disagree.

## Decision

Store every victory once, in every mode. Each solve gets its own local storage
key, `gradient-game.solve.v1.<at>-<random>`. Calculate everything else from them.

A single array was tried first. Two tabs winning at the same moment both read
the old array, and the second write dropped the first solve. Browsers do not
make reading and then writing one key atomic between tabs. With separate keys,
no solve is ever rewritten.

```json
{
  "id": "v3-4x4-35236fda346627c1c9ffd572-c-0",
  "mode": "Classic",
  "at": 1798027200000,
  "on": "2026-12-23",
  "hour": 14,
  "swaps": "1b2d",
  "hints": 0,
  "undos": 0,
  "patterns": false
}
```

The swaps above are shortened.

- **id** is the [puzzle ID](0005-self-contained-puzzle-ids.md).
- **mode** is `Classic`, `Zen`, `Daily` or `Shared`.
- **day** is the puzzle date. Only a Daily has it, and it must match the
  seed in the ID.
- **at** is the completion time in milliseconds. There is no start time,
  because the game never shows how long a solve took.
- **on** is the player's date at that time. The seven days of a repair count to
  it, so a later journey changes no streak. Older solves have none and use the
  UTC date of **at**.
- **hour** is the hour from 0 to 23 on the player's clock at that time, for the
  badges of the night and the morning. Older solves have none and bring no such
  badge, but a step reached before stays.
- **swaps** holds two characters per swap, one for each position. The alphabet
  is `0-9a-zA-Z-_`, so `a` is 10 and `_` is 63. Undone swaps are left out.
- **hints** and **undos** are counts.
- **patterns** tells whether tile patterns were shown at the winning swap.
- **late** is `true` when the attempt began after its day had ended, and
  absent otherwise. Finishing after midnight does not make an attempt late.

The score is never stored. A best score belongs to one puzzle ID. Replaying the swaps from the opening proves that
the entry is a real solve and gives the numbers for the score.

A day counts for the streak if one of its solves is not late. In each Monday to
Sunday week, one other day also counts if it was solved within seven days. The
earliest such solve wins. The streak ends today, or yesterday while today is
unsolved.

## Reading and writing

- Check each entry when reading. Skip a damaged or unreadable one and use the
  rest. Leave it stored, because a newer version may understand it.
- Keys come back in no fixed order. Sort by **at** where order matters.
- If a solve cannot be stored, play continues with the warning that progress
  cannot be saved.
- Remove the unfinished game only after its solve is stored.

## Consequences

New statistics need no new storage. Each solve takes about 250 characters
including its key, so the usual 5 MB hold roughly 20,000. Nothing is deleted to make room.
Changing the meaning of a field requires a new key prefix. Best scores stored before
this decision are removed without migration, which is acceptable while the game
is a pre-release.
