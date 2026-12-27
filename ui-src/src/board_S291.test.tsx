/** The score board once scores show: parts and shares, moves, change marks, inside view (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const frame = { title: 'Board', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = [['i', 'importance', 'value'], ['u', 'urgency', 'value'], ['e', 'effort', 'cost']]
  .map(([id, name, direction]) => ({ id, name, description: '', low: 'low', high: 'high', direction, weight: 1000, dropped: false }));
const entries = ['A', 'B', 'C'].map(title => ({ id: `e${title}`, subject: title, title, body: '', link: null, origin: 'page' }));
const parts = [{ dimension: 'i', count: 3, mean: 6, spread: 1.2, part: 1.5 }, { dimension: 'u', count: 2, mean: 2, spread: 0.5, part: 0.5 }, { dimension: 'e', count: 1, mean: 2, spread: 0, part: 2 }];
const row = (subject: string, place: number | null, score: number | null) => ({ subject, score, 'override-value': null, place, value: 4, factor: null, cost: 2,
  parts, missing: score === null ? ['cost'] : [], splits: [], divergences: [], quadrant: null });

function mount(reduced = false) {
  let emit: (event: { type: string; function?: string; args?: { scale?: string } }) => void = () => undefined;
  let round = 0;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }));
  window.watane = { on: handler => { emit = handler; }, call: async (name, args: any): Promise<any> => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'sc', frame, entries: 3, ratings: 9, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'default', creator: 'page', frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'A', dimension: 'i', count: 3, mean: round ? 7 : 6, spread: 1, split: false, divergence: false, ratings: [] }] };
    // Round 1 swaps A and C; round 2 changes C's score and moves no row.
    if (name === 'api.scores') return { ok: round > 1 ? [row('C', 1, 4), row('A', 2, 2), row('B', null, null)]
      : round ? [row('C', 1, 3), row('A', 2, 2), row('B', null, null)] : [row('A', 1, 2), row('C', 2, 1), row('B', null, null)] };
    if (name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, next: () => { round += 1; emit({ type: 'event', function: 'scores-changed', args: { scale: 'sc' } }); } };
}
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('3 entries'))?.click();
  await vi.waitFor(() => expect(root.querySelector('tbody tr')?.textContent).toContain('A'));
};
const rowOf = (root: HTMLElement, subject: string) => root.querySelector(`tr[data-subject="${subject}"]`) as HTMLElement;

test('ac1_each_row_lists_count_mean_spread_and_the_value_share', async () => {
  const { root } = mount(); await open(root);
  const a = rowOf(root, 'A');
  const lines = Array.from(a.querySelectorAll('.part-list li')).map(li => li.textContent);
  expect(lines).toEqual([
    'importance value · 3 ratings · mean 6.00 · spread 1.20 · 75% of score',
    'urgency value · 2 ratings · mean 2.00 · spread 0.50 · 25% of score',
    'effort cost · 1 rating · mean 2.00 · spread 0.00']);
  expect(a.querySelector('.share-bar')?.getAttribute('aria-label')).toBe('Share of the score: importance 75%, urgency 25%');
  expect(Array.from(a.querySelectorAll('.share')).map(s => (s as HTMLElement).style.width)).toEqual(['75%', '25%']);
  // A null score shows no share.
  const b = rowOf(root, 'B');
  expect(b.querySelector('.share-bar')).toBeNull();
  expect(b.textContent).not.toContain('of score');
});

test('ac2_ac3_a_move_says_from_where_and_changes_are_marked_once_shown', async () => {
  const { root, next } = mount(); await open(root);
  expect(root.querySelectorAll('.moved, .changed').length).toBe(0); // nothing on first render
  next();
  await vi.waitFor(() => expect(rowOf(root, 'C').querySelector('.moved')?.textContent).toBe(' ↑ from #2'));
  expect(rowOf(root, 'A').querySelector('.moved')?.textContent).toBe(' ↓ from #1');
  expect(Array.from(root.querySelectorAll('tbody tr')).map(tr => tr.getAttribute('data-subject'))).toEqual(['C', 'A', 'B']); // F-PAG-7: the score column reorders rows after a change
  expect(rowOf(root, 'C').querySelector('.score')?.classList.contains('changed')).toBe(true);
  expect(rowOf(root, 'A').querySelector('.cell button')?.classList.contains('changed')).toBe(true);
  expect(rowOf(root, 'B').querySelector('.score')?.classList.contains('changed')).toBe(false);
});

test('ac3_reduced_motion_marks_moves_in_text_but_animates_nothing', async () => {
  const { root, next } = mount(true); await open(root);
  next();
  await vi.waitFor(() => expect(rowOf(root, 'C').querySelector('.moved')?.textContent).toBe(' ↑ from #2'));
  expect(root.querySelectorAll('.changed').length).toBe(0);
});

test('ac4_the_inside_view_opens_from_the_row_with_live_numbers', async () => {
  const { root, next } = mount(); await open(root);
  (rowOf(root, 'A').querySelector('.parts button') as HTMLButtonElement).click();
  const view = () => root.querySelector('.kit-inside')?.textContent ?? '';
  await vi.waitFor(() => expect(view()).toContain('rating.cells@1 · importance: 3 ratings, mean 6.00, spread 1.20'));
  expect(root.querySelector('.kit-node[data-node="value"] .kit-node-reads')?.textContent).toBe('reads importance, urgency');
  expect(root.querySelector('.kit-node[data-node="cost"] .kit-node-reads')?.textContent).toBe('reads effort');
  expect(root.querySelector('.kit-node[data-node="score"] .kit-node-reads')?.textContent).toBe('reads value 4.00, cost 2.00');
  expect(view()).toContain('value 4.00');
  expect(view()).toContain('cost 2.00');
  expect(view()).toContain('rating.scores@1 · score 2.00 · #1');
  next();
  await vi.waitFor(() => expect(view()).toContain('score 2.00 · #2'));
});

test('r1_F1_2_a_change_without_moves_clears_the_old_marker', async () => {
  const { root, next } = mount(); await open(root);
  next();
  await vi.waitFor(() => expect(rowOf(root, 'C').querySelector('.moved')?.textContent).toBe(' ↑ from #2'));
  next();
  await vi.waitFor(() => expect(rowOf(root, 'C').querySelector('.score')?.textContent).toContain('4.00'));
  expect(root.querySelectorAll('.moved').length).toBe(0);
});

/** Rows stand where their index puts them; `animate` records which rows glide. */
function stubLayout() {
  const animate = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const index = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0;
    return { top: index * 100, bottom: index * 100 + 100, left: 0, right: 0, width: 0, height: 100, x: 0, y: index * 100, toJSON: () => ({}) } as DOMRect;
  });
  Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true, writable: true });
  return animate;
}
afterEach(() => { vi.restoreAllMocks(); delete (HTMLElement.prototype as { animate?: unknown }).animate; });

test('p1_1_moved_rows_glide_from_their_old_place', async () => {
  const animate = stubLayout();
  const { root, next } = mount(); await open(root);
  // S297 (#45): opening a fully rated scale shows scores, and the three rows reveal first.
  await vi.waitFor(() => expect(animate).toHaveBeenCalledTimes(3)); animate.mockClear();
  next();
  await vi.waitFor(() => expect(animate).toHaveBeenCalledTimes(2));
  const glides = new Map(animate.mock.contexts.map((el, i) => [(el as HTMLElement).dataset.subject, animate.mock.calls[i][0][0].transform]));
  expect(glides).toEqual(new Map([['A', 'translateY(-100px)'], ['C', 'translateY(100px)']])); // F-PAG-7: moved rows glide to their changed places
});

test('p1_1_reduced_motion_glides_nothing', async () => {
  const animate = stubLayout();
  const { root, next } = mount(true); await open(root);
  next();
  await vi.waitFor(() => expect(rowOf(root, 'C').querySelector('.moved')?.textContent).toBe(' ↑ from #2'));
  expect(animate).not.toHaveBeenCalled();
});
