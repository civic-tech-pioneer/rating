/** S645 r2: a late inspect read never shows an older digit, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('s645_r2_late_inspect_read_does_not_show_an_older_digit', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map<string, number>();
  let releaseOld!: () => void;
  const oldGate = new Promise<void>(resolve => { releaseOld = resolve; });
  let inspects = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 8, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.inspect') {
      const value = saved.get(args.subject);
      const records = value === undefined ? [] : [{ id: `a:${args.subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 }];
      if (inspects++ === 0) await oldGate;
      return { ok: records };
    }
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.rate-as') { saved.set(args.subject, args.value.milli); return { ok: args.subject }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const target = root.querySelector<HTMLButtonElement>('tr[data-subject="item3"] button[data-dimension="d"]')!;
  target.focus();
  target.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
  target.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await vi.waitFor(() => expect(saved.get('item3')).toBe(7000));
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate .chosen-rating')?.textContent).toBe('7'));
  releaseOld();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(root.querySelector('.inspect-rate .chosen-rating')?.textContent).toBe('7'); // fails: the older read shows 3
});
