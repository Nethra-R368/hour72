// The plan for the 72-hour finale, stored as ordinary issues. Hour 0 is the kickoff.
import type { Area, Issue, Priority, Status } from './types.ts';

export const KICKOFF = Date.parse('2027-01-03T17:17:00+05:30');
/** Three nights of six hours are part of the plan: 00:17 to 06:17. */
export const NIGHTS: readonly [from: number, to: number][] = [[7, 13], [31, 37], [55, 61]];

type Line = [status: Status, priority: Priority, area: Area, start: number | null, hours: number, title: string, note: string];
const PLAN: Line[] = [
  ['done', 3, 'proof', null, 1, 'Take the reference apart into six behaviours', 'One action through many doors. Layers that close one at a time. Two views of one query. Edits that show at once. Undo for everything. A draft that is never lost.'],
  ['done', 4, 'state', null, 1, 'One way to change data', 'commit(label, changes). Undo, history, saving and other tabs all read the same list of operations.'],
  ['done', 3, 'interaction', null, 1, 'One table for every shortcut', 'The key handler, the command menu and the help sheet read the same table, so none of them can be out of date.'],
  ['done', 3, 'edges', null, 1, 'Give every edge case its own link', 'Slow storage, blocked storage, broken data, an empty project and 1,000 issues each open from the command menu.'],
  ['review', 3, 'proof', null, 1, 'Round 1 blueprint', 'With the judges.'],
  ['done', 3, 'layout', null, 1, 'Dry run: rebuild one screen I have never studied', 'A booking page, on 29 December: nethra-r368.github.io/ten-minutes. Its README has the clock, the measurements and what went wrong. Five steps below have changed because of it.'],

  ['todo', 4, 'proof', 0, 2, 'List every screen, state and shortcut', 'By using the product, with one script that photographs every state, also hover, loading and motion. In the dry run I had to go back five times. Its code, styles and network calls stay closed.'],
  ['todo', 4, 'proof', 2, 1, 'Write PARITY.md', 'One line for each thing a judge can check, with the screenshot it comes from and its distance in pixels. This list decides what is finished, not how tired I am at hour 60.'],
  ['todo', 4, 'layout', 3, 2, 'Tokens: type, surfaces, spacing, motion', 'Read from the screenshots. Large things follow the reference, small text follows the contrast rule. After this no other file may name a colour or a duration, and a test checks that.'],
  ['todo', 4, 'layout', 5, 2, 'Shell at 1440, 1024, 768 and 390 px', 'Grid, panes and scroll areas with grey boxes for content. Widths are compared with the screenshots before any detail goes in. Pushed at once, so GitHub runs the tests from here on: in the dry run its computer found a fault that mine let pass.'],
  ['todo', 4, 'state', 13, 3, 'Data model and operations, with tests', 'Create, edit, move, delete, undo and redo as plain functions. No screen needed to test them.'],
  ['todo', 3, 'state', 16, 2, 'Save on the device, two tabs in step', 'IndexedDB for records and history, BroadcastChannel for other tabs, memory when storage is blocked.'],
  ['todo', 3, 'proof', 18, 1, 'First public deploy', 'README, how to run it, what AI wrote, and the line that says it is a Clone Hackathon build. From here every push goes live.'],
  ['todo', 4, 'layout', 19, 5, 'Main screen with real records', 'The screen judges see first gets the most hours.'],

  ['todo', 4, 'state', 24, 3, 'Create and edit', 'Errors stand beside their field and take the focus. Closing the dialog keeps the draft.'],
  ['todo', 3, 'state', 27, 3, 'Filter, search, sort and group', 'Kept in the address bar, so reload, back and a shared link all work. Every address is opened cold once: in the dry run Back left the page.'],
  ['todo', 3, 'edges', 30, 1, 'Open the live site on a real phone', 'Fix whatever hurts most before going to bed.'],
  ['todo', 3, 'layout', 37, 3, 'Detail view with history', 'Beside the list on a desktop, over it on a tablet, full screen on a phone.'],
  ['todo', 3, 'layout', 40, 2, 'Second view of the same data', 'Selection, filter and cursor survive the switch.'],
  ['todo', 4, 'interaction', 42, 3, 'Command menu and every shortcut', 'All of them in one table, tested for clashes.'],
  ['todo', 3, 'interaction', 45, 3, 'Drag and drop', 'Mouse, touch and keyboard. Escape puts the card back.'],

  ['todo', 3, 'interaction', 48, 2, 'Motion, and its calm twin', 'Three durations and one curve. People who ask their device for less motion get the same steps without the movement.'],
  ['todo', 4, 'edges', 50, 3, 'Loading, empty, error, offline, blocked', 'Every one reachable by a link, so judges do not have to break anything to see them.'],
  ['todo', 4, 'layout', 53, 2, 'Phone pass at 390 and 360 px', 'Thumb reach, keyboard open, long titles, no sideways scroll.'],
  ['todo', 4, 'layout', 61, 3, 'Side by side with the screenshots', 'Four widths, light and dark. The largest difference is fixed first, then measured again.'],
  ['todo', 2, 'edges', 64, 1, '1,000 records on a slow processor', 'Also 300-letter words, Tamil and right-to-left text.'],
  ['todo', 3, 'edges', 65, 1, 'Keyboard only, then screen reader', 'Every workflow from PARITY.md, without touching the mouse.'],
  ['todo', 3, 'proof', 66, 1, 'Feature freeze', 'From here only failed lines in PARITY.md get fixed.'],
  ['todo', 3, 'proof', 67, 1, 'Clean clone test', 'Follow the README in an empty folder. If a step is missing, it is written now.'],
  ['todo', 4, 'proof', 68, 1, '60-second walkthrough', 'One workflow from start to finish, no slides.'],
  ['todo', 4, 'proof', 69, 1, 'Submit', 'Two hours stay unused on purpose.'],

  ['backlog', 1, 'state', null, 4, 'Small server so two people can share a project', 'The same operations are sent with their id, so sending one twice does no harm.'],
  ['backlog', 1, 'interaction', null, 2, 'Menus on right click', 'A third door to the same table of commands.'],
  ['backlog', 1, 'edges', null, 2, 'Import from a file', 'With a preview of what will change.'],
];

export function seed(): Issue[] {
  return PLAN.map(([status, priority, area, start, hours, title, note], i) => ({ id: `s${i + 1}`, num: i + 1, title, note, status, priority, area, start, hours, order: i }));
}

/** For ?try=many: the plan, then copies until there are 1,000, some of them with titles that try to break the layout. */
export function many(count = 1000): Issue[] {
  const base = seed();
  const hard = ['Averyveryverylongwordwithoutanyspace'.repeat(4), 'வெள்ளம் வந்தால் முதலில் யாரை அழைப்பது?', 'هذا عنوان مكتوب من اليمين إلى اليسار', '<b>Not bold</b> & "quoted"'];
  return Array.from({ length: count }, (_, i) => {
    const from = base[i % base.length];
    return i < base.length ? from : { ...from, id: `m${i + 1}`, num: i + 1, order: i, title: hard[i % 41] ?? `${from.title} (${Math.floor(i / base.length) + 1})` };
  });
}
