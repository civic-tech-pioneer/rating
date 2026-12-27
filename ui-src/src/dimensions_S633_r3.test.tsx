/** S633 r3/r4: added or restored dimensions hide scores until the read lands. */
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
  let onEvent: (event: unknown) => void = () => undefined;
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (failOnce.delete(name)) return { err: 'state_unavailable' };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: rated.size, splits: 0 }] };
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
    if (name === 'api.inspect') return { ok: rated.has(args.dimension) ? [own(args.dimension)] : [] };
    if (name === 'api.retract') { rated.delete(args.dimension); return { ok: null }; }
    if (name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, failOnce, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}
const button = (root: HTMLElement, name: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent === name);
const costButton = (root: HTMLElement, name: string) => Array.from(root.querySelectorAll<HTMLDivElement>('.form-row'))
  .filter(row => row.querySelector<HTMLInputElement>('input')?.value === 'Cost')
  .flatMap(row => Array.from(row.querySelectorAll<HTMLButtonElement>('button'))).find(item => item.textContent === name);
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
  costButton(root, 'Restore')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.hidden-score')).not.toBeNull();
});

test('r4_restoring_an_already_rated_dimension_hides_scores_until_the_read', async () => {
  const { root, calls } = mount({ extra: 'rated' });
  await openFinished(root);
  costButton(root, 'Drop')!.click();
  await vi.waitFor(() => expect(costButton(root, 'Restore')).toBeDefined());
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  let hidden = 0;
  const observer = new MutationObserver(records => { for (const record of records) for (const node of Array.from(record.addedNodes))
    if (node instanceof Element && (node.matches('.hidden-score') || node.querySelector('.hidden-score'))) hidden++; });
  observer.observe(root, { subtree: true, childList: true });
  const before = calls.filter(call => call.name === 'api.cells').length;
  costButton(root, 'Restore')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(before));
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  observer.disconnect();
  expect(hidden).toBeGreaterThan(0);
});

test('adv_S633_restore_after_takeback_while_dropped_keeps_scores_hidden_on_refusal', async () => {
  const { root, failOnce, emit } = mount({ extra: 'rated' });
  await openFinished(root);
  root.querySelector<HTMLButtonElement>('td[data-label="Cost"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  costButton(root, 'Drop')!.click();
  await vi.waitFor(() => expect(costButton(root, 'Restore')).toBeDefined());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  emit();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 100));
  failOnce.add('api.cells');
  costButton(root, 'Restore')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.score')).toBeNull();
  expect(root.querySelector('.hidden-score')).not.toBeNull();
});
