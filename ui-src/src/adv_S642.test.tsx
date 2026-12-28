/** Adversary: hidden members panel must not change when another member rates (F-RAT-3, F-SHA-5; TECHNICAL 8). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
const ME = 'aaaaaaaa11112222';
const BOB = 'bbbbbbbb33334444';
const frame = { title: 'Shared', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dims = [{ id: 'd1', name: 'd1', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
const entries = [{ id: 'e0', subject: 's0', title: 'Idea 0', body: '', link: null, origin: 'page' }, { id: 'e1', subject: 's1', title: 'Idea 1', body: '', link: null, origin: 'page' }];
function mount() {
  let bobRated = false;
  let listener: ((event: any) => void) | undefined;
  const memberRows = () => [
    { key: ME, convener: false, 'this-home': true, state: 'missing', seq: null, seen: null, reason: null },
    bobRated
      ? { key: BOB, convener: true, 'this-home': false, state: 'shared', seq: 1, seen: Date.UTC(2026, 0, 1, 12), reason: null }
      : { key: BOB, convener: true, 'this-home': false, state: 'missing', seq: null, seen: null, reason: null },
  ];
  const ratings = () => bobRated ? [{ id: 'b', author: BOB, voice: 'self', basis: 'opinion', state: 'stated', value: 9000, source: 'rating page', seq: 1 }] : [];
  window.watane = { on: ((fn: any) => { listener = fn; }) as any, call: (async (name: string, args: any) => {
    if (name === 'api.attributions') return { ok: [] };
    if (name === 'api.page-scales') return { ok: [{ id: 'sc', frame, entries: 2, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { ok: { scale: 'sc', done: 0, total: 0 } };
    if (name === 'api.members') return { ok: memberRows() };
    if (name === 'api.get') return { ok: { id: 'sc', space: 'shared:team', creator: BOB, frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.cells') return { ok: bobRated ? [{ subject: 's0', dimension: 'd1', count: 1, mean: 9, spread: 0, split: false, divergence: false, ratings: ratings() }] : [] };
    if (name === 'api.inspect') return { ok: ratings() };
    if (name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 's0', dimension: 'd1', need: 'rate', reason: '', priority: 1 }, { subject: 's1', dimension: 'd1', need: 'rate', reason: '', priority: 1 }] : [] };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const input = root.querySelector('.controls input') as HTMLInputElement;
  input.value = 'shared:team'; input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Show scales')?.click();
  return { root, bobRates: () => { bobRated = true; listener?.({ type: 'event', function: 'scores-changed', args: { scale: 'sc' } }); } };
}
const panel = (root: HTMLElement) => root.querySelector('.members-panel')!;

test('adv_S642_hidden_members_panel_reveals_another_member_rated', async () => {
  const { root, bobRates } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('2 entries'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('2 entries'))!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  expect(root.textContent).toContain('Show scores');
  const before = panel(root).innerHTML;
  expect(before).toContain('What members shared shows inside a scale once its scores show.');
  expect(before).not.toContain('missing');
  bobRates();
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(root.textContent).toContain('Show scores');
  expect(panel(root).innerHTML).toBe(before); // F-SHA-5 / F-RAT-3
});

test('adv_S642_hidden_list_members_panel_reveals_another_member_rated', async () => {
  const { root, bobRates } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('2 entries'));
  await vi.waitFor(() => expect(panel(root)?.textContent).toContain('What members shared shows inside a scale once its scores show.'));
  expect(panel(root).textContent).not.toContain('missing');
  const before = panel(root).innerHTML;
  bobRates();
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(panel(root).innerHTML).toBe(before); // the list never showed scores
});
