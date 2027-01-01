/** S655 r3: a draft waiting in a space that is not shared keeps its link to confirm it on Attitudes (TECHNICAL 5, F-AGT-3). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };

test.each([
  ['a 0.3.0 page draft', [{ id: 'a:1', author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value: 6000, source: 'rating page', seq: null }], true],
  ['no draft', [{ id: 'a:2', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 6000, source: 'rating page', seq: 1 }], false],
])('regress_S655_local_draft_confirm_link (%s)', async (_, records, linked) => {
  window.watane = { on: () => undefined, call: async (name: string) => {
    if (name === 'api.own-identity') return { ok: 'local/rating' };
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 1, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'team', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.inspect') return { ok: records };
    if (['api.cells', 'api.scores', 'api.worklist', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('button')).some(b => b.textContent?.includes('Backlog'))).toBe(true));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Backlog'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-row')).not.toBeNull());
  const link = Array.from(root.querySelectorAll<HTMLAnchorElement>('.inspection a')).find(a => a.textContent === 'Confirm drafts on Attitudes');
  if (!linked) { expect(link).toBeUndefined(); return; }
  expect(root.querySelector('.inspection')?.textContent).toContain('Your draft, pending confirmation');
  expect(link).toBeDefined(); // fails at ffd122c: the link shows only in shared spaces
  expect(new URL(link!.href).searchParams.get('space')).toBe('team');
  expect(new URL(link!.href).hash).toBe('#drafts');
});
