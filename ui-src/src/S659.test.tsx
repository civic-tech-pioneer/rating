/** Link-load actions and event ordering, design/TECHNICAL.md section 6 (F-PAG-4, F-PAG-9). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('s659_ac1_first_cell_click_survives_deep_link_load', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    calls.push(name);
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame,
      dimensions: [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Entry', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') { await gate; return { ok: [] }; }
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.inspect' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected call' };
  } } as Window['watane'];
  history.replaceState(null, '', '/?space=default&scale=s');
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="item"] button[data-dimension="d"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="item"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  release();
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-subject="item"]')).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(root.querySelector('.inspection')).not.toBeNull(); // F-PAG-4: the first click remains open after link load
  expect(calls.filter(name => name === 'api.inspect')).toHaveLength(1);
});
