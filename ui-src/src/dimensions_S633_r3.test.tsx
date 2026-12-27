/** S633 r3: added or restored dimensions hide unfinished scores, without a flash for an already rated restore. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dim = (id: string, dropped = false) => ({ id, name: id === 'd' ? 'Impact' : 'Cost', description: '', low: 'lo', high: 'hi', direction: 'value', weight: 1000, dropped });
const entry = { id: 'e', subject: 'first', title: 'First', body: '', link: null, origin: 'page' };
const own = (dimension: string) => ({ id: `own-${dimension}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 3000, source: 'rating page', seq: 1 });

function mount(options: { extra?: 'rated' | 'unrated-dropped' } = {}) {
  const dimensions = [dim('d'), ...(options.extra ? [dim('x', options.extra === 'unrated-dropped')] : [])];
  const rated = new Set(['d', ...(options.extra === 'rated' ? ['x'] : [])]);
  const failOnce = new Set<string>();
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (failOnce.delete(name)) return { err: 'state_unavailable' };
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: rated.size, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: dimensions.map(item => ({ ...item })), entries: [entry], roles: [] } };
    if (name === 'api.cells') return { ok: dimensions.filter(item => !item.dropped).map(item => ({ subject: 'first', dimension: item.id, count: rated.has(item.id) ? 1 : 0, mean: rated.has(item.id) ? 3 : null, spread: 0, split: false, divergence: false, ratings: rated.has(item.id) ? [own(item.id)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? dimensions.filter(item => !item.dropped && !rated.has(item.id)).map(item => ({ subject: 'first', dimension: item.id, need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.scores') return { ok: [{ subject: 'first', score: 3, 'override-value': null, place: 1, value: 3, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens }] };
    if (name === 'api.set-dim') {
      const next = args.dimension.id ? { ...args.dimension } : { ...args.dimension, id: 'x' };
      const index = dimensions.findIndex(item => item.id === next.id);
      if (index < 0) dimensions.push(next); else dimensions[index] = next;
      return { ok: null };
    }
    if (name === 'api.attributions' || name === 'api.agent-judges' || name === 'api.inspect') return { ok: [] };
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, failOnce };
}
const button = (root: HTMLElement, name: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent === name);
async function openFinished(root: HTMLElement) {
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
}

test('r3_added_dimension_hides_scores_before_a_refused_read', async () => {
  const { root, failOnce } = mount();
  await openFinished(root);
  failOnce.add('api.cells');
  button(root, 'Add dimension')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.hidden-score')).not.toBeNull();
});

test('r3_unrated_restored_dimension_hides_scores_before_a_refused_read', async () => {
  const { root, failOnce } = mount({ extra: 'unrated-dropped' });
  await openFinished(root);
  failOnce.add('api.cells');
  button(root, 'Restore')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.hidden-score')).not.toBeNull();
});

test('r3_restoring_an_already_rated_dimension_does_not_hide_scores', async () => {
  const { root, calls } = mount({ extra: 'rated' });
  await openFinished(root);
  button(root, 'Drop')!.click();
  await vi.waitFor(() => expect(button(root, 'Restore')).toBeDefined());
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  let hidden = 0;
  const observer = new MutationObserver(records => { for (const record of records) for (const node of Array.from(record.addedNodes))
    if (node instanceof Element && (node.matches('.hidden-score') || node.querySelector('.hidden-score'))) hidden++; });
  observer.observe(root, { subtree: true, childList: true });
  const before = calls.filter(call => call.name === 'api.cells').length;
  button(root, 'Restore')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(before));
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  observer.disconnect();
  expect(hidden).toBe(0);
});
