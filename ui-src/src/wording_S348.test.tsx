/** S348-2 (#63): the inspection cites no issue number to a person and keeps its attitudes link (F-PAG-4; design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };

test('ac1_ac2_the_inspection_says_history_is_not_shown_and_links_to_attitudes', async () => {
  window.watane = { on: () => undefined, call: async name => {
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, roles: [],
      dimensions: [{ id: 'd', name: 'urgency', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }],
      entries: [{ id: 'e', subject: 'item', title: 'Alpha', body: '', link: null, origin: 'page' }] } };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.inspect') return { ok: [{ id: 'a:1', author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value: 6000, source: 'rating page', seq: null }] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-row')).not.toBeNull());
  const panel = root.querySelector('.inspect-row')!.closest('section')!;
  expect(panel.textContent).toContain('Superseded and retracted ratings are not shown here yet.'); // F-PAG-4
  expect(panel.textContent).not.toMatch(/#29|issue/i); // #63: no issue number to a person
  const link = Array.from(panel.querySelectorAll<HTMLAnchorElement>('a')).find(a => a.textContent === 'Confirm drafts on Attitudes');
  expect(link).toBeDefined();
  expect(new URL(link!.href).search).toBe('?space=default');
  expect(new URL(link!.href).hash).toBe('#drafts');
});
