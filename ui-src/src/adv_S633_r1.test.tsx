/** Adversary S633: a take-back on rating's page leaves scores shown (design/TECHNICAL.md section 8, F-RAT-3). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('adv_S633_retract_unfinishes_but_scores_stay_shown', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  const dimension = { id: 'd', name: 'Impact', description: '', low: 'lo', high: 'hi', direction: 'value', weight: 1000, dropped: false };
  const entry = { id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' };
  const agent = { id: 'ag', author: 'agent', voice: 'agent:local/rating', basis: 'opinion', state: 'stated', value: 9000, source: 'x', seq: 2 };
  let mine: object | null = { id: 'me', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 3000, source: 'rating page', seq: 1 };
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 2, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: [entry], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: mine ? 2 : 1, mean: mine ? 6 : 9, spread: 3, split: !!mine, divergence: true, ratings: [...(mine ? [mine] : []), agent], lens: args.lens, 'decided-by': 'people' }] };
    if (name === 'api.scores') return { ok: [{ subject: 'item', score: mine ? 6 : 9, 'override-value': null, place: 1, value: 6, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens }] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' && !mine ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null }] : [] };
    if (name === 'api.inspect') return { ok: [...(mine ? [mine] : []), agent] };
    if (name === 'api.retract') { mine = null; return { ok: null }; }
    if (name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  // F-RAT-3: the entry is unrated again and the person never chose Show scores.
  expect(root.querySelector('.hidden-score')).not.toBeNull();
  expect(root.querySelectorAll('.inspect-row').length).toBe(0); // the agent's 9 stays hidden
  expect(root.textContent).toContain('0 of 1 entry rated');
});
