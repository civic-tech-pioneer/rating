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
function mount(options: { save?: ReturnType<typeof deferred>; rate?: ReturnType<typeof deferred>; getGate?: { enabled: boolean; promise: Promise<void> }; restoreFailure?: boolean; finished?: boolean; dropped?: boolean; loseSave?: boolean; loseDimSave?: boolean } = {}) {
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
    if (name === 'api.set-frame') { await options.save?.promise; remoteFrame = { ...args.frame, ...(options.loseSave ? { title: 'Other tab won' } : {}) }; return { ok: null }; }
    if (name === 'api.set-dim') { if (options.restoreFailure) return { err: 'state_unavailable' }; remoteDim = { ...args.dimension, ...(options.loseDimSave ? { name: 'Other tab won' } : {}) }; return { ok: 'd' }; }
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
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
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
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h2'))); // F-PAG-9: list navigation lands on its heading.
  expect(root.textContent).not.toContain('3 ratings'); // F-PAG-1: opening the scale does not open its scores.
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('3 ratings')); // F-PAG-1: deliberately opening scores reveals counts.
  await open(root);
  expect(Array.from(root.querySelectorAll('button')).some(button => button.textContent === 'Hide scores')).toBe(true); // F-RAT-3: the scale keeps its deliberate choice.
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Hide scores')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).not.toContain('3 ratings')); // F-RAT-3: Hide scores hides the counts again.
});

test('s637_r1_hide_scores_masks_even_a_finished_scale_in_the_list', async () => {
  const { root } = mount({ finished: true });
  await vi.waitFor(() => expect(root.textContent).toContain('3 ratings'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Hide scores')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('1 of 1 entry rated'));
  expect(root.textContent).not.toContain('3 ratings'); // F-RAT-3: Hide scores is an explicit privacy choice.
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

test('s642_r1_list_stays_visible_without_a_score_flash_while_a_scale_loads', async () => {
  const hold = deferred(); const gate = { enabled: false, promise: hold.promise };
  const { root, calls } = mount({ getGate: gate });
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  const list = root.querySelector('section.panel h2')?.parentElement;
  expect(Array.from(list?.querySelectorAll('button') ?? []).filter(button => button.textContent?.includes('1 entry'))).toHaveLength(1);
  gate.enabled = true;
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
  expect(list?.isConnected).toBe(true);
  expect(root.querySelector('.score')).toBeNull();
  hold.release();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')).not.toBeNull());
  expect(root.querySelector('.score')).toBeNull();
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

test('s642_f_pag_9_desktop_pick_scrolls_the_rating_panel_into_view', async () => {
  const { root } = mount();
  await open(root);
  const panel = root.querySelector<HTMLElement>('.rate-panel')!;
  const scroll = vi.fn(); panel.scrollIntoView = scroll;
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject]')!.click();
  await vi.waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: 'nearest' }));
  expect(document.activeElement).toBe(panel);
});

test('s642_f_pag_9_browser_back_restores_the_scale_and_rating_focus', async () => {
  const { root } = mount();
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h2')));
  history.back();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')?.textContent).toBe('Backlog'));
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel'))); // F-PAG-9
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
  expect(title.closest('label')?.textContent).toBe('Scale title'); // F-PAG-2: the hint does not alter the accessible name.
  expect(document.getElementById(title.getAttribute('aria-describedby')!)?.textContent).toContain('Changed elsewhere to Their backlog. Saving replaces it.');
  const name = input(root, 'Name');
  expect(document.getElementById(name.getAttribute('aria-describedby')!)?.textContent).toContain('Changed elsewhere to Their impact. Saving replaces it.');
  expect(document.getElementById(input(root, 'Weight').getAttribute('aria-describedby')!)?.textContent).toContain('Changed elsewhere to 3. Saving replaces it.');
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

test('s637_r1_save_fresh_conflict_needs_a_second_press_and_keeps_new_text', async () => {
  const { root, calls, changeFrame } = mount();
  await open(root);
  type(input(root, 'Scale title'), 'My backlog');
  changeFrame({ title: 'Their backlog', purpose: 'Their purpose' });
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Changed elsewhere to Their backlog'));
  expect(root.textContent).toContain('Not saved: Scale title changed elsewhere. Press Save again to replace it.'); // F-SCL-8
  expect(document.activeElement).toBe(input(root, 'Scale title'));
  expect(calls.filter(call => call.name === 'api.set-frame')).toHaveLength(0); // F-SCL-8: first press warns about a fresh conflict.
  expect(input(root, 'Purpose').value).toBe('Their purpose');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.set-frame')).toHaveLength(1));
  expect(calls.find(call => call.name === 'api.set-frame')!.args.frame).toMatchObject({ title: 'My backlog', purpose: 'Their purpose' });
});

test('s642_f_scl_8_frame_save_preserves_unsaved_fields_until_explicit_save', async () => {
  const { root, calls, emit, changeFrame } = mount();
  await open(root);
  type(input(root, 'Scale title'), 'My draft');
  changeFrame({ purpose: 'Their newest purpose' }); emit(); emit();
  await vi.waitFor(() => expect(input(root, 'Purpose').value).toBe('Their newest purpose'));
  type(input(root, 'Muted agent voices'), 'agent:local/rating/for:local/triage');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame')).toBe(true));
  expect(calls.find(call => call.name === 'api.set-frame')!.args.frame).toMatchObject({ title: 'My draft', purpose: 'Their newest purpose' });
});

test('s642_f_scl_8_lost_write_says_not_saved_and_preserves_draft', async () => {
  const { root, calls, emit } = mount({ loseSave: true });
  await open(root);
  type(input(root, 'Scale title'), 'My draft');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame')).toBe(true));
  emit(); emit(); emit();
  await vi.waitFor(() => expect(root.textContent).toContain('Not saved: Scale title changed elsewhere. Press Save again to replace it.'));
  expect(input(root, 'Scale title').value).toBe('My draft');
});

test('s637_r1_dimension_fresh_conflict_needs_a_second_press', async () => {
  const { root, calls, changeDim } = mount();
  await open(root);
  type(input(root, 'Name'), 'My impact');
  changeDim({ name: 'Their impact', description: 'Their description' });
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Changed elsewhere to Their impact'));
  expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(0); // F-SCL-3: first press warns about a fresh conflict.
  expect(input(root, 'Description').value).toBe('Their description');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(1));
  expect(calls.find(call => call.name === 'api.set-dim')!.args.dimension).toMatchObject({ name: 'My impact', description: 'Their description' });
});

test('s642_r1_dimension_not_saved_stays_beside_its_field', async () => {
  const { root, changeDim } = mount();
  await open(root);
  type(input(root, 'Name'), 'My impact');
  changeDim({ name: 'Their impact' });
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(input(root, 'Name').closest('label')?.nextElementSibling?.textContent).toContain('Not saved: Name'));
  expect(input(root, 'Name').closest('label')?.textContent).toBe('Name');
  expect(Array.from(root.querySelectorAll('[role="alert"], [role="status"]')).filter(el => el.textContent?.includes('Not saved: Name'))).toHaveLength(1);
  expect(document.activeElement).toBe(input(root, 'Name'));
});

test('s642_r1_lost_dimension_write_preserves_the_typed_name', async () => {
  const { root, calls } = mount({ loseDimSave: true });
  await open(root);
  type(input(root, 'Name'), 'My impact');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-dim')).toBe(true));
  await vi.waitFor(() => expect(input(root, 'Name').closest('label')?.nextElementSibling?.textContent).toContain('Not saved: Name'));
  expect(input(root, 'Name').closest('label')?.textContent).toBe('Name');
  expect(input(root, 'Name').value).toBe('My impact');
});

test('s645_f_scl_3_remote_drop_needs_a_second_press_before_saving_the_edit', async () => {
  const { root, calls, changeDim } = mount();
  await open(root);
  type(input(root, 'Name'), 'My impact');
  changeDim({ dropped: true });
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Not saved: Dimension was dropped elsewhere'));
  expect(calls.some(call => call.name === 'api.set-dim')).toBe(false); // F-SCL-3: first press stores nothing.
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-dim')).toBe(true));
  expect(calls.find(call => call.name === 'api.set-dim')!.args.dimension.dropped).toBe(true);
});

test('s645_r1_f_scl_3_restore_clears_the_remote_drop_warning', async () => {
  const { root, calls, changeDim, emit } = mount();
  await open(root);
  type(input(root, 'Name'), 'My impact');
  changeDim({ dropped: true }); emit();
  await vi.waitFor(() => expect(root.querySelector<HTMLButtonElement>('[data-editor^="dim:"] button:last-child')?.textContent).toBe('Restore'));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Dimension was dropped elsewhere'));
  expect(root.textContent).toContain('stays dropped, or Restore it');
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Restore')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(1));
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll<HTMLButtonElement>('button')).some(button => button.textContent === 'Drop')).toBe(true));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Drop')!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(2)); // F-SCL-3: own Drop needs no stale warning.
});

test('s642_r1_back_waits_while_a_rating_saves', async () => {
  const rate = deferred();
  const { root, calls } = mount({ rate });
  await open(root);
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  history.back();
  await vi.waitFor(() => expect(root.textContent).toContain('Wait for your rating to finish saving'));
  expect(location.search).toContain('scale=s');
  expect(root.querySelector('.scale-heading')).not.toBeNull();
  rate.release();
  await vi.waitFor(() => expect(root.textContent).not.toContain('Saving 1 rating'));
  await vi.waitFor(() => expect(root.textContent).not.toContain('Wait for your rating to finish saving'));
});

test('s642_r2_back_updates_the_address_guard_used_by_forward_during_a_save', async () => {
  const rate = deferred();
  const { root, calls } = mount({ rate });
  await open(root);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')).toBeNull());
  history.back();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  history.forward();
  await vi.waitFor(() => expect(root.textContent).toContain('Wait for your rating to finish saving'));
  expect(location.search).toContain('scale=s');
  rate.release();
});

test('s637_r1_typing_during_own_save_keeps_text_without_a_false_conflict', async () => {
  const save = deferred();
  const { root, calls } = mount({ save });
  await open(root);
  type(input(root, 'Scale title'), 'Saved title');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame')).toBe(true));
  type(input(root, 'Scale title'), 'Still typing');
  save.release();
  await vi.waitFor(() => expect(input(root, 'Scale title').value).toBe('Still typing'));
  expect(root.textContent).not.toContain('Changed elsewhere to Saved title'); // P1.1: our own save is the new draft base.
});

test('s637_r1_cleared_weight_explains_the_error_without_discarding_input', async () => {
  const { root, calls } = mount();
  await open(root);
  const weight = input(root, 'Weight');
  type(weight, '');
  expect(weight.value).toBe('');
  expect(root.textContent).toContain('Weight must be greater than 0. Enter a value before saving.');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(0);
  expect(weight.value).toBe('');
  type(weight, '-1');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(0); // F-SCL-2: a negative weight cannot be stored.
  expect(root.textContent).toContain('Weight must be greater than 0.');
  const newWeight = Array.from(root.querySelectorAll('label')).filter(label => label.textContent?.startsWith('Weight'))[1].querySelector('input')!;
  type(newWeight, '-2');
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Add dimension')!.click();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.set-dim')).toHaveLength(0); // F-SCL-2
});

test('s637_r1_direction_conflict_uses_the_visible_option_label', async () => {
  const { root, emit, changeDim } = mount();
  await open(root);
  const direction = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Direction'))!.querySelector('select')!;
  direction.value = 'factor'; direction.dispatchEvent(new Event('change', { bubbles: true }));
  changeDim({ direction: 'cost' }); emit();
  await vi.waitFor(() => expect(direction.getAttribute('aria-describedby')).toBeTruthy());
  expect(direction.closest('label')?.textContent).toBe('DirectionValueFactorCost');
  expect(document.getElementById(direction.getAttribute('aria-describedby')!)?.textContent).toContain('Changed elsewhere to Cost.'); // P1.2 P1.3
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
