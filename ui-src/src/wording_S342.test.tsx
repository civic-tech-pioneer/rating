/** S342-2 (#7 P2.10 leftovers): the open inspection and the scale list follow changes; a busy host reads as a sentence (F-PAG-1, F-PAG-4; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { readable } from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const record = (state: string, source: string) => ({ id: 'a:1', author: 'self', voice: state === 'draft' ? 'agent:local/rating' : 'self', basis: 'opinion', state, value: 6000, source, seq: 1 });
type Handler = (event: { type: string; function?: string; args?: { scale?: string } }) => void;

function mount(state: { ratings: number; confirmed: boolean }) {
  let handler: Handler = () => undefined;
  window.watane = { on: next => { handler = next; }, call: async name => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: state.ratings, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.inspect') return { ok: [state.confirmed ? record('stated', 'attitudes page') : record('draft', 'rating page')] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, emit: (scale: string) => handler({ type: 'event', function: 'scores-changed', args: { scale } }) };
}

test('ac1_an_open_inspection_follows_a_confirm', async () => {
  const state = { ratings: 1, confirmed: false };
  const { root, emit } = mount(state);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-facts')?.textContent).toBe('opinion · draft · 6'));
  state.confirmed = true; emit('s');
  await vi.waitFor(() => expect(root.querySelector('.inspect-facts')?.textContent).toBe('opinion · stated · 6')); // F-PAG-4: the panel shows current C1 records
  expect(root.querySelector('.inspect-source')?.textContent).toBe('attitudes page');
});

test('ac2_with_no_scale_open_the_list_counts_follow_changes', async () => {
  const state = { ratings: 1, confirmed: false };
  const { root, emit } = mount(state);
  await vi.waitFor(() => expect(root.textContent).toContain('1 rating'));
  state.ratings = 4; emit('s');
  await vi.waitFor(() => expect(root.textContent).toContain('4 ratings')); // F-PAG-1: the list's rating count is live
});

test('ac3_a_busy_host_reads_as_a_sentence_without_approval_advice', () => {
  const text = readable('too many page calls');
  expect(text).toMatch(/at once/);
  expect(text).toMatch(/try again/i);
  expect(text).not.toMatch(/approv|attitudes page/i);
});
