/** Review S659 r1 link-choice races, design/TECHNICAL.md section 6 (F-PAG-4, F-PAG-9). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

type Call = { name: string; args: any };
function page(options: { gateLinkedInspect?: boolean } = {}) {
  let releaseInspect!: () => void;
  const inspectGate = new Promise<void>(resolve => { releaseInspect = resolve; });
  const calls: Call[] = [];
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = [{ id: 'e0', subject: 'item', title: 'Linked', body: '', link: null, origin: 'page' },
    { id: 'e1', subject: 'other', title: 'Chosen', body: '', link: null, origin: 'page' }];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 2, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'other', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.inspect') { if (options.gateLinkedInspect && args.subject === 'item') await inspectGate; return { ok: [] }; }
    if (name === 'api.rate-as') return { ok: 'r' };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected call' };
  } } as Window['watane'];
  return { calls, releaseInspect };
}
function mount(address: string) {
  history.replaceState(null, '', address);
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}

test('s659_ac2_worklist_pick_during_linked_inspect_keeps_its_digit', async () => {
  const p = page({ gateLinkedInspect: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-subject="other"]')).not.toBeNull());
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="other"]')!.click();
  await new Promise(r => setTimeout(r, 0));
  expect(document.activeElement?.closest('.rate-panel')).not.toBeNull();
  p.releaseInspect();
  await new Promise(r => setTimeout(r, 20));
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => c.args.subject)).toEqual(['other']); // branch: ['item']
});
