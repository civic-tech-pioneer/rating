/** Refused rating choices across page entry points, owned by TECHNICAL section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

const mount = (hold?: Promise<void>) => {
  const frame = { title: 'Lunch', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = ['urgency', 'price'].map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  const entries = [{ id: 'e0', subject: 'item0', title: 'Salad place', body: '', link: null, origin: 'page' }];
  const saved = new Map<string, number>();
  let allowed = false;
  let attempts = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'team', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? dimensions.filter(dim => !saved.has(dim.id)).map(dim => ({ subject: 'item0', dimension: dim.id, need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.rate-as') {
      attempts++;
      if (attempts === 1) await hold;
      if (!allowed) return { err: 'self_state_not_granted' };
      saved.set(args.dimension, args.value.milli); return { ok: 'a:1' };
    }
    if (['api.inspect', 'api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, saved, allow: () => { allowed = true; }, attempts: () => attempts };
};

const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Lunch'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-dimension="price"]')).not.toBeNull());
};

test.each(['slider', 'panel keyboard', 'worklist keyboard', 'table cell', 'table keyboard', 'inspected cell'])(
  'refused %s choice stays with price and retry saves price', async route => {
    const { root, saved, allow } = mount();
    await open(root);
    const work = root.querySelector<HTMLButtonElement>('.work-panel button[data-dimension="price"]')!;
    if (route === 'slider' || route === 'panel keyboard') {
      work.click();
      await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('price'));
      if (route === 'slider') {
        const slider = root.querySelector<HTMLInputElement>('.rate-panel input[type="range"]')!;
        slider.value = '4'; slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('pointerup', { bubbles: true }));
      } else {
        root.querySelector<HTMLElement>('.rate-panel')!.focus();
        root.querySelector<HTMLElement>('.rate-panel')!.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
      }
    } else if (route === 'worklist keyboard') {
      work.focus(); work.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
    } else {
      const cell = root.querySelector<HTMLButtonElement>('.cell button[data-dimension="price"]')!;
      if (route === 'table keyboard') {
        cell.focus(); cell.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
      } else {
        cell.click();
        await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('price'));
        root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
      }
    }
    const inspected = route === 'table cell' || route === 'table keyboard' || route === 'inspected cell';
    if (inspected) {
      await vi.waitFor(() => expect(root.querySelector('.inspection [role="alert"]')?.textContent).toContain('Rating was refused when stating as you'));
      expect(root.querySelector('.inspection')?.textContent).toContain('price');
      expect(root.querySelector('.inspect-rate .chosen-rating')?.textContent).toContain('4');
    } else {
      await vi.waitFor(() => expect(root.querySelector('.rate-panel .approval-note')?.textContent).toContain('Rating was refused when stating as you'));
      expect(root.querySelector('.rate-panel')?.textContent).toContain('price');
      expect(root.querySelector('.rate-panel .chosen-rating')?.textContent).toContain('4');
    }
    allow();
    if (inspected) root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
    else root.querySelector<HTMLButtonElement>('.rate-panel .actions button:nth-child(4)')!.click();
    await vi.waitFor(() => expect(saved.get('price')).toBe(4000));
    expect(saved.has('urgency')).toBe(false);
  },
);

test('a later queued refusal leaves its own number on its own cell', async () => {
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  const { root, attempts } = mount(hold);
  await open(root);
  root.querySelector<HTMLButtonElement>('.work-panel button[data-dimension="price"]')!.click();
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button:nth-child(4)')!.click();
  await vi.waitFor(() => expect(attempts()).toBe(1));
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button:nth-child(5)')!.click();
  release();
  await vi.waitFor(() => expect(attempts()).toBe(2));
  await vi.waitFor(() => expect(root.querySelector('.rate-panel .chosen-rating')?.textContent).toContain('5'));
  expect(root.querySelector('.rate-panel')?.textContent).toContain('urgency');
  expect(root.querySelector('.rate-panel .approval-note')?.textContent).toContain('Rating was refused when stating as you');
});
