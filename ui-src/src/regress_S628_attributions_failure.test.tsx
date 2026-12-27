/** S628 user-sim: a failed `attributions` read must not hide counted ratings (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

test('regress_S628_attributions_failure_keeps_cells_and_counted_rating', async () => {
  const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const rated = { id: 'a1', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 6000, source: 'rating page', seq: 1 };
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1, mean: 6, spread: 0, split: false, divergence: false, ratings: [rated], lens: args.lens, 'decided-by': 'people' }] };
    if (name === 'api.scores' || name === 'api.worklist' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.attributions') return { err: 'unavailable' }; // only the decoration read fails
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(root.querySelector('.cell > button')?.textContent).toBe('6.00 · 1 rating');
  expect(root.querySelector('[role="alert"]')).toBeNull();
});

test('regress_S628_large_attribution_request_keeps_view_and_other_labels', async () => {
  const frame = { title: 'Many ratings', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const ratings = Array.from({ length: 1025 }, (_, index) => ({ id: `a:${index + 1}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 6000, source: 'test', seq: index + 1 }));
  let chunks = 0;
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1025, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: 'd', name: 'importance', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Item', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: 'd', count: 1025, mean: 6, spread: 0, split: false, divergence: false, ratings, lens: args.lens, 'decided-by': 'people' }] };
    if (name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    if (name === 'api.attributions') {
      chunks++;
      return { ok: args.ids.includes('a:1025') ? [{ id: 'a:1025', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }] : [] };
    }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.querySelector('.cell > button')?.textContent).toBe('6.00 · 1025 ratings'));
  expect(chunks).toBe(1); // F-API-1: rating batches within C2; the page asks once
  expect(root.querySelector('[role="alert"]')).toBeNull();
  expect(root.querySelector('.dot[title*="local/triage"]')).not.toBeNull();
  expect(root.querySelector('.dot[title*="self · self"]')).not.toBeNull();
});
