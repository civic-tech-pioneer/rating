/** S633 r4 red: a read reorders the focused row and the next digit rates the panel's cell (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const subjects = ['first', 'meant', 'third'];

function mount(options: { firstTitle?: string; refuseSave?: boolean } = {}) {
  const present = subjects.map(subject => ({ id: `e-${subject}`, subject, title: subject === 'first' ? options.firstTitle ?? subject : subject, body: '', link: null, origin: 'page' }));
  let places = ['first', 'meant', 'third'];
  let secondLook = true;
  let releaseWorklist: (() => void) | undefined;
  let holdWorklist: Promise<void> | undefined;
  const calls: { name: string; args: any }[] = [];
  let onEvent: (event: unknown) => void = () => undefined;
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: present.length, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ ...dimension }], entries: present.map(entry => ({ ...entry })), roles: [] } };
    if (name === 'api.cells') return { ok: present.map(entry => ({ subject: entry.subject, dimension: 'd', count: 1, mean: 5, spread: 0, split: false, divergence: false, ratings: [], lens: args.lens, 'decided-by': 'agents' })) };
    if (name === 'api.scores') return { ok: present.map(entry => ({ subject: entry.subject, score: 5, 'override-value': null, place: places.indexOf(entry.subject) + 1, value: 5, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens })) };
    if (name === 'api.attributions' || name === 'api.agent-judges' || name === 'api.inspect') return { ok: [] };
    if (name === 'api.worklist') { if (args.taker !== 'self' && holdWorklist) { const held = holdWorklist; holdWorklist = undefined; await held; } return { ok: args.taker === 'self' ? present.map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : secondLook ? [{ subject: 'meant', dimension: 'd', need: 'second-look', reason: 'split', priority: 1, lens: args.lens, 'decided-by': null }] : [] }; }
    if (name === 'api.rate-as') return options.refuseSave ? { err: 'state_unavailable' } : { ok: 'new' };
    if (name === 'api.remove') { for (const subject of args.subjects) present.splice(present.findIndex(entry => entry.subject === subject), 1); return { ok: null }; }
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, reorder: (next: string[]) => { places = next; }, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }),
    pause: () => { holdWorklist = new Promise(resolve => { releaseWorklist = resolve; }); }, release: () => releaseWorklist?.(), clearSecondLooks: () => { secondLook = false; },
    removeOutside: (subject: string) => { present.splice(present.findIndex(entry => entry.subject === subject), 1); } };
}

test('regress_S633_reorder_by_other_raters_then_digit_rates_no_other_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, reorder, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Show scores')!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  const focusedControl = root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button[data-dimension="d"]')!;
  focusedControl.focus();
  reorder(['meant', 'third', 'first']); // outside raters moved "meant" to the top
  const reads = calls.filter(call => call.name === 'api.scores').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.scores').length).toBeGreaterThan(reads));
  await vi.waitFor(() => expect(root.querySelector('tbody tr[data-subject]')?.getAttribute('data-subject')).toBe('meant'));
  expect(document.activeElement).toBe(focusedControl);
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // Focus was on "meant"; the panel shows "first". A press may rate "meant" or nothing, never "first".
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('first');
});

test('regress_S633_remove_entry_then_digit_rates_no_other_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  const remove = root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] td button.secondary')!;
  remove.focus(); remove.click();
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="meant"]')).toBeNull());
  expect(document.activeElement).toBe(root.querySelector('.scale-heading'));
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
});

test('r4_body_digit_never_rates_the_panel_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel')));
  (document.activeElement as HTMLElement).blur();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '8', bubbles: true }));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
});

test('r4_selecting_the_panel_focuses_it_for_digit_rating', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const panel = root.querySelector<HTMLElement>('.rate-panel')!;
  panel.querySelector('strong')!.click();
  expect(document.activeElement).toBe(panel);
  panel.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).toEqual(['first']));
});

test('r4_tab_during_a_read_onto_a_button_that_read_removes_does_not_rate_the_panel_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, pause, release, emit, clearSecondLooks } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Show scores')!.click();
  const secondLook = root.querySelector<HTMLButtonElement>('.work-panel aside h3 + p button[data-subject="meant"]')!;
  expect(secondLook).not.toBeNull();
  pause(); emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.worklist' && call.args.taker !== 'self').length).toBe(2));
  secondLook.focus(); clearSecondLooks(); release();
  await vi.waitFor(() => expect(secondLook.isConnected).toBe(false));
  expect(document.activeElement).toBe(document.body);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
});

test('r4_reconciled_second_look_keeps_its_focused_button_and_rates_that_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Show scores')!.click();
  const target = root.querySelector<HTMLButtonElement>('.work-panel aside h3 + p button[data-subject="meant"]')!;
  target.focus();
  const reads = calls.filter(call => call.name === 'api.worklist').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.worklist').length).toBeGreaterThan(reads));
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(document.activeElement).toBe(target);
  target.dispatchEvent(new KeyboardEvent('keydown', { key: '6', bubbles: true }));
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).toEqual(['meant']));
});

test('r4_keyboard_rates_a_whole_scale_while_outside_reads_reorder_rows', async () => {
  const { root, calls, reorder, emit } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('3 entries'))!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel')));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Show scores')!.click();
  for (const [index, subject] of subjects.entries()) {
    expect(root.querySelector('.rate-panel')?.textContent).toContain(`Rate ${subject}`);
    expect(document.activeElement).toBe(root.querySelector('.rate-panel'));
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: String(index + 1), bubbles: true }));
    await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.rate-as').length).toBe(index + 1));
    reorder(index % 2 ? ['third', 'first', 'meant'] : ['meant', 'third', 'first']);
    const reads = calls.filter(call => call.name === 'api.scores').length;
    emit();
    await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.scores').length).toBeGreaterThan(reads));
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).toEqual(subjects);
  expect(document.activeElement).toBe(root.querySelector('.scale-heading'));
});

test('r4_inspection_keeps_the_entry_title_when_an_outside_read_removes_it', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, emit, removeOutside } = mount({ firstTitle: 'Readable first' });
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="first"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection h3')?.textContent).toContain('Readable first'));
  removeOutside('first'); emit();
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="first"]')).toBeNull());
  expect(root.querySelector('.inspection h3')?.textContent).toContain('Readable first');
});

test('r4_save_refusal_says_the_rating_could_not_be_saved', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root } = mount({ refuseSave: true });
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="first"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspection button[data-digit="7"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection .error')?.textContent).toContain('could not be saved just now'));
});
