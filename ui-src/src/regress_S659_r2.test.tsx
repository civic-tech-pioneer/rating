/** Review S659 r2 user-sim: page choices must not undo the person's own inspection, design/TECHNICAL.md section 6 (F-PAG-4). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

function page(options: { gateInspectOf?: string; gateJudges?: boolean; ownRating?: boolean } = {}) {
  let releaseInspect!: () => void;
  const inspectGate = new Promise<void>(resolve => { releaseInspect = resolve; });
  let releaseJudges!: () => void;
  const judgesGate = new Promise<void>(resolve => { releaseJudges = resolve; });
  const calls: { name: string; args: any }[] = [];
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = [{ id: 'e0', subject: 'item', title: 'Linked', body: '', link: null, origin: 'page' },
    { id: 'e1', subject: 'other', title: 'Chosen', body: '', link: null, origin: 'page' },
    { id: 'e2', subject: 'third', title: 'Third', body: '', link: null, origin: 'page' }];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 3, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self'
      ? [{ subject: 'other', dimension: 'd', need: 'rate', reason: '', priority: 1 }, { subject: 'third', dimension: 'd', need: 'rate', reason: '', priority: 2 }] : [] };
    if (name === 'api.inspect') { if (args.subject === options.gateInspectOf) await inspectGate;
      return { ok: options.ownRating ? [{ id: 'mine', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 5000, source: 'rating page', seq: 1 }] : [] }; }
    if (name === 'api.rate-as') return { ok: 'r' };
    if (name === 'api.retract') return { ok: null };
    if (name === 'api.agent-judges') { if (options.gateJudges) await judgesGate; return { ok: [] }; }
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    return { err: 'unexpected call' };
  } } as Window['watane'];
  return { calls, releaseInspect, releaseJudges };
}
function mount(address: string) {
  history.replaceState(null, '', address);
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
const slide = (root: HTMLElement) => {
  const slider = root.querySelector<HTMLInputElement>('.rate-panel input[type="range"]')!;
  slider.focus(); slider.value = '7'; slider.dispatchEvent(new Event('input', { bubbles: true }));
};

for (const [what, act] of [
  ['worklist pick', (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="third"]')!.click()],
  ['panel slider move', slide],
  ['panel digit', (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click()],
] as const) {
  test(`regress_S659_calm_linked_inspection_kept_on_${what.replace(/ /g, '_')}`, async () => {
    page();
    const root = mount('/?space=default&scale=s&entry=item&dimension=d');
    await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'));
    await vi.waitFor(() => expect(root.querySelector('.rate-panel input[type="range"]')).not.toBeNull());
    await settle();
    act(root);
    await settle();
    expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'); // main keeps it
  });
}

test('regress_S659_clicked_cell_inspection_survives_panel_slider', async () => {
  const p = page({ gateInspectOf: 'item' });
  const root = mount('/?space=default&scale=s');
  await vi.waitFor(() => expect(root.querySelector('.rate-panel input[type="range"]')).not.toBeNull());
  await settle();
  root.querySelector<HTMLButtonElement>('tr[data-subject="item"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  slide(root);
  p.releaseInspect();
  await settle();
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'); // main opens it
});

test('regress_S659_panel_slider_keeps_address_of_open_inspection', async () => {
  page();
  const root = mount('/?space=default&scale=s');
  await vi.waitFor(() => expect(root.querySelector('.rate-panel input[type="range"]')).not.toBeNull());
  await settle();
  root.querySelector<HTMLButtonElement>('tr[data-subject="item"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'));
  await vi.waitFor(() => expect(new URL(location.href).searchParams.get('entry')).toBe('item'));
  slide(root);
  await settle();
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked');
  expect(new URL(location.href).searchParams.get('entry')).toBe('item'); // main keeps entry/dimension
  expect(new URL(location.href).searchParams.get('dimension')).toBe('d');
});

test('regress_S659_choice_while_linked_agent_judges_waits_cancels_the_link', async () => {
  const p = page({ gateJudges: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.agent-judges')).toBe(true));
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="third"]')!.click();
  await settle();
  expect(document.activeElement?.closest('.rate-panel')).not.toBeNull();
  p.releaseJudges();
  await settle();
  expect(root.querySelector('.inspection')).toBeNull();
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await vi.waitFor(() => expect(p.calls.filter(c => c.name === 'api.rate-as')).toHaveLength(1));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => c.args.subject)).toEqual(['third']);
});

for (const action of ['close', 'retract', 'slide'] as const) {
  test(`regress_S659_${action}_opened_link_clears_its_highlight`, async () => {
    const p = page({ ownRating: true });
    const root = mount('/?space=default&scale=s&entry=item&dimension=d');
    await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'));
    expect(root.querySelector('.linked-cell')).not.toBeNull();
    if (action === 'close') root.querySelector<HTMLButtonElement>('.inspection button')!.click();
    if (action === 'retract') root.querySelector<HTMLButtonElement>('.retract-own')!.click();
    if (action === 'slide') {
      const slider = root.querySelector<HTMLInputElement>('.inspection input[type="range"]')!;
      slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await vi.waitFor(() => expect(root.querySelector('.linked-cell')).toBeNull());
    if (action === 'close') expect(root.querySelector('.inspection')).toBeNull();
    else expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked');
    if (action === 'retract') await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.retract')).toBe(true));
  });
}

test('regress_S659_other_cell_keeps_open_link_inspection_until_replaced', async () => {
  const p = page({ gateInspectOf: 'other' });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked'));
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'other')).toBe(true));
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Linked');
  expect(root.querySelector('.linked-cell')).toBeNull();
  p.releaseInspect();
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen'));
});
