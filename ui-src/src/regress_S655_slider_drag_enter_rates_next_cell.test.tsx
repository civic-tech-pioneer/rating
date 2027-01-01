/** A dragged worklist slider rates only its own cell; Enter after the drag must not rate the next one (TECHNICAL section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('regress_S655_slider_drag_then_enter_rates_no_unchosen_cell', async () => {
  const frame = { title: 'Garden', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = ['importance', 'urgency'].map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  const entries = [{ id: 'e0', subject: 'item0', title: 'Prune roses', body: '', link: null, origin: 'page' }];
  const saved = new Map<string, number>();
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'home', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? dimensions.filter(dim => !saved.has(dim.id)).map(dim => ({ subject: 'item0', dimension: dim.id, need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.rate-as') { saved.set(args.dimension, args.value.milli); return { ok: 'a:1' }; }
    if (['api.inspect', 'api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Garden'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('importance'));
  const slider = root.querySelector<HTMLInputElement>('.rate-panel input[type="range"]')!;
  slider.focus();
  slider.value = '7'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  slider.dispatchEvent(new Event('pointerup', { bubbles: true }));
  await vi.waitFor(() => expect(saved.get('importance')).toBe(7000));
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('urgency'));
  await new Promise(resolve => setTimeout(resolve, 20));
  (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(saved.has('urgency')).toBe(false); // No number was chosen for urgency; today it saves 5 there.
});
