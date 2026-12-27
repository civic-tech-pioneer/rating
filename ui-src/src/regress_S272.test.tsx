/** Review regressions for the rating page, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });
const frame = { title: 'What next', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
async function openScale(root: HTMLElement, label: string) {
  await vi.waitFor(() => expect(root.textContent).toContain(label));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes(label))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
}

test('regress_S272_quadrant_point_lands_under_its_label', async () => {
  const entries = [{ id: 'e', subject: 'S', title: 'Schedule me', body: '', link: null, origin: 'page' }];
  window.watane = { on: () => undefined, call: async name => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 2, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, entries, dimensions: dims, roles: [] } };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.scores') return { ok: [{ subject: 'S', score: 1, 'override-value': null, place: 1, value: 5, factor: null, cost: null,
      parts: [{ dimension: 'importance', mean: 8, part: 8, count: 1, spread: 0 }, { dimension: 'urgency', mean: 2, part: 2, count: 1, spread: 0 }],
      missing: [], splits: [], divergences: [], quadrant: 'schedule' }] };
    if (name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await openScale(root, '1 entry · 2 ratings');
  await vi.waitFor(() => expect(root.querySelector('g.quadrant-point')).not.toBeNull());
  const label = Array.from(root.querySelectorAll('svg text')).find(text => text.textContent === 'schedule')!;
  const [x, y] = root.querySelector('g.quadrant-point')!.getAttribute('transform')!.match(/[\d.]+/g)!.map(Number);
  expect(x < 200).toBe(Number(label.getAttribute('x')) < 200);
  expect(y < 120).toBe(Number(label.getAttribute('y')) < 120);
});

test('regress_S272_slider_resets_and_commits_only_chosen_values', async () => {
  const rates: number[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: dims,
      entries: [{ id: 'e', subject: 'item', title: 'Idea', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.cells' || name === 'api.scores') return { ok: [] };
    if (name === 'api.worklist') return { ok: dims.map(dim => ({ subject: 'item', dimension: dim.id, need: 'rate', reason: '', priority: 1000 })) };
    if (name === 'api.rate-as') { rates.push(args.value.milli); return { ok: 'draft' }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await openScale(root, '1 entry · 0 ratings');
  const slider = () => root.querySelector('input[type="range"]') as HTMLInputElement;
  await vi.waitFor(() => expect(slider()).not.toBeNull());
  const first = slider();
  first.value = '7';
  first.dispatchEvent(new Event('input', { bubbles: true }));
  first.dispatchEvent(new Event('change', { bubbles: true }));
  expect(rates).toEqual([]);
  first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.waitFor(() => expect(rates).toEqual([7000]));
  await vi.waitFor(() => expect(root.textContent).toContain('urgency · Select this panel to press 1–9'));
  expect(slider()).not.toBe(first);
  expect(slider().value).toBe('5');
  slider().dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  await vi.waitFor(() => expect(rates).toEqual([7000, 5000]));
});
