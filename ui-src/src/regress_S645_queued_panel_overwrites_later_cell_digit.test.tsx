/** S645 review: a later digit on the same cell must win over a queued panel digit, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('regress_S645_queued_panel_overwrites_later_cell_digit', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map<string, number>();
  let releaseFirst!: () => void;
  const firstReply = new Promise<void>(resolve => { releaseFirst = resolve; });
  let writes = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 8, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.inspect') {
      const value = saved.get(args.subject);
      return { ok: value === undefined ? [] : [{ id: `a:${args.subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 }] };
    }
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    if (name === 'api.rate-as') {
      // The host stores in the order the page sends; only the first reply is slow (a slow C1).
      saved.set(args.subject, args.value.milli);
      if (++writes === 1) await firstReply;
      return { ok: args.subject };
    }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  for (const digit of [1, 2, 3]) {  // Entry 0, 1 and 2 from the rate panel; 2 and 3 wait in the queue.
    const panel = root.querySelector('.rate-panel') as HTMLElement;
    panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
  }
  // The person goes back to Entry 2 in the matrix and types 9 there: the later rating of that cell.
  const cell = root.querySelector('tr[data-subject="item2"] button[data-dimension="d"]') as HTMLButtonElement;
  cell.focus();
  cell.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
  expect(saved.get('item2')).toBeUndefined(); // The one ordered queue holds 9 behind the first reply.
  expect(root.querySelector('.inspection')).toBeNull(); // Its inspection waits for that cell's save and read.
  releaseFirst();
  await vi.waitFor(() => expect(saved.get('item2')).toBe(9000));
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate .chosen-rating')?.textContent).toBe('9'));
  expect(root.querySelector('.inspect-rate')?.textContent).toContain('Counts now.');
  expect(saved.size).toBe(3);
  expect(saved.get('item2')).toBe(9000); // The later 9 is stored after the queued panel 3.
});
