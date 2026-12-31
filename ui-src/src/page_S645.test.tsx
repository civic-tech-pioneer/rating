/** S645 rapid ratings and unordered change events, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

function mount(options: { getGate?: Promise<void>; afterRateReadGate?: Promise<void>; failRatings?: boolean } = {}) {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map<string, number>();
  const calls: string[] = [];
  let handler: (event: unknown) => void = () => undefined;
  let releaseFirst!: () => void;
  const firstWrite = new Promise<void>(resolve => { releaseFirst = resolve; });
  let holdFirst = true;
  let ratingCalls = 0;
  window.watane = { on: next => { handler = next as typeof handler; }, call: async (name: string, args: any) => {
    calls.push(name);
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 8, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') { await options.getGate; if (ratingCalls >= 3) await options.afterRateReadGate; return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } }; }
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.inspect') return { ok: [] };
    if (name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    if (name === 'api.create') return { ok: 'new-entry' };
    if (name === 'api.rate-as') {
      ratingCalls++;
      if (holdFirst) { holdFirst = false; await firstWrite; }
      if (options.failRatings) return { err: 'self_state_not_granted' };
      saved.set(args.subject, args.value.milli);
      return { ok: args.subject };
    }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, saved, releaseFirst, emit: () => handler({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}

test('s645_ac1_ac2_f_pag_9_f_rat_3_eight_digits_survive_events_and_progress_waits_for_saves', async () => {
  const { root, calls, saved, releaseFirst, emit } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  for (let digit = 1; digit <= 8; digit++) {
    const panel = root.querySelector('.rate-panel') as HTMLElement;
    panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
    emit();
  }
  expect(root.textContent).toContain('Saving your ratings'); // F-RAT-3: no premature 8 of 8.
  expect(root.textContent).not.toContain('8 of 8 entries rated');
  releaseFirst();
  await vi.waitFor(() => expect(saved.size).toBe(8));
  emit();
  await vi.waitFor(() => expect(root.textContent).toContain('Hide scores'));
  expect(root.textContent).not.toContain('Saving your ratings');
  expect(calls.filter(name => name === 'api.rate-as')).toHaveLength(8); // F-RAT-1: one write per typed digit.
  expect([...saved.values()]).toEqual([1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000]);
});

test('s645_r1_f_rat_1_refused_cells_return_in_their_original_order', async () => {
  let releaseRead!: () => void;
  const afterRateReadGate = new Promise<void>(resolve => { releaseRead = resolve; });
  const { root, calls, releaseFirst } = mount({ failRatings: true, afterRateReadGate });
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  for (const digit of [1, 2, 3]) {
    const panel = root.querySelector<HTMLElement>('.rate-panel')!;
    panel.focus(); panel.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
  }
  releaseFirst();
  await vi.waitFor(() => expect(calls.filter(name => name === 'api.rate-as')).toHaveLength(3));
  await vi.waitFor(() => expect(root.querySelectorAll('.work-panel button[data-subject]')).toHaveLength(8));
  const offered = Array.from(root.querySelectorAll<HTMLButtonElement>('.work-panel button[data-subject]')).slice(0, 3).map(button => button.dataset.subject);
  expect(offered).toEqual(['item0', 'item1', 'item2']); // F-RAT-1: refusal restores the worklist's original order.
  expect(root.querySelector('.rate-panel strong')?.textContent).toContain('Entry 2'); // The last refused cell keeps the panel.
  releaseRead();
});

test.each(['key', 'slider', 'button'])('s645_r1_f_rat_1_inspection_%s_uses_the_panel_queue', async input => {
  const { root, saved, releaseFirst } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click(); // Held panel rating for item0.
  root.querySelector<HTMLButtonElement>('tr[data-subject="item0"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  if (input === 'key') {
    const panel = root.querySelector<HTMLElement>('.inspection')!;
    panel.focus(); panel.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
  } else if (input === 'slider') {
    const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
    slider.value = '9'; slider.dispatchEvent(new Event('input', { bubbles: true }));
    slider.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  } else root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="9"]')!.click();
  expect(saved.get('item0')).toBeUndefined();
  expect(root.querySelector('.inspect-rate .chosen-rating')?.textContent).toBe('9');
  releaseFirst();
  await vi.waitFor(() => expect(saved.get('item0')).toBe(9000)); // F-RAT-1: the later inspection choice stores last.
});

test('s645_r1_f_pag_9_finished_heading_scrolls_into_view', async () => {
  const { root, releaseFirst } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const heading = root.querySelector<HTMLElement>('.scale-heading')!;
  heading.scrollIntoView = vi.fn();
  for (let digit = 1; digit <= 8; digit++) {
    const panel = root.querySelector<HTMLElement>('.rate-panel')!;
    panel.focus(); panel.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
  }
  await vi.waitFor(() => expect(document.activeElement).toBe(heading));
  expect(heading.scrollIntoView).toHaveBeenCalled(); // F-PAG-9: the focused heading is brought into view.
  releaseFirst();
});

test('s645_f_pag_3_enter_in_entry_title_submits_once', async () => {
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const title = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.trim() === 'Title')!.querySelector('input')!;
  title.value = 'New idea'; title.dispatchEvent(new Event('input', { bubbles: true }));
  title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.waitFor(() => expect(calls.filter(name => name === 'api.create')).toHaveLength(1)); // F-PAG-3: Enter creates the shown entry once.
});

test('s645_r2_pending_rating_keeps_entry_creation_locked', async () => {
  const { root, calls, releaseFirst } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const title = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.trim() === 'Title')!.querySelector('input')!;
  title.value = 'New idea'; title.dispatchEvent(new Event('input', { bubbles: true }));
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  const create = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Create entry')!;
  await vi.waitFor(() => expect(create.disabled).toBe(true));
  title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  expect(calls).not.toContain('api.create');
  releaseFirst();
  await vi.waitFor(() => expect(create.disabled).toBe(false));
});

test('s645_f_rat_3_mismatched_deep_link_never_paints_the_wrong_scale', async () => {
  history.replaceState(null, '', '/?space=another&scale=s');
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ getGate });
  await vi.waitFor(() => expect(calls).toContain('api.get'));
  let paintedWrongScale = false;
  const observer = new MutationObserver(() => { paintedWrongScale ||= !!root.querySelector('.scale-heading'); });
  observer.observe(root, { subtree: true, childList: true });
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('That rating link cannot be opened here.'));
  observer.disconnect();
  expect(paintedWrongScale).toBe(false); // F-RAT-3: the wrong scale is rejected before it paints.
  expect(root.querySelector('.scale-heading')).toBeNull();
});

test('s645_r1_f_rat_3_leaving_a_loading_deep_link_clears_its_check', async () => {
  history.replaceState(null, '', '/?space=another&scale=s');
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ getGate });
  await vi.waitFor(() => expect(calls).toContain('api.get'));
  const space = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Space'))!.querySelector('input')!;
  space.value = 'default'; space.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Show scales')!.click();
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull()); // F-RAT-3: normal navigation works after the abandoned link.
  expect(root.textContent).not.toContain('That rating link cannot be opened here.');
});
