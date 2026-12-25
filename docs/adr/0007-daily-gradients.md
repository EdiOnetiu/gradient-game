# 0007 Give every day its own gradient

Accepted.

## Context

Daily used one gradient with a different opening each date. It should show a
new gradient every day, the same for everyone, without a server. The list has
to be in the public code, but future days should stay a surprise.

## Decision

The game ships a [list](../../src/features/game/daily.json) with a start date,
whole weeks of gradients and a few special dates.

- The number of a Daily is whole days since the start, plus one. Days before
  the start do not exist.
- A special date wins. Otherwise the list repeats from its beginning, so no day
  is ever empty. The start is a Monday, which keeps each weekday's style.
- Every Daily is 6×6 with corner locks. Its seed is the date as YYYYMMDD.
- On Sundays the preview hides every color except the corners.
- An entry may carry a short fact about color with a link to its source. The game
  shows the text once the day is solved. The link stays in the data for checking.

Each entry is scrambled with its own salt. This prevents accidental spoilers in
the code and search results. It is not encryption. The game decodes only the
entry it shows, and only once that day has begun. Keep readable names and
colors of Dailies out of code, tests, issues and screenshots. Tests use a
made-up list.

## Which day it is

The day is the calendar date where the player is, so a new Daily arrives at their
own midnight. A date has the same gradient everywhere. Saves, links and the list
hold plain dates without a time zone. A wrong time zone can open a day up to 14
hours early, which we accept.

After a journey west the local date can lie before a Daily already begun. That
Daily must not turn into a future one, or its solve and the streak would vanish
for some hours. So the game remembers the latest Daily begun, and today never lies
before it. It is read from saved solves too, for older saves and files. A
remembered date counts only if it has begun somewhere on Earth, and not while the
site corrects the device clock.

When online, the game sends a HEAD request to its own site and reads the `Date` and `Age` headers. If the device is more than
15 minutes ahead, the site's time counts and keeps running even if the device
clock changes. The margin allows for replies cached for up to 10 minutes, which
must not delay the new Daily at midnight. The check runs when the game opens,
when it returns to the foreground and when the connection comes back.

If the request fails or takes longer than three seconds, the game trusts the
device. A player who is offline and changes the clock can look ahead. We accept
that, because the alternative would block offline play. Once the site answers,
the game closes any Daily whose day has not begun. A link to one says only when it
opens. An unfinished one moves to its own key, `gradient-game.waiting.v1.<date>`, before anything reads or
writes the [saved Daily](0008-one-unfinished-game-per-mode.md). No other game or tab
replaces it there. When its day begins and no other Daily is saved, it becomes
the saved Daily again. Asking
before each replacement was tried first, but a second tab could still write
without asking.

## Consequences

Changing the start or an entry changes past and future days. A saved game or
solve keeps its puzzle ID, so it stays valid. It only has to be 6×6 with its
date as the seed. Dailies saved from the earlier 5×5 version are ignored. That
is acceptable while the game is a pre-release.
