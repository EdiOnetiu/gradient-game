# 0008 Keep one unfinished game per mode

Accepted.

## Context

The game kept a single unfinished attempt. Starting Zen meant giving up a
half-finished Daily. The start screen now has a card for each mode, and each
card should offer its own game.

## Decision

Store one unfinished game for Daily, Classic, Zen and shared puzzles, each
under its own local storage key, `gradient-game.attempt.v3.<mode>`. A single
object for all modes would have to be read and rewritten on every move. Two tabs
playing different modes could then drop each other's game, as described in
[ADR 0006](0006-record-every-solve.md).

Two tabs can also play the same mode. A tab therefore remembers what it saved
last for each mode.

- Solving or resetting removes the saved game only if it is still that one.
- Starting, restarting or shuffling asks first if it would replace a game with
  moves. That includes one that another tab saved since.
- Leaving for the start screen saves the board again, and asks first if another
  tab saved a different game with moves.
- Making a move saves the board the player is looking at.

A game that cannot be stored stays in memory, so leaving for the start screen
does not lose it while the tab is open.

## Consequences

Starting a game never asks about another mode. The key used before,
`gradient-game.attempts.v3`, is removed without migration, which is acceptable
while the game is a pre-release. If two tabs keep moving in the same mode, the
last move decides which game is offered after a reload.
