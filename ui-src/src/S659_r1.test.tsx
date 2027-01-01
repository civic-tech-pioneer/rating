/** Review S659 r1 link-choice races, design/TECHNICAL.md section 6 (F-PAG-4, F-PAG-9). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

type Call = { name: string; args: any };
function page(options: { gateLinkedInspect?: boolean; gateCells?: boolean; ownRating?: boolean; secondScale?: boolean } = {}) {
  let releaseInspect!: () => void;
  const inspectGate = new Promise<void>(resolve => { releaseInspect = resolve; });
  let releaseCells!: () => void;
  const cellsGate = new Promise<void>(resolve => { releaseCells = resolve; });
  const calls: Call[] = [];
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = [{ id: 'e0', subject: 'item', title: 'Linked', body: '', link: null, origin: 'page' },
    { id: 'e1', subject: 'other', title: 'Chosen', body: '', link: null, origin: 'page' }];
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 2, 'own-rated': 0, ratings: null, splits: null },
      ...(options.secondScale ? [{ id: 's2', frame: { ...frame, title: 'Next scale' }, entries: 1, 'own-rated': 0, ratings: null, splits: null }] : [])] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: args.scale, space: 'default', creator: 'page',
      frame: args.scale === 's2' ? { ...frame, title: 'Next scale' } : frame, dimensions,
      entries: args.scale === 's2' ? [{ ...entries[0], subject: 'next', title: 'Next item' }] : entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.scale === 's' && args.taker === 'self'
      ? [{ subject: 'other', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.inspect') { if (options.gateLinkedInspect && args.subject === 'item') await inspectGate;
      return { ok: options.ownRating ? [{ id: 'mine', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: 5000, source: 'rating page', seq: 1 }] : [] }; }
    if (name === 'api.rate-as') return { ok: 'r' };
    if (name === 'api.retract') return { ok: null };
    if (name === 'api.cells') { if (options.gateCells) await cellsGate; return { ok: [] }; }
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'unexpected call' };
  } } as Window['watane'];
  return { calls, releaseInspect, releaseCells };
}
function mount(address: string) {
  history.replaceState(null, '', address);
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
}

test('s659_ac2_worklist_pick_during_linked_inspect_keeps_its_digit', async () => {
  const p = page({ gateLinkedInspect: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-subject="other"]')).not.toBeNull());
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="other"]')!.click();
  await new Promise(r => setTimeout(r, 0));
  expect(document.activeElement?.closest('.rate-panel')).not.toBeNull();
  p.releaseInspect();
  await new Promise(r => setTimeout(r, 20));
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => c.args.subject)).toEqual(['other']); // branch: ['item']
});

test('s659_p1_1_other_cell_click_while_cells_load_wins_over_entry_link', async () => {
  const p = page({ gateCells: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="other"] button[data-dimension="d"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen'));
  p.releaseCells();
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-subject="other"]')).not.toBeNull());
  expect(root.querySelector('.linked-cell')).toBeNull(); // F-PAG-4: the person chose another cell
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen');
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});

test('s659_p1_1_other_cell_click_while_linked_inspect_loads_wins', async () => {
  const p = page({ gateLinkedInspect: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen'));
  p.releaseInspect();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen');
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});

test('s659_p1_2_focused_other_cell_key_during_load_rates_only_other', async () => {
  const p = page({ gateCells: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="other"] button[data-dimension="d"]')).not.toBeNull());
  const chosen = root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!;
  chosen.focus(); chosen.dispatchEvent(new KeyboardEvent('keydown', { key: '6', bubbles: true }));
  await vi.waitFor(() => expect(p.calls.filter(c => c.name === 'api.rate-as')).toHaveLength(1));
  p.releaseCells();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => [c.args.scale, c.args.subject, c.args.dimension, c.args.value.milli]))
    .toEqual([['s', 'other', 'd', 6000]]); // F-PAG-9: one key rates only the focused cell
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});

test('s659_r1_panel_button_during_linked_inspect_rates_panel_item', async () => {
  const p = page({ gateLinkedInspect: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  p.releaseInspect();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => c.args.subject)).toEqual(['other']);
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(root.querySelector('.inspection')).toBeNull();
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
});

test('s659_r1_panel_slider_choice_during_linked_inspect_keeps_focus', async () => {
  const p = page({ gateLinkedInspect: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  const slider = root.querySelector<HTMLInputElement>('.rate-panel input[type="range"]')!;
  slider.focus(); slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  p.releaseInspect();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(document.activeElement).toBe(slider);
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(root.querySelector('.inspection')).toBeNull();
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
});

test('s659_r1_inspection_button_during_load_rates_its_chosen_cell', async () => {
  const p = page({ gateCells: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="other"] button[data-dimension="d"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection button[data-digit="8"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspection button[data-digit="8"]')!.click();
  p.releaseCells();
  await vi.waitFor(() => expect(p.calls.filter(c => c.name === 'api.rate-as')).toHaveLength(1));
  expect(p.calls.filter(c => c.name === 'api.rate-as').map(c => [c.args.subject, c.args.value.milli]))
    .toEqual([['other', 8000]]); // F-RAT-1: the inspection button rates the chosen cell once
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});

test('s659_r1_inspection_slider_choice_during_load_stays_on_its_cell', async () => {
  const p = page({ gateCells: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="other"] button[data-dimension="d"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection input[type="range"]')).not.toBeNull());
  const slider = root.querySelector<HTMLInputElement>('.inspection input[type="range"]')!;
  slider.focus(); slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  p.releaseCells();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(root.querySelector<HTMLInputElement>('.inspection input[type="range"]')?.value).toBe('6');
  expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen');
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
  expect(p.calls.filter(c => c.name === 'api.rate-as')).toHaveLength(0); // F-RAT-1: sliding alone stores nothing
});

test('s659_r1_take_back_during_link_load_stays_on_chosen_cell', async () => {
  const p = page({ gateCells: true, ownRating: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="other"] button[data-dimension="d"]')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  p.releaseCells();
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.retract')).toBe(true));
  expect(p.calls.filter(c => c.name === 'api.retract').map(c => [c.args.scale, c.args.subject, c.args.dimension]))
    .toEqual([['s', 'other', 'd']]); // F-RAT-6: take-back stays on its chosen cell
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});

test('s659_p1_3_another_scale_cancels_the_old_linked_inspection', async () => {
  const p = page({ gateLinkedInspect: true, secondScale: true });
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(p.calls.some(c => c.name === 'api.inspect' && c.args.subject === 'item')).toBe(true));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.querySelector('button')?.textContent).toContain('Show scales'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Next scale'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')?.textContent).toBe('Next scale'));
  p.releaseInspect();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(root.querySelector('.inspection')).toBeNull(); // F-PAG-4: the old scale cannot open on the new one
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('scale')).toBe('s2');
  expect(p.calls.filter(c => c.name === 'api.rate-as')).toHaveLength(0);
});

test('s659_i1_later_cell_open_clears_the_link_highlight', async () => {
  page();
  const root = mount('/?space=default&scale=s&entry=item&dimension=d');
  await vi.waitFor(() => expect(root.querySelector('.linked-cell')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="other"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')?.textContent).toContain('Ratings behind Chosen'));
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(new URL(location.href).searchParams.get('entry')).toBe('other');
});
