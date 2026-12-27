/** S633 user-sim reds: re-rate by key, retract after a worklist rating, failed link (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entry = (subject: string, title: string) => ({ id: `e-${subject}`, subject, title, body: '', link: null, origin: 'page' });
const own = (subject: string, value: number) => ({ id: `own-${subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 });

/** A real-shaped C2: the self worklist lists every cell the person has not rated. */
function mount(entries: { subject: string; title: string }[], rated: Map<string, number>) {
  let handler: (event: { type: string; function: string; args: { scale: string } }) => void = () => undefined;
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: h => { handler = h as typeof handler; }, call: async (name, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: entries.length, ratings: rated.size, splits: 0 }] };
    if (name === 'api.get') return args.scale === 's' ? { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: entries.map(row => entry(row.subject, row.title)), roles: [] } } : { err: 'not_found' };
    if (name === 'api.cells') return { ok: entries.map(row => ({ subject: row.subject, dimension: 'd', count: rated.has(row.subject) ? 1 : 0, mean: rated.has(row.subject) ? rated.get(row.subject)! / 1000 : null, spread: 0, split: false, divergence: false, ratings: rated.has(row.subject) ? [own(row.subject, rated.get(row.subject)!)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.inspect') return { ok: rated.has(args.subject) ? [own(args.subject, rated.get(args.subject)!)] : [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(row => !rated.has(row.subject)).map((row, index) => ({ subject: row.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1000 - index, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.rate-as') { rated.set(args.subject, args.value.milli); return { ok: 'new' }; }
    if (name === 'api.retract') { rated.delete(args.subject); return { ok: null }; }
    if (name === 'api.attributions' || name === 'api.agent-judges' || name === 'api.scores') return { ok: [] };
    return { err: 'not_found' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => handler({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}
const button = (root: HTMLElement, text: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes(text));

test('regress_S633_number_key_in_inspection_rates_the_inspected_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }, { subject: 'other', title: 'Library' }], new Map([['item', 7000]]));
  await vi.waitFor(() => expect(root.textContent).toContain('Your rating: 7'));
  const seven = root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="7"]')!;
  seven.focus();
  seven.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // F-RAT-1: the key the person presses while changing this cell must not rate another entry.
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('other');
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'item' && call.args.value.milli === 4000)).toBe(true));
});

test('regress_S633_retract_after_worklist_rating_returns_cell_to_worklist_and_progress', async () => {
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }], new Map());
  await vi.waitFor(() => expect(button(root, '1 entry')).toBeDefined());
  button(root, '1 entry')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('.rate-panel button')).find(item => item.textContent === '5')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  await vi.waitFor(() => expect(root.querySelector('.cell button')?.textContent).toContain('1 rating'));
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  await new Promise(resolve => setTimeout(resolve, 100));
  // F-RAT-3, F-RAT-6: the taken-back cell is unrated again, in the count and in the worklist.
  expect(root.textContent).toContain('0 of 1 entry rated');
  expect(Array.from(root.querySelectorAll('.work-panel aside button')).map(item => item.textContent)).toContain('Crossing · Impact');
});

test('regress_S633_change_event_after_failed_link_keeps_the_page_where_it_is', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=missing&dimension=d');
  const { root, emit } = mount([{ subject: 'item', title: 'Crossing' }], new Map());
  await vi.waitFor(() => expect(root.textContent).toContain('That rating link cannot be opened here.'));
  expect(root.textContent).toContain('Your scales');
  emit();
  await new Promise(resolve => setTimeout(resolve, 150));
  // F-API-1: a change event does not open the scale the failed link named.
  expect(root.textContent).toContain('Your scales');
  expect(root.querySelector('.cell button')).toBeNull();
});

test('r1_number_key_on_a_matrix_cell_rates_that_cell', async () => {
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }, { subject: 'other', title: 'Library' }], new Map([['item', 7000]]));
  await vi.waitFor(() => expect(button(root, '2 entries')).toBeDefined());
  button(root, '2 entries')!.click();
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="item"] .cell button')).not.toBeNull());
  const control = root.querySelector<HTMLButtonElement>('tr[data-subject="item"] .cell button')!;
  control.focus(); control.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'item' && call.args.value.milli === 4000)).toBe(true));
  expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'other')).toBe(false);
});

test('r1_number_key_on_a_worklist_control_rates_its_focused_cell', async () => {
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }, { subject: 'other', title: 'Library' }], new Map());
  await vi.waitFor(() => expect(button(root, '2 entries')).toBeDefined());
  button(root, '2 entries')!.click();
  await vi.waitFor(() => expect(root.querySelectorAll('.work-panel button[data-subject]').length).toBe(2));
  const control = root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="other"]')!;
  control.focus(); control.dispatchEvent(new KeyboardEvent('keydown', { key: '6', bubbles: true }));
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'other' && call.args.value.milli === 6000)).toBe(true));
  expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'item')).toBe(false);
});
