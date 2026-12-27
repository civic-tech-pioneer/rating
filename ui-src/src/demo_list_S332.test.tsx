/** The scale list distinguishes stored demos from equal titled personal scales (design/TECHNICAL.md section 6, Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

test('ac1_ac2_stored_demo_mark_identifies_only_the_demo_row', async () => {
  const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
  window.watane = { on: () => undefined, call: async (name: string, args: any): Promise<any> => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: ['personal', 'demo'].map(id => ({ id, frame, entries: 12, ratings: 0, splits: 0 })) };
    if (name === 'api.run-demo' && args.answers.length === 0) return { ok: { scale: 'demo', done: 0, total: 0 } };
    return { err: 'unexpected_call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await expect.poll(() => root.querySelectorAll('button[data-demo]').length).toBe(1);
  const rows = Array.from(root.querySelectorAll('button')).filter(button => button.textContent?.includes('Rate twelve ideas') && button.textContent?.includes('entries'));
  expect(rows).toHaveLength(2); // F-PAG-1: both scales remain in the list
  expect(rows.find(button => button.textContent?.includes('Demo'))?.getAttribute('data-demo')).toBe('true'); // #53: only the stored demo is marked
  expect(rows.find(button => !button.textContent?.includes('Demo'))?.hasAttribute('data-demo')).toBe(false); // #53: title alone never marks a personal scale
});
