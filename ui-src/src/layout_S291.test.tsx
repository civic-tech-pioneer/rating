/** Round 3 (D3.1-D3.3): the phone's rating panel first, the inside view under its row, compact cards (F-PAG-5, F-PAG-7; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const frame = { title: 'Board', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = [['i', 'importance', 'value'], ['e', 'effort', 'cost']]
  .map(([id, name, direction]) => ({ id, name, description: '', low: 'low', high: 'high', direction, weight: 1000, dropped: false }));
const entries = ['A', 'B'].map(title => ({ id: `e${title}`, subject: title, title, body: '', link: null, origin: 'page' }));
const parts = [{ dimension: 'i', count: 3, mean: 6, spread: 1.2, part: 1.5 }, { dimension: 'e', count: 1, mean: 2, spread: 0, part: 2 }];
const row = (subject: string, place: number) => ({ subject, score: 3 - place, 'override-value': null, place, value: 4, factor: null, cost: 2,
  parts, missing: [], splits: [], divergences: [], quadrant: null });

/** `phone` makes `(max-width: 640px)` match; `rated` empties the own worklist so scores show. */
function mount(phone: boolean, rated: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: phone && query.includes('max-width'), media: query, addEventListener() {}, removeEventListener() {} }));
  window.watane = { on: () => undefined, call: async (name, args: any): Promise<any> => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'sc', frame, entries: 2, ratings: 4, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'default', creator: 'page', frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.scores') return { ok: [row('A', 1), row('B', 2)] };
    if (name === 'api.worklist') return { ok: rated && args.taker === 'self' ? [] : [{ subject: 'B', dimension: 'i', need: 'rate', reason: '' }] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('2 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('2 entries'))?.click();
  await vi.waitFor(() => expect(root.querySelector('tbody tr')?.textContent).toContain('A'));
};
const rowOf = (root: HTMLElement, subject: string) => root.querySelector(`tr[data-subject="${subject}"]`) as HTMLElement;

test('r3_D3_1_on_a_phone_the_rating_panel_is_the_first_thing_under_the_header', async () => {
  const root = mount(true, false); await open(root);
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  expect(root.querySelector('header')?.nextElementSibling?.classList.contains('rate-panel')).toBe(true);
  expect(root.querySelectorAll('.rate-panel').length).toBe(1);
});

test('r3_D3_1_on_a_wide_screen_the_rating_panel_stays_beside_the_worklist', async () => {
  const root = mount(false, false); await open(root);
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  expect(root.querySelector('.rate-panel')?.closest('.work-panel')).not.toBeNull();
  expect(root.querySelectorAll('.rate-panel').length).toBe(1);
});

test('r3_D3_2_the_inside_view_opens_under_its_row_and_takes_focus', async () => {
  const root = mount(false, true); await open(root);
  await vi.waitFor(() => expect(rowOf(root, 'A').querySelector('.parts button')).not.toBeNull());
  (rowOf(root, 'A').querySelector('.parts button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('[aria-label="Inside view of A"]')).not.toBeNull());
  const view = root.querySelector('[aria-label="Inside view of A"]') as HTMLElement;
  expect(view.closest('tr')).toBe(rowOf(root, 'A').nextElementSibling);
  await vi.waitFor(() => expect(document.activeElement).toBe(view));
  (view.querySelector('button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('[aria-label="Inside view of A"]')).toBeNull());
  expect(document.activeElement).toBe(rowOf(root, 'A').querySelector('.parts button'));
});

test('r3_D3_3_on_a_phone_a_card_keeps_parts_and_override_closed_until_opened', async () => {
  const root = mount(true, true); await open(root);
  await vi.waitFor(() => expect(rowOf(root, 'A').querySelector('.share-bar')).not.toBeNull());
  const a = rowOf(root, 'A');
  const closed = Array.from(a.querySelectorAll('details')).filter(details => !details.open);
  expect(closed.some(details => details.querySelector('.part-list'))).toBe(true);
  expect(closed.some(details => details.querySelector('input[type=number]'))).toBe(true);
  // At a glance: rank and score, and the value shares.
  expect(a.querySelector('.score')?.closest('details')).toBeNull();
  expect(a.querySelector('.score')?.textContent).toContain('#1');
  expect(a.querySelector('.share-bar')?.closest('details')).toBeNull();
});

test('r3_D3_3_on_a_wide_screen_parts_and_override_stay_open', async () => {
  const root = mount(false, true); await open(root);
  await vi.waitFor(() => expect(rowOf(root, 'A').querySelector('.share-bar')).not.toBeNull());
  expect(Array.from(rowOf(root, 'A').querySelectorAll('details')).every(details => details.open)).toBe(true);
});

test('r4_F3_1_on_a_phone_each_value_share_stays_visible_as_text', async () => {
  const root = mount(true, true); await open(root);
  await vi.waitFor(() => expect(rowOf(root, 'A').querySelector('.share-bar')).not.toBeNull());
  const shown = Array.from(rowOf(root, 'A').querySelectorAll('.part-list li')).filter(li => !li.closest('details'));
  expect(shown.map(li => li.textContent)).toEqual(['importance 75% of score']);
});
