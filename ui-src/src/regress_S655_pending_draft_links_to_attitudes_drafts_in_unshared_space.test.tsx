/** S655 r3: a hidden own draft still links its cell to Attitudes drafts (TECHNICAL 5, F-AGT-3). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('regress_S655_pending_draft_links_to_attitudes_drafts_in_unshared_space', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const draft = { id: 'a:1', author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value: 2000, source: 'coding agent', seq: null };
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.own-identity') return { ok: 'local/rating' };
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'home', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Water lawn', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.inspect') return { ok: [draft] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (['api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('Backlog'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Backlog'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  expect(root.querySelector('.inspection .inspect-row')).toBeNull();
  const link = Array.from(root.querySelectorAll<HTMLAnchorElement>('.inspection a')).find(a => a.textContent === 'Confirm drafts on Attitudes');
  expect(link).toBeDefined();
  expect(new URL(link!.href).search).toBe('?space=home');
  expect(new URL(link!.href).hash).toBe('#drafts');
});
