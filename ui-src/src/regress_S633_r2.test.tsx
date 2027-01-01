/** S633 r2 user-sim red: a digit pressed in an open inspection off its control rates another cell (design/TECHNICAL.md section 6). */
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

function mount(entries: { subject: string; title: string }[], rated: Map<string, number>, linkDraft = false) {
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: entries.length, ratings: rated.size, splits: 0 }] };
    if (name === 'api.get') return args.scale === 's' ? { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: entries.map(row => entry(row.subject, row.title)), roles: [] } } : { err: 'not_found' };
    if (name === 'api.cells') return { ok: entries.map(row => ({ subject: row.subject, dimension: 'd', count: rated.has(row.subject) ? 1 : 0, mean: rated.has(row.subject) ? rated.get(row.subject)! / 1000 : null, spread: 0, split: false, divergence: false, ratings: rated.has(row.subject) ? [own(row.subject, rated.get(row.subject)!)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.inspect') return { ok: rated.has(args.subject) ? [own(args.subject, rated.get(args.subject)!), ...(linkDraft ? [{ ...own(args.subject, 2000), id: 'old-draft', state: 'draft', source: 'rating page', seq: null }] : [])] : [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(row => !rated.has(row.subject)).map((row, index) => ({ subject: row.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1000 - index, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.rate-as') { rated.set(args.subject, args.value.milli); return { ok: 'new' }; }
    if (name === 'api.retract') { rated.delete(args.subject); return { ok: null }; }
    if (name === 'api.attributions' || name === 'api.agent-judges' || name === 'api.scores') return { ok: [] };
    return { err: 'not_found' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls };
}
const button = (root: HTMLElement, text: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes(text));

test.each(['close', 'link', 'body'])('regress_S633_digit_in_inspection_off_control_rates_no_other_cell (%s)', async where => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }, { subject: 'other', title: 'Library' }], new Map([['item', 7000]]), where === 'link');
  await vi.waitFor(() => expect(root.textContent).toContain('Your rating: 7'));
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Library'));
  const section = root.querySelector('.inspect-rate')!.closest('section')!;
  const target: HTMLElement = where === 'close' ? button(section, 'Close')!
    : where === 'link' ? Array.from(section.querySelectorAll<HTMLAnchorElement>('a')).find(a => a.textContent?.includes('Attitudes'))!
    : document.body;
  if (where === 'body') (document.activeElement as HTMLElement | null)?.blur(); else target.focus();
  target.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // F-RAT-1: with the inspection of Crossing open, a digit must not store a rating on Library, a cell out of view.
  const rated = calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject);
  expect(rated).not.toContain('other');
  if (where === 'body') expect(rated).toHaveLength(0);
  else expect(rated).toContain('item');
});

test('r2_rate_panel_moves_on_after_a_cell_is_rated_from_inspection', async () => {
  const { root, calls } = mount([{ subject: 'item', title: 'Crossing' }, { subject: 'other', title: 'Library' }], new Map([['item', 7000]]));
  await vi.waitFor(() => expect(root.textContent).toContain('2 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('2 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Library'));
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'other')).toBe(true));
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).toBeNull());
});
