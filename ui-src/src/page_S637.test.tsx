/** S637 live editor and private list regressions, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = () => ({ title: 'Backlog', purpose: 'Original', 'open-entries': true, preset: null, archived: false, muted: [] as string[] });
const DIM_ID = 'local/rating#rating.dimension:3';
const dim = () => ({ id: DIM_ID, name: 'Impact', description: 'Original', low: 'Small', high: 'Large', direction: 'value', weight: 1000, dropped: false });
const entry = { id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' };
function deferred() { let release!: () => void; const promise = new Promise<void>(resolve => { release = resolve; }); return { promise, release }; }
function mount(options: { save?: ReturnType<typeof deferred>; rate?: ReturnType<typeof deferred>; getGate?: { enabled: boolean; promise: Promise<void> }; restoreFailure?: boolean; finished?: boolean; dropped?: boolean } = {}) {
  let remoteFrame = frame();
  let remoteDim = { ...dim(), dropped: options.dropped ?? false };
  let own = options.finished ?? false;
  let rated = 7000;
  let handler: (event: unknown) => void = () => undefined;
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: next => { handler = next as typeof handler; }, call: async (name, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame: remoteFrame, entries: 1, 'own-rated': own ? 1 : 0, ratings: own || args.opened.includes('s') ? 3 : null, splits: own || args.opened.includes('s') ? 1 : null }] };
    if (name === 'api.run-demo') return { err: 'demo_answers_missing' };
    if (name === 'api.open-scale') return { ok: 's' };
    if (name === 'api.get') { if (options.getGate?.enabled) await options.getGate.promise; return { ok: { id: 's', space: 'default', creator: 'page', frame: { ...remoteFrame }, dimensions: [{ ...remoteDim }], entries: [entry], roles: [] } }; }
    if (name === 'api.worklist') return { ok: args.taker === 'self' && !own ? [{ subject: 'item', dimension: DIM_ID, need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.cells') return { ok: [{ subject: 'item', dimension: DIM_ID, count: 1, mean: rated / 1000, spread: 0, split: false, divergence: false, ratings: [{ id: 'mine', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: rated, source: 'rating page', seq: 1 }] }] };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.inspect') return { ok: [{ id: 'mine', author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: rated, source: 'rating page', seq: 1 }] };
    if (name === 'api.set-frame') { await options.save?.promise; remoteFrame = { ...args.frame }; return { ok: null }; }
    if (name === 'api.set-dim') { if (options.restoreFailure) return { err: 'state_unavailable' }; remoteDim = { ...args.dimension }; return { ok: 'd' }; }
    if (name === 'api.rate-as') { await options.rate?.promise; rated = args.value.milli; own = true; return { ok: 'mine' }; }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => handler({ type: 'event', function: 'scores-changed', args: { scale: 's' } }),
    changeFrame: (patch: Partial<ReturnType<typeof frame>>) => { remoteFrame = { ...remoteFrame, ...patch }; },
    changeDim: (patch: Partial<ReturnType<typeof dim>>) => { remoteDim = { ...remoteDim, ...patch }; } };
}
const input = (root: HTMLElement, label: string) => {
  const element = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith(label));
  if (!element) throw Error(`Missing ${label}`);
  return element.querySelector('input,textarea') as HTMLInputElement;
};
const type = (element: HTMLInputElement, value: string) => { element.value = value; element.dispatchEvent(new Event('input', { bubbles: true })); };
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.querySelector('button')?.textContent).toBeTruthy());
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
};

test('s637_f_pag_1_f_rat_3_list_receives_only_own_progress_until_opened', async () => {
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  expect(root.textContent).not.toContain('3 ratings'); // F-RAT-3: unopened list reply has no aggregate counts.
  expect(calls.find(call => call.name === 'api.page-scales')?.args.opened).toEqual([]);
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  expect(root.textContent).not.toContain('3 ratings'); // F-PAG-1: opening the scale does not open its scores.
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('3 ratings')); // F-PAG-1: deliberately opening scores reveals counts.
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Hide scores')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).not.toContain('3 ratings')); // F-RAT-3: Hide scores hides the counts again.
});

test('s637_f_rat_1_f_api_1_scale_link_focuses_panel_and_worklist_enter_returns_there', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel'))); // F-API-1: scale-only link starts at the rating panel.
  const button = root.querySelector<HTMLButtonElement>('.work-panel button[data-subject]')!;
  button.focus(); button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); button.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel'))); // F-RAT-1: Enter and click choose the same panel.
  const title = input(root, 'Scale title');
  title.focus(); title.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0); // F-RAT-1: a digit in text never rates.
});

test('s637_f_rat_1_creating_a_scale_focuses_its_rating_panel', async () => {
  const { root } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Open Eisenhower scale')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel'))); // F-RAT-1: the created scale is ready for keyboard rating.
});

test('s637_f_rat_1_focus_moved_during_an_event_read_stays_with_the_person', async () => {
  const hold = deferred(); const gate = { enabled: false, promise: hold.promise };
  const { root, emit, calls } = mount({ getGate: gate });
  await open(root);
  gate.enabled = true; emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.get').length).toBeGreaterThan(1));
  const space = input(root, 'Space'); space.focus();
  hold.release();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(1));
  expect(document.activeElement).toBe(space); // F-RAT-1: a read cannot take focus the person moved.
});

test('s637_open_scale_events_do_not_read_the_list', async () => {
  const { root, emit, calls } = mount();
  await open(root);
  const before = calls.filter(call => call.name === 'api.page-scales').length;
  const views = calls.filter(call => call.name === 'api.get').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.get').length).toBeGreaterThan(views));
  expect(calls.filter(call => call.name === 'api.page-scales')).toHaveLength(before); // F1.2: an open scale refresh does not read the list.
});

test('s637_scale_link_does_not_take_focus_from_a_field_the_person_chose', async () => {
  const hold = deferred(); const gate = { enabled: true, promise: hold.promise };
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount({ getGate: gate });
  const space = input(root, 'Space'); space.focus();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
  hold.release();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  expect(document.activeElement).toBe(space);
  space.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
});

test('s637_phone_pick_brings_the_panel_into_view', async () => {
  const prior = window.matchMedia;
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }) });
  try {
    const { root } = mount();
    await open(root);
    const panel = root.querySelector<HTMLElement>('.rate-panel')!;
    const focus = vi.spyOn(panel, 'focus');
    root.querySelector<HTMLButtonElement>('.work-panel button[data-subject]')!.click();
    await vi.waitFor(() => expect(focus).toHaveBeenCalled());
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
  } finally { Object.defineProperty(window, 'matchMedia', { configurable: true, value: prior }); }
});

test('s637_f_rat_3_restore_hides_scores_before_a_refused_save', async () => {
  const { root, calls } = mount({ finished: true, dropped: true, restoreFailure: true });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Restore')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-dim')).toBe(true));
  expect(root.querySelector('.score')).toBeNull();
  expect(root.querySelector('.hidden-score')).not.toBeNull(); // F-RAT-3: refusal still leaves scores hidden.
});

test('s637_f_scl_3_f_scl_8_f_pag_2_dirty_fields_survive_events_and_save_exactly_what_is_shown', async () => {
  const save = deferred();
  const { root, calls, emit, changeFrame, changeDim } = mount({ save });
  await open(root);
  const title = input(root, 'Scale title');
  type(title, 'My backlog'); title.focus(); title.setSelectionRange(2, 4);
  type(input(root, 'Name'), 'My impact');
  type(input(root, 'Weight'), '2.5');
  type(input(root, 'Title'), 'Unsent entry');
  changeFrame({ title: 'Their backlog', purpose: 'New purpose' });
  changeDim({ name: 'Their impact', description: 'New description', weight: 3000 });
  emit(); emit();
  await vi.waitFor(() => expect(input(root, 'Purpose').value).toBe('New purpose'));
  expect(input(root, 'Scale title')).toBe(title);
  expect(title.value).toBe('My backlog');
  expect(document.activeElement).toBe(title);
  expect(title.selectionStart).toBe(2); expect(title.selectionEnd).toBe(4);
  expect(input(root, 'Name').value).toBe('My impact');
  expect(input(root, 'Description').value).toBe('New description');
  expect(input(root, 'Weight').value).toBe('2.5');
  expect(input(root, 'Title').value).toBe('Unsent entry');
  expect(title.closest('label')?.textContent).toContain('Changed elsewhere to Their backlog. Saving replaces it.'); // F-PAG-2
  expect(input(root, 'Name').closest('label')?.textContent).toContain('Changed elsewhere to Their impact. Saving replaces it.');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame')).toBe(true));
  emit(); // A change arrives before the save reply.
  save.release();
  await vi.waitFor(() => expect(root.textContent).not.toContain('Changed elsewhere to Their backlog'));
  const saved = calls.find(call => call.name === 'api.set-frame')!.args.frame;
  expect(saved.title).toBe('My backlog'); expect(saved.purpose).toBe('New purpose'); // F-SCL-8
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-dim')).toBe(true));
  expect(calls.find(call => call.name === 'api.set-dim')!.args.dimension.name).toBe('My impact'); // F-SCL-3
  expect(calls.find(call => call.name === 'api.set-dim')!.args.dimension.weight).toBe(2500);
  emit(); // A later change cannot roll back the saved editor or entry draft.
  await vi.waitFor(() => expect(input(root, 'Scale title').value).toBe('My backlog'));
  expect(input(root, 'Title').value).toBe('Unsent entry');
});

test.each(['before', 'after', 'both'])('s637_f_rat_1_note_and_typed_number_survive_%s_reply_events', async order => {
  const rate = deferred();
  const { root, emit, calls } = mount({ rate });
  await open(root);
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  if (order !== 'after') { emit(); emit(); }
  rate.release();
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.'));
  if (order !== 'before') { emit(); emit(); }
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.')); // F-RAT-1: the action note survives changes on either side of the reply.
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  type(slider, '6'); slider.focus();
  const reads = calls.filter(call => call.name === 'api.inspect').length;
  emit(); emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.inspect').length).toBeGreaterThan(reads));
  await vi.waitFor(() => expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')?.value).toBe('6'));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')?.value).toBe('6'); // F-RAT-1: a typed choice survives refresh.
  expect(document.activeElement).toBe(slider);
});
