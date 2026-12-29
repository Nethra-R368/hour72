# Hour 72

**Live: https://nethra-r368.github.io/hour72/**

A small issue tracker, fast enough to drive from the keyboard. Its 34 issues are my build plan for the
72-hour finale of [Clone Hackathon](https://hax.baby/clone), so the plan and the proof are the same thing.
The written plan is in [BLUEPRINT.md](BLUEPRINT.md).

> **What this is.** A Clone Hackathon round 1 build by [Nethra-R368](https://github.com/Nethra-R368), started on
> 29 December 2026. It studies how [Linear](https://linear.app) behaves and rebuilds a slice of it clean-room, from using the
> [public demo workspace](https://linear.app/demo) and reading the public help pages. No code, styles, icons, texts or network
> calls were looked at or copied. It is not connected to Linear, has its own name and look, and asks for no account.

![The 72-hour plan on a clock, with one task open](docs/hours.png)

| ![The same issues as a board](docs/board.png) | ![The list on a phone](docs/phone.png) |
|---|---|

## Try it in one minute

| Press | What happens |
|---|---|
| `/` then `is:todo` then `Enter` | 25 issues, the cursor is on the first |
| `Shift` + `↓` seven times | eight are selected |
| `S`, then `5` | done: they leave the list and the cursor lands on the next row that is still there |
| `Ctrl` + `Z` | all eight return to their places, selected again |
| reload, then `Ctrl` + `Z` | the undo history survived the reload |
| `2`, `3` | the same issues as a board and as 72 hours, same filter, same selection, same cursor |
| `?` | every shortcut |

On a phone: hold a card to drag it, tick boxes to act on several, undo from the message or the menu.

Edge cases have links, so nobody has to break anything to see them:
[slow storage](https://nethra-r368.github.io/hour72/?try=slow) ·
[storage refused](https://nethra-r368.github.io/hour72/?try=blocked) ·
[empty project](https://nethra-r368.github.io/hour72/?try=empty) ·
[broken records](https://nethra-r368.github.io/hour72/?try=broken) ·
[1,000 issues with awful titles](https://nethra-r368.github.io/hour72/?try=many)

## What the study found

| In Linear, seen on 29 December 2026 | Here |
|---|---|
| The list runs from closest to done to farthest from done, the board follows the workflow | the same |
| `S` opens the choices with the present one ticked, a digit picks one | the same, also for priority and area |
| Selected rows that touch become one block | the same |
| A half-written issue is still there after closing the window | the same |
| Going from list to board drops the selection | kept, because the next thing people do usually needs it |
| At 390 px a row stays one line and hides its key, labels and date | two lines, nothing hidden |
| At 1440 px: sidebar 244 px, rows 44 px, group headings 36 px (measured in screenshots) | 232, 40 and 36. This is a study with its own proportions, not a copy |

## The dry run

The method was tried against the clock on 29 December, on a booking page that was not studied before:
**[Ten Minutes](https://nethra-r368.github.io/ten-minutes/)** ([code, measurements and what went wrong](https://github.com/Nethra-R368/ten-minutes)).
After 20 minutes all 32 measured texts, icons and boxes of its main view stood within 1 px of the reference. After 32 minutes it had
three views, a dark theme and 17 browser tests. Then GitHub's computer failed one of them, and a stricter way of measuring found
errors that the first one had hidden. Five steps of the plan have changed because of it.

## Run it

Node 22.18 or newer.

```bash
git clone https://github.com/Nethra-R368/hour72
cd hour72
npm ci
npm run dev            # http://localhost:5173
npm test               # data model, filter, shortcuts, contrast of every text colour
npm run build
npm run test:browser   # 16 workflows in a real Chrome, needs Chrome installed
```

## How it works

```
key, click, tap or menu line
        │
        ▼
one command ──► commit(label, changes) ──► memory ──► screen      same frame
                                              ├─────► IndexedDB   records and undo history in one transaction
                                              └─────► other tabs  BroadcastChannel
```

* **One way to change data.** An operation stores what every touched field was before and is after
  ([ops.ts](src/model/ops.ts)). Undo, redo, the history in the panel, saving and other tabs read that same list.
  Undo puts back only the fields it changed, so a newer edit from another tab stays.
* **One table of commands.** The key handler, the command menu and the help sheet read
  [commands.ts](src/app/commands.ts), so none of them can be out of date. A test fails if a key is bound twice.
* **One query, three drawings.** List, board and hours all come from `groupsOf` in [query.ts](src/model/query.ts).
  That is why filter, selection and cursor survive a switch. The view lives in the address: `#/board/12?f=area:state`.
* **One file with colours, sizes and durations**, [tokens.css](src/css/tokens.css). A test fails if another file names its own.
  Less motion is one rule there.

| Folder | What is in it |
|---|---|
| `src/model` | plain functions without a browser: types, operations, filter, search, the plan itself |
| `src/app` | state, saving, address bar, commands |
| `src/ui` | React components that only draw |
| `src/css` | tokens first, then base, layout, views, floating |
| `test`, `browser` | tests without and with a browser |

React and React DOM are the only packages that reach the visitor. No UI kit, no state library, no drag library.

## Measured

| | |
|---|---|
| Sent to a first visitor | 86 KB script, 6 KB styles, 49 KB font (compressed) |
| One key press with 1,000 issues, processor slowed 4 times | 75 to 90 ms until drawn, 142 ms at worst, in three runs |
| Sideways scroll at 360, 390, 768, 1024, 1200 and 1440 px | none, also with 140-letter words |
| Contrast of text, light and dark, on every surface | at least 4.5 : 1 |

The numbers come from `npm run build` and `npm run test:browser` on an ordinary laptop, 29 December 2026.

## What it does not do

No accounts and no server: everything stays in your browser. A shared link carries the view, not the data.
If two tabs edit the same field of the same issue, the last one wins.
It has not been tested on a real phone or with a screen reader yet.

## AI

Built with **Claude Code** (Anthropic). It planned and wrote the code, the tests and this text. I set the direction,
approve what goes out, and answer for it.

## Licence

Code: [MIT](LICENSE). Font: Inter, [SIL Open Font License](src/css/inter-LICENSE.txt).
