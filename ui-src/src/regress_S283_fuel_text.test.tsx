/** regress_S283_fuel_text: a host fuel limit outside the demo run does not tell the person to run the demo again (design/TECHNICAL.md section 6, Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });

const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
const view = { id: 's', space: 'default', creator: 'page', frame, dimensions: dims,
  entries: [{ id: 'e', subject: 'item', title: 'Fix buses', body: '', link: null, origin: 'local/rating' }], roles: [] };

test('regress_S283_fuel_text', async () => {
  window.watane = { on: () => undefined, call: async (name: string) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 36, splits: 0 }] };
    if (name === 'api.run-demo') return { ok: { scale: 's', done: 0, total: 0 } };
    if (name === 'api.get') return { ok: view };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    // watane.js rejects a call the host stopped (WataneError code 'limit', limit 'fuel').
    if (name === 'api.inspect') throw new Error('call exhausted its fuel');
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const button = (text: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent === text);
  await vi.waitFor(() => expect(button('Rate twelve ideas · demo')?.disabled).toBe(false));
  button('Rate twelve ideas · demo')?.click();  // opens the finished demo scale
  await vi.waitFor(() => expect(root.textContent).toContain('The demo already ran'));
  await vi.waitFor(() => expect(root.querySelector('td .cell button')).toBeTruthy());
  (root.querySelector('td .cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.textContent).toContain('ran out of room'));
  expect(root.textContent).not.toContain('Run the demo again');
});
