/** S642 user-sim r2: a field the person moved into while the demo loaded is removed by the scale view; digits typed next must not rate, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const DIM = 'local/rating#rating.dimension:3';

test('regress_S642_demo_list_field_gone_then_digit_rates', async () => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  let gated = false;
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    calls.push(name);
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.scales') return { ok: [] }; // the demo space holds no scale yet
    if (name === 'api.run-demo') { if (args.answers.length) { gated = true; await gate; } return args.answers.length ? { ok: { scale: 's', done: 36, total: 36 } } : { err: 'not_demo' }; }
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: DIM, name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: DIM, need: 'rate', reason: '', priority: 1 }] : [] };
    if (['api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    if (name === 'api.rate-as' || name === 'api.rate') return { ok: 'mine' };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  globalThis.fetch = (async () => ({ ok: true, json: async () => ({ role: 'demo-rater-one', answer: 5000 }) })) as unknown as typeof fetch;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rate twelve ideas'))!.click();
  await vi.waitFor(() => expect(gated).toBe(true));
  // While the demo runs, the person moves into "New scale title" and starts typing a title.
  const title = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('New scale title'))!.querySelector('input') as HTMLInputElement;
  title.focus();
  release();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 50));
  // The person keeps typing "2027"; none of it is a rating they meant.
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(calls.filter(name => name === 'api.rate-as' || name === 'api.rate')).toHaveLength(0);
});
