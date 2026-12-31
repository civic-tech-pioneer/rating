/** A panel rating refused for a pre-update approval keeps its number on its own cell (TECHNICAL 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('refused worklist pick keeps the chosen number on the picked cell, and a second press rates that cell', async () => {
  const frame = { title: 'Lunch', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = ['urgency', 'price'].map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  const entries = [{ id: 'e0', subject: 'item0', title: 'Salad place', body: '', link: null, origin: 'page' }];
  const saved = new Map<string, number>();
  let allowed = false;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'team', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? dimensions.filter(dim => !saved.has(dim.id)).map(dim => ({ subject: 'item0', dimension: dim.id, need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.rate-as') {
      if (!allowed) return { err: 'self_state_not_granted' }; // approval from before the update
      saved.set(args.dimension, args.value.milli); return { ok: 'a:1' };
    }
    if (['api.inspect', 'api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Lunch'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-dimension="price"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.work-panel button[data-dimension="price"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('price'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('.rate-panel .actions button')).find(button => button.textContent === '4')!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel .chosen-rating')?.textContent).toContain('4'));
  expect(root.querySelector('.rate-panel')?.textContent).toContain('price'); // fails today: panel moved to urgency
  allowed = true;
  Array.from(root.querySelectorAll<HTMLButtonElement>('.rate-panel .actions button')).find(button => button.textContent === '4')!.click();
  await vi.waitFor(() => expect(saved.size).toBe(1));
  expect(Object.fromEntries(saved)).toEqual({ price: 4000 });
  await vi.waitFor(() => expect(root.querySelector('.panel-rating-note')?.textContent).toBe('Counts now.'));
});
