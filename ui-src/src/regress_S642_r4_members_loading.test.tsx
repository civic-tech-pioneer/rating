/** S642 r4: the members panel and the creator's entry form stay while a shared scale loads (TECHNICAL 6; PLAN S642 outcome 3). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
function mount(opts: { cellsGate?: { on: boolean; p: Promise<void> } }) {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'shared:b', creator: 'me', frame, dimensions: [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.members') return { ok: [{ key: 'me', convener: true, 'this-home': true, state: 'missing', seq: null, seen: null, reason: null }] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.cells') { if (opts.cellsGate?.on) await opts.cellsGate.p; return { ok: [] }; }
    if (name === 'api.inspect' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  history.replaceState(null, '', '/?space=shared%3Ab');
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root };
}
test('regress_S642_r4_creator_entry_form_and_members_stay_while_a_shared_scale_loads', async () => {
  let release!: () => void;
  const gate = { on: false, p: new Promise<void>(r => { release = r; }) };
  const { root } = mount({ cellsGate: gate });
  await vi.waitFor(() => expect(root.querySelector('.members-panel')?.textContent).toContain('you'));
  gate.on = true;
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  await new Promise(resolve => setTimeout(resolve, 20));
  const membersDuring = root.querySelector('.members-panel')?.textContent ?? '';
  const onlyCreator = root.textContent?.includes('Only the creator of this scale adds entries.');
  release();
  await vi.waitFor(() => expect(root.textContent).not.toContain('Only the creator of this scale adds entries.'));
  expect(membersDuring).toContain('you');
  expect(onlyCreator).toBe(false);
});
