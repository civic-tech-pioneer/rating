/** S655 r2: queued refusals keep the visible choice attached to its own worklist cell (TECHNICAL 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

const setup = async (codes: string[], dimensions = ['price', 'urgency', 'impact']) => {
  const frame = { title: 'Queue', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dims = dimensions.map(id => ({ id, name: id, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  const entries = [{ id: 'e0', subject: 'item0', title: 'Lunch', body: '', link: null, origin: 'page' }];
  const saved = new Map<string, number>();
  let allowed = false;
  let attempts = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'team', creator: 'page', frame, dimensions: dims, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? dims.filter(dim => !saved.has(dim.id)).map(dim => ({ subject: 'item0', dimension: dim.id, need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.rate-as') {
      if (!allowed) {
        const code = codes[attempts++ % codes.length];
        if (attempts === 1) await new Promise(resolve => setTimeout(resolve, 50));
        return { err: code };
      }
      saved.set(args.dimension, args.value.milli); return { ok: 'a:1' };
    }
    if (['api.inspect', 'api.cells', 'api.scores', 'api.attributions', 'api.agent-judges'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Queue'))!.click();
  const pick = async (dimension: string) => {
    await vi.waitFor(() => expect(root.querySelector(`.work-panel button[data-dimension="${dimension}"]`)).not.toBeNull());
    root.querySelector<HTMLButtonElement>(`.work-panel button[data-dimension="${dimension}"]`)!.click();
    await vi.waitFor(() => expect(root.querySelector('.rate-panel p')?.textContent).toContain(dimension));
  };
  const digit = (n: number) => Array.from(root.querySelectorAll<HTMLButtonElement>('.rate-panel .actions button')).find(b => b.textContent === String(n))!;
  const chosen = () => root.querySelector('.rate-panel .chosen-rating')?.textContent ?? '';
  return { root, saved, pick, digit, chosen, allow: () => { allowed = true; } };
};

test('two refusal codes do not show the first number on the second cell', async () => {
  const page = await setup(['self_state_not_granted', 'state_unavailable']);
  await page.pick('price');
  page.digit(4).click();
  await page.pick('urgency');
  page.digit(6).click();
  await vi.waitFor(() => expect(page.root.querySelector('.rate-panel')?.textContent).toContain('urgency'));
  await vi.waitFor(() => expect(page.root.querySelectorAll('.rating-refusal, .approval-note').length).toBe(2));
  expect(page.chosen()).not.toContain('4');
  expect(page.digit(4).getAttribute('aria-pressed')).toBe('false');
  page.allow();
  const pressed = page.root.querySelector<HTMLButtonElement>('.rate-panel .actions button[aria-pressed="true"]');
  pressed?.click();
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(page.saved.get('urgency')).not.toBe(4000);
});

test('several refused cells followed by another pick have no inherited choice or slider value', async () => {
  const page = await setup(['self_state_not_granted']);
  for (const [dimension, value] of [['price', 4], ['urgency', 6]] as const) {
    await page.pick(dimension);
    page.digit(value).click();
    await vi.waitFor(() => expect(page.chosen()).toContain(String(value)));
  }
  await page.pick('impact');
  expect(page.chosen()).toBe('');
  expect(page.root.querySelector('.rate-panel input[type="range"]')?.getAttribute('value')).not.toBe('6');
  expect(page.digit(6).getAttribute('aria-pressed')).toBe('false');
});

test('dismissing another dimension of the same entry keeps the active cell choice', async () => {
  const page = await setup(['self_state_not_granted']);
  await page.pick('price');
  page.digit(4).click();
  await vi.waitFor(() => expect(page.chosen()).toContain('4'));
  await page.pick('urgency');
  page.digit(6).click();
  await vi.waitFor(() => expect(page.chosen()).toContain('6'));
  await vi.waitFor(() => expect(page.root.querySelector('.rating-refusals button')).not.toBeNull());
  page.root.querySelector<HTMLButtonElement>('.rating-refusals button')!.click();
  expect(page.chosen()).toContain('6');
  expect(page.digit(6).getAttribute('aria-pressed')).toBe('true');
});
