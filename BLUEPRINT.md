# Clone Hackathon - Round 1 Replication Blueprint

**Hour 72: Linear's issue list, taken apart and partly rebuilt**

This plan is already running. **https://nethra-r368.github.io/hour72/** is a small issue tracker built for this round, and its
34 issues are my plan for the finale. One minute shows how it works: `/`, type `is:todo`, `Enter`, `Shift`+`↓` seven times,
`S`, `5`, then `Ctrl`+`Z`.

## 1. Reference application dissected

**Product studied:** [Linear](https://linear.app): list, board, command menu, issue panel. I used its public demo workspace and
its help pages on 29 December 2026, as a visitor with screenshots. Its code, styles and network calls stayed closed.

| | Behaviour | In Linear | In my slice |
|---|---|---|---|
| 1 | One action, many doors | Status changes by `S`, the command menu, the bar at the bottom or a drag on the board | One table of commands. Every door ends in the same `commit()` |
| 2 | One target | The selected rows, or else the row under the cursor | `targets()`, used by every command |
| 3 | Layers close one at a time | `Esc` closes the menu, then drops the selection, then goes up one level | Menu, panel, selection, filter. Focus returns to the row it came from |
| 4 | Two orders of the same issues | The list runs from closest to done to furthest, the board follows the workflow | `groupsOf()` draws list, board and hours from one query |
| 5 | Many rows act as one thing | Rows that touch become one block, with one bar and one menu for "3 issues" | One operation, one saved transaction, one undo |
| 6 | Nothing typed is lost | A half-written issue comes back as a draft | The same, and errors stand beside their field |

**What the comparison caught.** My first version had two groups of the list the wrong way round, no digits in the status menu and
no tick at the present value. Small things, and exactly the kind I want to find in hour 2 and not in hour 70.

**The hardest workflow: show what is to do, pick eight, set them to done.** The eight rows stop matching the filter and leave
from under the cursor. This is where a quick rebuild loses its place. What has to happen:

1. The cursor goes to the next row that is still there, else to the one before it (`settle()`).
2. A message says what changed and offers Undo.
3. Undo brings all eight back to their places and selects them again, because the next wish is often "not done, in review".
4. All eight are saved in one transaction, so a crash cannot leave four of them done.
5. A second tab shows the same.

These are tests, by name: *without a mouse: filter, select eight, finish them, change your mind* · *undo still works after a
reload* · *two tabs stay in step*.

## 2. Visual system and responsive strategy (1440px -> 390px)

**Measured in screenshots, not read from the source.** At 1440 px: a 244 px sidebar, 44 px rows and 36 px group headings inside
one rounded work area. At 390 px a row stays one line and drops its key, labels and date.

| Width | Columns | What changes in my slice |
|---|---|---|
| 1200 and up | 232 / rest / 400 | An open issue stands beside the list |
| 1024 to 1199 | 208 / rest | The open issue floats over the list, which keeps its place |
| 768 to 1023 | 208 / rest | Buttons drop their words and keep their icons |
| up to 767 | one column | Rows get a second line, the view switch and "new issue" move to the thumb, an open issue fills the screen, the sidebar becomes a drawer |

**Tokens come first** ([tokens.css](src/css/tokens.css)): four type sizes (11/16, 13/20, 15/24, 20/28), three surfaces from page to
floating, three durations, one curve. Only things that float have a shadow. One test fails if any other file names a colour or a
duration. Another measures the contrast of every text colour on every surface, light and dark: at least 4.5 : 1.

**In the finale the numbers come from the target.** Screenshots at four widths, tokens by hour 5, a grey-box shell by hour 7. Later
my screenshot lies over the reference, the largest difference is fixed first, then it is measured again. The phone pass is at
hour 53, the side-by-side pass at hour 61.

**This was tried against the clock on 29 December,** on a booking page that was not studied before:
[Ten Minutes](https://nethra-r368.github.io/ten-minutes/) ([code and findings](https://github.com/Nethra-R368/ten-minutes)). After 20
minutes all 32 measured texts, icons and boxes of its main view stood within 1 px of the reference, on a phone 22 of 23. After 32
minutes three views, a dark theme and 17 browser tests stood. What went wrong has changed this plan:

* One script photographs every state first, also hover, loading and motion. The dry run needed five visits.
* GitHub runs the tests from hour 7 on. Its computer found a fault that mine had let pass.
* PARITY.md gets distances in pixels. "99.7 % of the pixels match" sounded good, but an empty page would have reached 98.8 %.
* Every address is opened cold once. Back had left the page.

## 3. State machine and persistence model

```
Issue  { id, num, title, note, status, priority, area, start, hours, order }
Op     { id, at, label, changes: { id, before, after }[] }

key, click, touch or menu line
  └─ one command ── commit(label, changes) ─┬─ memory ── screen   same frame
                                            ├─ IndexedDB          records and undo history in one transaction
                                            └─ other tabs         BroadcastChannel
```

* **Create, edit, move and delete are the same thing:** an operation that keeps what each touched field was before and is after.
  `before: null` is a new issue, `after: null` a deleted one.
* **Undo** plays the operation backwards and writes only the fields it changed, so a newer edit from another tab stays. A test
  makes 180 random steps and undoes them one by one, back to where it began.
* **The view is in the address:** `#/board/12?f=area:state`. Reload, back and a shared link all lead to the same screen.
* **Storage can fail.** Loading, ready, or kept in memory only, and then the screen says so. A broken record is set aside and the
  rest opens.
* **If the sealed product needs a server,** the same operations are sent to it with their id, so sending one twice does no harm.
  Not built yet: this slice keeps everything on the device.

```
App
├─ Nav                      sections with live counts, undo, shortcuts. A drawer on phones
├─ TopBar                   filter, view switch, commands, new issue
├─ List | Board | Hours     #/list  #/board  #/hours
├─ Panel                    #/board/12: title, note, fields, history
└─ Picked, Toast, Dialogs   bar for many, message with undo, menus and forms
```

`src/model` has plain functions that never touch the browser, `src/app` has state and saving, `src/ui` has components that only draw.

## 4. Shortcuts, motion and edge cases

| Keys | |
|---|---|
| `J` `K` or arrows, `H` `L` on the board | move |
| `X`, `Shift`+`↓`, `Ctrl`+`A` | select one, extend, all that is shown |
| `S` `P` `A`, then a digit | status, priority, area |
| `Alt`+`↓`, `Shift`+`→` | one place down, one column on |
| `Ctrl`+`K`, `/`, `C`, `?` | commands, filter, new issue, all shortcuts |
| `Ctrl`+`B`, `1` `2` `3` | list or board, the three views |
| `Ctrl`+`Z`, `Ctrl`+`Shift`+`Z`, `Esc` | undo, redo, close one layer |

The key handler, the command menu and the help sheet read one table ([commands.ts](src/app/commands.ts)). A test fails if a key is
bound twice.

**Motion shows where something went.** Rows and cards glide from their old place to the new one. 90 ms for hover, 160 for menus,
240 for panels and moves. With "reduce motion" the same steps happen without the movement.

**Edge cases have links, so nobody has to break anything to see them.**

| Situation | What the person sees |
|---|---|
| [Slow storage](https://nethra-r368.github.io/hour72/?try=slow) | Grey rows in the shape of the list |
| [The browser refuses to save](https://nethra-r368.github.io/hour72/?try=blocked) | Everything works, and a line says that changes end with the tab |
| [No issues yet](https://nethra-r368.github.io/hour72/?try=empty) | What to do first, with the button for it |
| [Three broken records](https://nethra-r368.github.io/hour72/?try=broken) | The other 34 open, and a line says what happened |
| [1,000 issues](https://nethra-r368.github.io/hour72/?try=many), some with 140-letter words, Tamil or Arabic | No sideways scroll. With the processor slowed 4 times a key press is drawn in 75 to 90 ms, 142 at worst |
| [A filter without results](https://nethra-r368.github.io/hour72/#/board?f=zebra) | "Nothing matches", and one button back |
| `C`, then `Enter` with no title | The error beside the field, the cursor in the field |
| No network | It opens, once it has been visited |

**Quality checks:** 26 tests without a browser and 16 workflows in a real Chrome, by keyboard, mouse and touch. Both run before
every deploy. **Not tested yet:** a real phone and a screen reader. Both have an hour in the plan (30 and 65).

## 5. Shipped proof and team roles

| Live | Code | What it is |
|---|---|---|
| [Hour 72](https://nethra-r368.github.io/hour72/) | [hour72](https://github.com/Nethra-R368/hour72) | This slice. React 19 and TypeScript, no other package reaches the visitor |
| [Ten Minutes](https://nethra-r368.github.io/ten-minutes/) | [ten-minutes](https://github.com/Nethra-R368/ten-minutes) | The dry run: one booking page rebuilt from screenshots, with the clock and the measurements |
| [FloodLine](https://nethra-r368.github.io/floodline/) | [floodline](https://github.com/Nethra-R368/floodline) | Rescue requests during floods. **3rd of 339 submissions at LaunchPad Hacks 2026** |
| [AuraBuy](https://agentic-ai-shopping-assistant.vercel.app) | [agentic-ai-shopping-assistant](https://github.com/Nethra-R368/agentic-ai-shopping-assistant) | Shopping assistant with streamed answers, compare and accounts. React 19, FastAPI, LangGraph, MongoDB. Its free server needs up to 30 seconds to wake |

**Roles.** I enter alone, so the split is by the clock:

| | Role | Finished when |
|---|---|---|
| Day 1, hours 0 to 24 | Layout and state | PARITY.md at hour 3, shell at four widths, data model tested, first public deploy at hour 19 |
| Day 2, hours 24 to 48 | Flows | Create, edit, filter, detail view, second view, command menu, drag and drop |
| Day 3, hours 48 to 72 | QA | Motion, edge cases, phone, side by side with the reference, freeze at hour 67, sent by hour 70 |

PARITY.md is one line for every thing a judge can check, with the screenshot it comes from. It decides what is finished, not how
tired I am at hour 60. Three nights of six hours are in the plan, and a test checks that no task overlaps another one or a night.

**Stack:** React 19, TypeScript, Vite, hand-written CSS, `node --test`, GitHub Pages. No UI kit, because its look would have to be
fought to reach the reference. No state library, because 77 lines of operations do the work.

**AI tools:** Claude Code (Anthropic), in this round and in the finale. It planned and wrote the code, the tests and this text.
I set the direction, approve what goes out and answer for it.
