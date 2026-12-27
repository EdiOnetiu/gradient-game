# Gradient Game

[![Gradient Game checks](https://github.com/EdiOnetiu/gradient-game/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/EdiOnetiu/gradient-game/actions/workflows/pages.yml)

Restore a gradient one swap at a time. Chase a perfect score in Classic,
settle into Zen or try the same Daily puzzle as a friend.

**[Play Gradient Game](https://edionetiu.github.io/gradient-game/)** ·
[Try the puzzle below](https://edionetiu.github.io/gradient-game/?puzzle=v3-5x5-35236fda346627c1c9ffd572-c-42)

| Opening                                                        | Optional patterns                                              | Solved                                               |
| -------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------- |
| ![Shuffled Medium board with locked corners](docs/opening.png) | ![The same tiles marked with dots and bars](docs/patterns.png) | ![The completed Afterglow gradient](docs/solved.png) |

| Classic                                                                                              | Your gallery                                                                                          | Badges                                                                          |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![The first chapter with eight solved levels, their three marks and the next level](docs/levels.png) | ![Me with the picture that grows by a tile for every solved gradient, above the gallery](docs/me.png) | ![The badges, earned ones in color and the others as outlines](docs/badges.png) |

## Install and play offline

Open the game online and open **Settings** to check for **Ready for offline play**.
In Safari on iPhone, use **Share → Add to Home Screen**, enable **Open as
Web App** when offered, then tap **Add**. [Apple’s installation guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)
shows the menu. In other browsers, use **Install** on the start screen or in **Settings** when it is there.

Safari can delete the progress of a site after seven days of use without a visit. The installed
game has storage of its own and starts empty on iPhone, so save your progress to a file first
and open the file there.

Launch the installed game online once and wait for the same ready message
before disconnecting. You can play, resume a save and start Daily offline.
Offline, Daily uses the device clock. Sending a link to someone may need a connection.

Progress belongs to the browser or installed app that saved it. They may
have separate storage. Removing site data clears progress and cached files.
If offline play stops working, reopen online. For updates, visit online,
close all game tabs and windows, then reopen.

See the [contribution guide](CONTRIBUTING.md) to report a bug, propose a
change or prepare a pull request.

See the [game glossary](GLOSSARY.md) and [puzzle state decision](docs/adr/0001-puzzle-state-and-identity.md).

## How to play

The start screen shows the Daily in a large card, with a card each for Classic and Zen below.
**Back to start** under **More** keeps your game there.

- **Classic** has nine chapters of twelve levels. Solving a level opens the next, and a level cannot
  be failed. Your solution is scored against the fewest possible swaps.
  A finished chapter gives you a poster of its gradients and a title for your profile.
- **Zen** hides scores and counters. Hint, Undo and Shuffle remain available.
- **Daily** gives everyone the same new 6×6 gradient for each date with
  Classic scoring. Restart retries the same puzzle, even after midnight.
  Go back to the start for the current day. Daily has no Shuffle.

Each Daily has a number and a date. Its name appears once you solve it, also in
the file name of a download. Each day adds a short fact about color. The week
gets gradually harder, and on Sundays the preview shows only the four corners.

The date on the Daily card is your own and changes at your midnight. When online,
the game compares your device clock with its own site, so a clock set ahead does
not open future days. Continuing or replaying keeps the original puzzle date.
A streak counts consecutive solved puzzle dates through today or yesterday.
A day counts when its attempt began on that day, even if you finish after
midnight. Each week from Monday to Sunday, one missed day also counts if you
solve it within seven days.

After you solve a Daily, a row of seven days shows your week, Monday first.
Solved days show their gradient. If solving a missed day would save your
streak, a link offers that day. The number of **days played** counts every day with a solve in any
mode. It only ever grows.

Each mode keeps [its own unfinished game](docs/adr/0008-one-unfinished-game-per-mode.md),
and so does a shared puzzle. Its card shows **Continue** and a small picture of the board, with a quiet
**Start new** or **Restart** below.
Continue restores your swaps, Undo history and hint costs on this browser.
Starting another game asks first only if that mode has swaps to lose.
Solving clears the game of that mode. **Remove** gives up a shared puzzle. Daily is always 6×6.

The button in the Classic card starts or continues the next level. The rest of the card opens the
page with all levels: solved ones show their gradient, three dots say solved, without hints and perfect, and the next
one is outlined. Any solved level can be played again. After a win, **Next level** goes on.
A shared link to a level opens as a shared puzzle and opens no level. After a Daily solve,
the Daily card shows the finished artwork, **Completed today**, the days you have played, your streak and best score.
**Restart Daily** asks before replacing an unfinished attempt at today's puzzle.
Replays count. **Personal best** appears when you beat your earlier score on
the same Classic puzzle. Zen keeps no scores. The browser keeps a
[record of every solve](docs/adr/0006-record-every-solve.md) and calculates best
scores and the streak from them. Clearing site data removes
these local records and progress. **Settings** can save them to a file and open one.
A file adds what is missing and never replaces an unfinished game. **Settings** shows when you
last saved. **Start over** deletes your solves, or everything, after a question.
If browser storage is blocked or full, play can continue without saving.

Zen comes in 4×4 (Easy), 4×6 and 5×5 (Medium), 6×6 and 7×7 (Hard). The start screen remembers
the size and, if you choose one, the mood of the colors, Soft, Warm or Cool, and shows the Zen gradient you solved last. Every game
gets a new random gradient with colors that can be told apart. If your device needs too long to
find one, and always for 7×7, the game takes a prepared gradient, turned or mirrored.
Its [puzzle ID](docs/adr/0005-self-contained-puzzle-ids.md) holds the colors, so a link
shows the same gradient.

**Share puzzle** sends a link to the same gradient and opening. It opens as a
shared puzzle with Classic scoring, without changing your personal bests.
Daily links open the Daily of the original date. Inspect the shared opening before choosing **Play shared**.
If you have an unfinished shared puzzle or, for a Daily link, an unfinished Daily,
**Keep my game** resumes it. **Back to start** opens the start screen.
Opening a link leaves your saved games intact. Invalid links
return to regular play, and a link to a Daily that has not begun for you says when it opens.

After a win, **Share result** includes the link, score, swaps, hints and
undos. Zen shares only the win and link. For a solved gradient a switch adds your fingerprint to the
link. Your friend sees it beside their own once they have solved it too. If native sharing is unavailable, the game tries the clipboard
and then offers text to copy manually. **Download PNG** saves the solved
gradient without controls or scores. Its longer side is 2400 pixels. On supported devices,
**Share artwork** sends the same PNG through the system share sheet.

A solved Daily also has a **Daily picture** under **Take it with you**: your fingerprint with the
number of the Daily, its date, your score, a streak of two days or more and your name if you gave
one. It never shows the name of the Daily.

After a win, switch the picture between **Gradient** and **Fingerprint**. The fingerprint draws an
arc from the first tile of each swap to the second, and tells how many swaps you made, your
longest one and the busiest tile. Undo removes a swap from the drawing. Share and Save use the
picture you chose. A perfect score hangs in a frame made of its four corner colors.

The name of the game at the top always leads to the start screen and keeps your game. The round picture at the top opens **Me** with your name and three parts: **Pictures** with your **Gallery**, **Days** and **Finds**.
Name and picture are optional and stay on your device. **Edit** changes the name, and
**Picture** in an open gradient changes the picture. Every gradient you restore
hangs there once, newest first. A better replay takes its place. **See all** opens
the full gallery, where you can choose a mode, a color and a month. A gradient without a name
goes by its colors until you give it one. The switch above the gallery shows
all fingerprints at once. Open a gradient to see
its date, swaps, hints and score, to turn it between gradient and fingerprint,
and to share or download it. Zen gradients show no numbers. **Add to favorites**, there
or after a win, also hangs it under **Favorites**. Clearing site data
empties both, so save your progress to a file to keep a copy.

**Older days** on the Daily card opens a calendar with every Daily since the first one. Solved
days show their gradient. An older day does not extend the streak, except for one repair a week.
**Days** on Me shows the last seven days of the streak. After 7, 30 and 100 days in a row a special
gradient opens. It stays, even when the streak ends. **Your picture** gets one tile for every
gradient you solve and grows into a large color wheel of your own. **Colors** is a map of the colors you have met at the corners of your gradients, each with a name, with the color wheel above it and below it the **color facts** you learned from every solved Daily. **Seasons** hangs one gradient for
every day you play, on pages of 30 places for each season. A full page is followed by a new one. Nothing there ends or gets lost. When a month is over, all its gradients hang together on one poster you can save, at the end of **Days**. **Finds** has your colors, your **Stats** and your badges. After five solves the stats also say something **about you**: your player type, your duet swaps, where you often start, your color mood, your year in tiles, and more as you play. Zen counts
toward solved gradients and tiles, never toward scores. **Badges** come with playing,
most of them in three steps, and some stay hidden until you find them. **Masterpiece** fills
tile by tile and is done when all 32 badges are, the eight secret ones too. A badge added after 1.0 is an extra. The wall shows how far you are with each. Select one to see its rule, your progress, when and with which gradient you reached each step and, for a set such as hues or chapters, what is still missing. You can use it as the title below your
name or put it on your shelf. At the end, **Birthday gradient** asks once for your
birthday and keeps its gradient there. Your own birthday always counts as perfect. For badges only its first solve does, and a shuffled birthday is no new gradient.
The day and month stay on your device and in your progress file. **Edit** changes them.

Select **Start Daily** or **Start Classic**, or choose a size and select **Start Zen**. After solving today’s puzzle, choose
**Replay Daily** to try again.
A new player first restores one tiny gradient with two swapped tiles, or skips it.

Open **Help** for scoring and keyboard controls. Select two tiles to swap
them. The selected tile lifts up. Tiles with a lock stay in place and shake a little when
tapped. Select the same tile twice to cancel. During a game the screen stays on, for up to
five minutes without a swap.
When you finish, the tiles join and the locks disappear. **Play again** repeats
the same opening. **New gradient** in Zen starts another one
of the same size. **Shuffle** mixes a shared puzzle again. Every mode except Zen shows a score breakdown. Zen leaves the
artwork unscored. When you solve a gradient again, your best score from before stands beside the
new one.

**Make your own** below the sizes turns a photo, a birthday or four colors you pick into a gradient
to play or share. The photo is read on your device and never sent anywhere.

Without a chosen mood, more than half of the new Zen gradients lean to the colors of the season outside. A piece in your
gallery can fill the whole screen.

**Settings** has three lists: How it looks, The board and Your progress.
The theme is System, Light or Dark. Your choices stay in this browser. Tiles glide for
300 ms after a swap or Undo. You can make your next swap immediately.
Reduced motion in Settings or your operating system turns off the glide,
panel and win animations.

- **Drag** a movable tile onto another to swap them. Release
  outside the board, over a gap or on a locked corner to cancel. On touch
  screens, start scrolling outside the movable tiles.
- **Settings → Show tile patterns → On** adds marks and spoken counts to the tiles. Arrange
  dots in increasing order from left to right and bars from top to bottom.
  Open **How to read a tile** for a visual example. Toggle patterns at any time without changing your attempt or score.
- **Settings → Tiles without gaps → On** removes the lines between the tiles while you play.

- **Keyboard** — Tab enters and leaves the board. Arrow keys move focus.
  Home and End go to the ends of the current row. Enter or Space selects
  a tile. Escape cancels a selection or a confirmation.
- **Hint** clears your selection and marks two tiles with dashed outlines.
  Swap them to get one swap closer to the solution. If one of them clearly stands out from
  its row, column or neighbors, a sentence says how. You can also choose
  any other swap. The hint clears when the board changes.
- **Undo** reverses one swap at a time, back to the opening, until you win. **Redo** makes it
  again, until you make a new swap or leave the page. It counts like the same swap by hand.
- **More** opens Restart, Back to start, Share puzzle and, in Zen and shared puzzles, Shuffle Tiles.
  **Restart** restores this puzzle’s starting layout.
- **Shuffle Tiles** starts a new shuffle of the same gradient.

During play, Restart asks for confirmation after more than two swaps, and Shuffle Tiles
after any swap. Cancel keeps your progress and selection.

### Classic scoring

Take as long as you like. Every opening has a fewest number of swaps that solves it.
Match it without help to earn 1000 points on any size.

Divide 1000 times that number by all swaps made (including undone swaps)
plus two per hint. Round to the nearest point. For example, an opening
that needs at least 8 swaps, solved in 9 swaps with 1 Undo and 1 Hint, earns
667 points (8000 divided by 12). Restart and Shuffle clear all counts.

## Local development

Use Node.js 24 and npm 11. If your version manager supports `.nvmrc`, select
the version it specifies. Check with `node -v` and `npm -v`.

From the repository root, run

```sh
npm ci
npm run dev
```

Open the URL Vite prints, normally http://127.0.0.1:3000/gradient-game/.
The existing `npm start` command also starts Vite.

Run `npm run dev:inspect` to start Vite and open the game with `?dev=1`.
This shows each tile's home position (starting at 1 in reading order) and the
puzzle ID during play and victory.
Production builds ignore this flag.

## Checks and deployment

Use `npm run format` to apply Prettier to source, tests, HTML and tooling
configuration. Use `npm run format:check` to check without writing files.

Run `npm run validate` before opening a PR. It runs Prettier checks, ESLint, tests, TypeScript
checks and the production build. Use `npm run lint`, `npm test` or `npm run typecheck`
for individual checks. After a successful build, use `npm run preview`
to serve the generated site locally.

### Coverage

Run `npm run test:coverage` to execute Vitest with V8 coverage. The report
includes all production code under `src/`, even files that no test imports.
Test files and fixtures are excluded. Aim for at least 95% branch coverage in
`src/features/game/engine/`. The browser tests are not counted, and this check
is separate from CI validation.

### Browser tests

After `npm ci`, install the Playwright browsers once and repeat after Playwright
upgrades. On Linux, add `--with-deps` to the install command for system libraries.

```sh
npx playwright install chromium firefox webkit
npm run validate
npm run test:e2e
```

Playwright starts a preview of the existing production build on port 4173.
Rebuild after source changes and stop any other preview first. The suite
checks start, corner colors, swapping, swap count and reset in Chromium,
Firefox, WebKit and emulated iPhone 13 and Pixel 7 browsers. Both phone
profiles tap a locked corner, select and cancel every movable position,
and check that scrolling across the board leaves the swap count unchanged.
The suite solves a puzzle by keyboard on desktop and by touch on the
emulated phones. It checks the final count and return to preview.
Layout checks cover 320 to 1280 CSS pixels, enlarged text and changes
in orientation and theme during play.

### Deployment

Pull requests targeting main run `npm run validate` and `npm run test:e2e`. Pushes
to main run the same checks and publish the resulting build to GitHub Pages.
To redeploy, open Actions → Gradient Game → Run workflow and select main.
The repository Pages source must be GitHub Actions.

### Release drafts

Before preparing a release, check the deployed game on a phone and desktop.

- Install on iPhone, make a swap, then reopen offline and undo it. Repeat
  after an update with all old tabs closed.
- Try touch dragging on Hard and share a solved PNG to a native app.
- With VoiceOver and NVDA, check the Daily date, row and column announcements,
  hint pair, confirmation focus and final score. Try 200% text and reduced motion.

After verifying the deployed revision, run **Actions → Prepare release draft**
on main. Enter a new stable version such as `1.0.0`. The workflow prepares a
draft for that revision with a `v` prefix and generated notes. Review the
commit, tag and notes before publishing manually. Deploying Pages does
not publish a release.

## Architecture

React renders the board and controls. The [TypeScript engine](src/features/game/engine)
owns deterministic puzzles, scoring and moves. [Local progress](src/features/game/saved/progress.ts)
validates solves and calculates records from them, [attempts](src/features/game/saved/attempts.ts)
keeps unfinished games, [storage](src/features/game/saved/storage.ts) holds the keys and settings,
and [saveFile](src/features/game/saved/saveFile.ts) moves everything to another device. The production build bundles
[DM Sans and Space Grotesk](https://github.com/fontsource/fontsource) locally
with their licenses in `dm-sans-license.txt` and `space-grotesk-license.txt`.
The interface icons are from [Lucide](public/lucide-license.txt).
The [offline worker](scripts/worker.js)
is generated with a list of build assets. See the [cache update decision](docs/adr/0004-offline-play.md).
Use the production preview to test offline play. Development skips registration.

[One hook](src/features/game/useGame.ts) holds the game and its actions. The start, playing
and victory views only show it. `#me` opens a personal screen with the gallery, and
`#me/<puzzle ID>` one gradient on it. `#me/gallery`, `#me/favorites`, `#me/calendar`, `#me/colors`, `#me/seasons`,
`#me/stats` and `#me/badges` show all of one part.

## Roadmap

Next checks include installation and updates on physical iPhones, touch
gestures and screen reader feedback. See [open issues](https://github.com/EdiOnetiu/gradient-game/issues)
for current work.

## Puzzle generation

Every puzzle has an ID that carries its size, corner colors, locks and seed.
Open one with `?puzzle=<ID>`, or a Daily with `?daily=<YYYY-MM-DD>`. Read the
[puzzle ID decision](docs/adr/0005-self-contained-puzzle-ids.md) for the format
and replay rules.
