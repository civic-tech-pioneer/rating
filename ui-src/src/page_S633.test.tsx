/** S633 page journeys for design/TECHNICAL.md sections 6 and 8. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); frame.muted = []; });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entry = { id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' };
const rating = (value: number) => ({ id: `a${value}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: value });
function mount(options: { initial?: number; outside?: boolean; unfinished?: boolean; many?: boolean; secondScale?: boolean; shared?: boolean; targetSpace?: string; draft?: boolean; dropped?: boolean; rateGate?: Promise<void>; rateError?: string; getGate?: Promise<void>; inspectGate?: Promise<void>; getError?: { current?: string }; slowCells?: { enabled: boolean; started: number; inFlight: number; max: number }; cellsGate?: { enabled: boolean; promise: Promise<void> }; retractError?: string; loseMute?: boolean } = {}) {
  let value = options.initial ?? 7000;
  let retracted = false;
  let eventHandler: (event: { type: string; function: string; args: { scale: string } }) => void = () => undefined;
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: handler => { eventHandler = handler as typeof eventHandler; }, call: async (name, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }, ...(options.secondScale ? [{ id: 's2', frame: { ...frame, title: 'Second' }, entries: 0, ratings: 0, splits: 0 }] : [])] };
    if (name === 'api.get') { await options.getGate; if (options.getError?.current) return { err: options.getError.current }; return args.scale === 's' || args.scale === 's2' && options.secondScale ? { ok: { id: args.scale, space: options.targetSpace ?? (options.shared ? 'shared:home' : 'default'), creator: 'page', frame: args.scale === 's2' ? { ...frame, title: 'Second' } : frame, dimensions: [{ ...dimension, dropped: options.dropped ?? false }], entries: args.scale === 's' ? [entry] : [], roles: [] } } : { err: 'not_found' }; }
    if (name === 'api.cells') {
      if (options.cellsGate?.enabled) await options.cellsGate.promise;
      const slow = options.slowCells;
      if (slow?.enabled) { slow.started++; slow.inFlight++; slow.max = Math.max(slow.max, slow.inFlight); await new Promise(resolve => setTimeout(resolve, 100)); slow.inFlight--; }
      return { ok: [{ subject: 'item', dimension: 'd', count: retracted ? 0 : 1, mean: retracted ? null : value / 1000 + (slow?.enabled ? slow.started / 10 : 0), spread: 0, split: false, divergence: false, ratings: retracted ? [] : [rating(value), ...(options.many ? Array.from({ length: 1025 }, (_, id) => ({ ...rating(2000), id: `agent-${id}` })) : []), ...(options.outside && !frame.muted.includes('agent:local/rating/for:local/triage') ? [{ ...rating(2000), id: 'agent', voice: 'agent:local/rating/for:local/triage', basis: 'opinion' }] : [])], lens: args.lens, 'decided-by': 'people' }] };
    }
    if (name === 'api.inspect') { await options.inspectGate; return { ok: retracted ? [] : [rating(value), ...(options.draft ? [{ ...rating(2000), id: 'old-draft', state: 'draft', source: 'rating page', seq: null }] : [])] }; }
    if (name === 'api.rate-as') { await options.rateGate; if (options.rateError) return { err: options.rateError }; value = args.value.milli; retracted = false; return { ok: 'new' }; }
    if (name === 'api.retract') { if (options.retractError) return { err: options.retractError }; retracted = true; return { ok: null }; }
    if (name === 'api.attributions') return { ok: options.outside ? [{ id: 'agent', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }] : [] };
    if (name === 'api.set-frame') { if (!options.loseMute) frame.muted = args.frame.muted; return { ok: null }; }
    if (name === 'api.worklist') return { ok: options.unfinished && args.taker === 'self' ? [{ subject: 'item', dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null }] : [] };
    if (name === 'api.agent-judges' || name === 'api.scores') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => eventHandler({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}
async function openCell(root: HTMLElement) {
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-row')).not.toBeNull());
}
test('ac1_f_rat_1_re_rate_keeps_a_new_note_after_multiple_change_events', async () => {
  const { root, calls, emit } = mount();
  await openCell(root);
  expect(root.textContent).toContain('Your rating: 7'); // F-RAT-1
  (root.querySelector('.inspect-rate button[data-digit="4"]') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.value.milli === 4000)).toBe(true)); // F-AGT-6
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.'));
  emit(); emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.textContent).toContain('Counts now.'); // F-RAT-1: the note follows the action through change events
  expect(root.textContent).toContain('Your rating: 4');
});
test('s642_f_rat_1_note_and_typed_number_survive_events_on_both_sides_of_reply', async () => {
  let release!: () => void;
  const rateGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls, emit } = mount({ rateGate });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  emit(); emit(); // F-RAT-1: changes can precede the action reply.
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '3'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Your rating: 4'));
  emit(); emit(); // F-RAT-1: changes can also follow the action reply.
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!.value).toBe('3');
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="6"]')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.'));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.textContent).toContain('Counts now.');
});
test('ac2_f_api_1_link_opens_and_focuses_a_cell_without_showing_hidden_scores', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const { root, calls } = mount({ unfinished: true });
  await vi.waitFor(() => expect(root.querySelector('.linked-cell')).not.toBeNull()); // F-API-1
  expect(document.activeElement).toBe(root.querySelector('.linked-cell'));
  expect(root.querySelector('.hidden-score')).not.toBeNull(); // F-RAT-3
  expect(root.textContent).not.toContain('People ↔ agents');
  expect(calls.some(call => call.name === 'api.attributions')).toBe(true);
  expect(calls.some(call => call.name === 'api.agent-judges')).toBe(true);
});
test('ac3_f_rat_1_typed_inspection_number_survives_refresh_and_opinion_mod_can_be_muted', async () => {
  const { root, calls, emit } = mount({ outside: true });
  await openCell(root);
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '3'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!.value).toBe('3'); // F-RAT-1
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')).not.toBeNull());
  const title = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Scale title'))!.querySelector('input')!;
  title.value = 'Draft title'; title.dispatchEvent(new Event('input', { bubbles: true }));
  emit(); emit();
  root.querySelector<HTMLButtonElement>('.mute-opinion-mod')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame' && call.args.frame.muted.includes('agent:local/rating/for:local/triage'))).toBe(true)); // F-AGT-2
  expect(calls.find(call => call.name === 'api.set-frame')!.args.frame.title).toBe('Backlog'); // F-PAG-2: mute changes no editor field.
  expect(title.value).toBe('Draft title'); // F-SCL-8: draft survives the mute refresh.
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')?.textContent).toContain('Unmute'));
});
test('ac4_f_api_1_invalid_link_has_one_neutral_line', async () => {
  history.replaceState(null, '', '/?space=default&scale=missing&entry=item');
  const { root } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('That rating link cannot be opened here.')); // F-API-1
  expect(root.textContent).not.toContain('not_found');
});
test('ac4_f_rat_3_hidden_scores_do_not_name_an_opinion_mod', async () => {
  const { root } = mount({ outside: true, unfinished: true });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.agent-judges')).not.toBeNull());
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.hidden-score')).not.toBeNull());
  expect(root.querySelector('.mute-opinion-mod')).toBeNull(); // F-RAT-3: another voice is hidden until scores open
});
test('ac5_f_api_1_page_sends_large_attribution_request_once', async () => {
  const { root, calls } = mount({ many: true });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.attributions').length).toBeGreaterThan(0));
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(1); // F-API-1: C2 owns chunking, page sends one request
});
test('ac6_f_rat_1_events_on_both_sides_of_the_reply_keep_the_later_note_and_typed_number', async () => {
  let release!: () => void;
  const rateGate = new Promise<void>(resolve => { release = resolve; });
  const { root, emit } = mount({ rateGate });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.'));
  emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.textContent).toContain('Counts now.'); // F-AGT-6
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.textContent).toContain('Your rating: 4');
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!.value).toBe('6'); // F-RAT-1
});
test('ac7_f_agt_2_switching_scales_clears_the_agent_mod_field', async () => {
  const { root } = mount({ secondScale: true });
  await vi.waitFor(() => expect(root.textContent).toContain('Second'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog ·'))!.click();
  await vi.waitFor(() => expect(root.querySelector('[aria-label="Agent mod"]')).not.toBeNull());
  const field = root.querySelector<HTMLInputElement>('[aria-label="Agent mod"]')!;
  field.value = 'local/triage'; field.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Second ·'))!.click();
  await vi.waitFor(() => expect(root.querySelector<HTMLInputElement>('[aria-label="Agent mod"]')?.value).toBe('')); // F-AGT-2
});
test('d0_1_an_event_during_a_click_cannot_cancel_opening_the_scale', async () => {
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls, emit } = mount({ getGate });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
  emit();
  await new Promise(resolve => setTimeout(resolve, 5));
  release();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull()); // F-API-1: the clicked scale opens
});
test('d0_1_an_event_during_a_link_cannot_turn_a_good_link_into_an_error', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls, emit } = mount({ getGate, unfinished: true });
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
  emit();
  await new Promise(resolve => setTimeout(resolve, 5));
  release();
  await vi.waitFor(() => expect(root.querySelector('.linked-cell')).not.toBeNull()); // F-API-1
  expect(root.textContent).not.toContain('That rating link cannot be opened here.');
});
test('d0_1_ten_events_faster_than_a_read_still_land_and_coalesce', async () => {
  const slowCells = { enabled: false, started: 0, inFlight: 0, max: 0 };
  const { root, emit } = mount({ slowCells });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')?.textContent).toContain('7.00'));
  slowCells.enabled = true;
  for (let index = 0; index < 10; index++) {
    emit();
    await new Promise(resolve => setTimeout(resolve, 30));
    if (index === 5) expect(root.querySelector('.cell button')?.textContent).not.toContain('7.00'); // F-API-1: a read lands before events stop
  }
  await vi.waitFor(() => expect(slowCells.inFlight).toBe(0));
  expect(slowCells.max).toBe(1); // one active read, at most one waiting
  expect(slowCells.started).toBeLessThan(10);
});
test('d0_2_retracts_a_local_self_rating_and_keeps_taken_back_through_events', async () => {
  const { root, calls, emit } = mount();
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.retract' && call.args.subject === 'item')).toBe(true)); // F-RAT-6
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(root.textContent).toContain('Taken back.');
  expect(root.textContent).toContain('Your rating: none');
  expect(document.activeElement).toBe(root.querySelector('.inspect-rate input[type="range"]'));
});
test('s645_r1b_f_rat_6_retract_waits_for_a_queued_rating_of_the_same_cell', async () => {
  let releaseRate!: () => void;
  const rateGate = new Promise<void>(resolve => { releaseRate = resolve; });
  const { root, calls } = mount({ rateGate });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as')).toBe(true));
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="5"]')!.click(); // This rating still waits in the queue.
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  expect(calls.some(call => call.name === 'api.retract')).toBe(false); // F-RAT-6: Retract waits behind the rating.
  releaseRate();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.retract')).toBe(true));
  expect(calls.filter(call => call.name === 'api.rate-as' || call.name === 'api.retract').map(call =>
    call.name === 'api.retract' ? 'retract' : call.args.value.milli)).toEqual([4000, 5000, 'retract']);
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  expect(root.textContent).toContain('Your rating: none');
});
test('d0_2_retract_refusal_keeps_the_rating_and_names_self_consent', async () => {
  const { root } = mount({ retractError: 'self_state_not_granted' });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.retract-own')!.focus();
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Rating was refused when stating as you'));
  expect(root.textContent).toContain('Your rating: 7'); // F-RAT-6: refusal changes nothing
  expect(root.querySelector('.inspect-rate [role="alert"]')?.textContent).toContain('then take it back again.');
});
test('d0_2_shared_inspection_keeps_the_attitudes_link', async () => {
  const { root, calls } = mount({ shared: true });
  await openCell(root);
  expect(root.querySelector('.retract-own')).toBeNull();
  expect(root.querySelector<HTMLAnchorElement>('.retract-link')?.href).toContain('attitudes');
  expect(calls.some(call => call.name === 'api.retract')).toBe(false);
});
test('d0_2_current_button_is_pressed_and_a_later_choice_survives_an_earlier_reply', async () => {
  let release!: () => void;
  const rateGate = new Promise<void>(resolve => { release = resolve; });
  const { root } = mount({ rateGate });
  await openCell(root);
  expect(root.querySelector('.inspect-rate button[data-digit="7"]')?.getAttribute('aria-pressed')).toBe('true');
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Your rating: 4'));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!.value).toBe('6'); // F-RAT-1
  expect(root.querySelector('.inspect-rate button[data-digit="4"]')?.getAttribute('aria-pressed')).toBe('true');
});

test('r1_entry_only_link_focuses_its_row', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item');
  const { root } = mount({ unfinished: true });
  await vi.waitFor(() => expect(root.querySelector('.linked-entry')).not.toBeNull());
  expect(document.activeElement).toBe(root.querySelector('.linked-entry'));
  expect(root.querySelector('.inspect-rate')).toBeNull();
});

test.each([
  ['another space', '/?space=default&scale=s&entry=item&dimension=d', { targetSpace: 'other' }],
  ['missing entry', '/?space=default&scale=s&entry=missing&dimension=d', {}],
  ['dropped dimension', '/?space=default&scale=s&entry=item&dimension=d', { dropped: true }],
  ['dimension without entry', '/?space=default&scale=s&dimension=d', {}],
])('r1_invalid_link_%s_stays_neutral_and_clears_its_target', async (_label, address, options) => {
  history.replaceState(null, '', address);
  const { root } = mount(options);
  await vi.waitFor(() => expect(root.textContent).toContain('That rating link cannot be opened here.'));
  await vi.waitFor(() => expect(root.textContent).toContain('Your scales'));
  expect(root.querySelector('.retry-link')).toBeNull();
  expect(new URL(location.href).searchParams.has('scale')).toBe(false);
});

test('r1_temporary_link_failure_shows_retry_and_keeps_the_address', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const getError = { current: 'state_unavailable' };
  const { root } = mount({ getError });
  await vi.waitFor(() => expect(root.querySelector('.retry-link')).not.toBeNull());
  expect(root.textContent).toContain('could not be read just now');
  expect(root.textContent).not.toContain('That rating link cannot be opened here.');
  expect(new URL(location.href).searchParams.get('scale')).toBe('s');
  getError.current = '';
  root.querySelector<HTMLButtonElement>('.retry-link')!.click();
  await vi.waitFor(() => expect(root.querySelector('.linked-cell')).not.toBeNull());
  expect(root.querySelector('.retry-link')).toBeNull();
});

test('r2_try_again_goes_away_after_navigation', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const { root } = mount({ getError: { current: 'state_unavailable' } });
  await vi.waitFor(() => expect(root.querySelector('.retry-link')).not.toBeNull());
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scales')!.click();
  expect(root.querySelector('.retry-link')).toBeNull();
  expect(new URL(location.href).searchParams.has('scale')).toBe(false);
});

test('r2_failed_link_reply_does_not_undo_a_later_scale_click', async () => {
  history.replaceState(null, '', '/?space=default&scale=missing&entry=item');
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ secondScale: true, getGate });
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get' && call.args.scale === 'missing')).toBe(true));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Second ·'))!.click();
  release();
  await vi.waitFor(() => expect(root.querySelector('h2')?.textContent).toBe('Second'));
  expect(root.textContent).not.toContain('That rating link cannot be opened here.');
});

test('r1_address_follows_inspect_close_and_all_scales_and_focus_returns', async () => {
  const { root } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  expect(new URL(location.href).searchParams.get('scale')).toBe('s');
  const cell = root.querySelector<HTMLButtonElement>('.cell button')!;
  cell.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate')).not.toBeNull());
  expect(new URL(location.href).searchParams.get('entry')).toBe('item');
  expect(new URL(location.href).searchParams.get('dimension')).toBe('d');
  expect(document.activeElement).toBe(root.querySelector('.inspect-rate input[type="range"]'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Close')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(cell));
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  expect(new URL(location.href).searchParams.has('scale')).toBe(false);
});

test('s642_r1_cell_open_and_close_replace_the_scale_address', async () => {
  const { root } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  const afterScale = history.length;
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(location.search).toContain('entry=item'));
  expect(history.length).toBe(afterScale);
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Close')!.click();
  expect(history.length).toBe(afterScale);
  expect(location.search).not.toContain('entry=');
});

test('s642_r1_back_to_a_scale_address_closes_its_inspection', async () => {
  const { root } = mount();
  await openCell(root);
  expect(root.querySelector('.inspection')).not.toBeNull();
  history.replaceState(null, '', '/?space=default&scale=s');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await vi.waitFor(() => expect(root.querySelector('.inspection')).toBeNull());
  expect(root.querySelector('.linked-cell')).toBeNull();
  expect(root.querySelector('.scale-heading')).not.toBeNull();
});

test('s642_r2_escape_closes_inspection_and_replaces_its_address', async () => {
  const { root } = mount();
  await openCell(root);
  expect(location.search).toContain('entry=item');
  const historyLength = history.length;
  root.querySelector<HTMLInputElement>('.inspection input[type="range"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await vi.waitFor(() => expect(root.querySelector('.inspection')).toBeNull());
  expect(location.search).not.toContain('entry=');
  expect(location.search).not.toContain('dimension=');
  expect(history.length).toBe(historyLength);
});

test('r1_latest_scale_request_wins_a_waiting_refresh', async () => {
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root } = mount({ secondScale: true, getGate });
  await vi.waitFor(() => expect(root.textContent).toContain('Second'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog ·'))!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Second ·'))!.click();
  release();
  await vi.waitFor(() => expect(root.querySelector('h2')?.textContent).toBe('Second'));
});

test('r2_waiting_read_follows_the_last_scale_click', async () => {
  let release!: () => void;
  const cellsGate = { enabled: false, promise: new Promise<void>(resolve => { release = resolve; }) };
  const { root, calls, emit } = mount({ secondScale: true, cellsGate });
  await vi.waitFor(() => expect(root.textContent).toContain('Second'));
  const backlog = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog ·'))!;
  backlog.click();
  await vi.waitFor(() => expect(root.querySelector('h2')?.textContent).toBe('Backlog'));
  cellsGate.enabled = true;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBe(2));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Second ·'))!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog ·'))!.click();
  cellsGate.enabled = false;
  release();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBe(3));
  await vi.waitFor(() => expect(root.querySelector('h2')?.textContent).toBe('Backlog'));
  expect(calls.filter(call => call.name === 'api.get').at(-1)?.args.scale).toBe('s');
});

test('r2_hide_scores_stays_hidden_across_event_reads_until_show_or_another_scale', async () => {
  const { root, calls, emit } = mount({ secondScale: true });
  await vi.waitFor(() => expect(root.textContent).toContain('Backlog ·'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog ·'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Hide scores')!.click();
  const before = calls.filter(call => call.name === 'api.cells').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(before));
  await new Promise(resolve => setTimeout(resolve, 30));
  await vi.waitFor(() => expect(root.querySelector('.hidden-score')).not.toBeNull());
  expect(root.querySelector('.score')).toBeNull();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')!.click();
  expect(root.querySelector('.score')).not.toBeNull();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Second ·'))!.click();
  await vi.waitFor(() => expect(root.querySelector('h2')?.textContent).toBe('Second'));
});

test('r2_waiting_lens_read_stays_unmarked_when_an_event_joins_it', async () => {
  const slowCells = { enabled: false, started: 0, inFlight: 0, max: 0 };
  const { root, emit } = mount({ slowCells });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  slowCells.enabled = true;
  emit();
  await vi.waitFor(() => expect(slowCells.inFlight).toBe(1));
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people'; voices.dispatchEvent(new Event('change', { bubbles: true }));
  emit();
  await vi.waitFor(() => expect(slowCells.started).toBe(2));
  await vi.waitFor(() => expect(slowCells.inFlight).toBe(0));
  await vi.waitFor(() => expect(root.querySelector('.cell button')?.textContent).toContain('7.20'));
  expect(root.querySelector('.changed')).toBeNull();
});

test('r2_modifier_digit_does_not_rate', async () => {
  const { root, calls } = mount({ unfinished: true });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const)
    root.querySelector('.cell button')!.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true, [modifier]: true }));
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(calls.some(call => call.name === 'api.rate-as')).toBe(false);
});

test('r2_retract_shows_a_choice_prompt_and_a_muted_mod_stays_available_to_unmute', async () => {
  const { root } = mount({ outside: true });
  await openCell(root);
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.mute-opinion-mod')!.click();
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')?.textContent).toContain('Unmute'));
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  expect(root.querySelector('.chosen-rating')?.textContent).toBe('Choose a rating');
});

test('s642_r1_stopped_mute_names_its_button_and_leaves_no_editor_draft', async () => {
  const { root, emit } = mount({ outside: true, loseMute: true });
  await openCell(root);
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.mute-opinion-mod')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Not saved: Muted agent voices changed elsewhere. Press Mute agent'));
  expect(root.querySelector('.mute-opinion-mod')?.textContent).toContain('Mute agent');
  expect(root.querySelector('.save-hint')).toBeNull();
  expect(Array.from(root.querySelectorAll('[role="alert"], [role="status"]')).filter(el => el.textContent?.includes('Not saved: Muted agent voices'))).toHaveLength(1);
  frame.muted = ['agent:local/rating/for:local/other']; emit();
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Muted agent voices'))?.querySelector('input')?.value).toContain('local/other'));
  expect(root.textContent).not.toContain('Changed elsewhere to agent:local/rating/for:local/other');
});

test('s642_r2_mute_label_reads_the_stored_frame_not_a_typed_draft', async () => {
  const { root } = mount({ outside: true });
  await openCell(root);
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')).not.toBeNull());
  const muted = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Muted agent voices'))!.querySelector('input')!;
  muted.value = 'agent:local/rating/for:local/triage'; muted.dispatchEvent(new Event('input', { bubbles: true }));
  expect(root.querySelector('.mute-opinion-mod')?.textContent).toContain('Mute agent');
  root.querySelector<HTMLButtonElement>('.mute-opinion-mod')!.click();
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')?.textContent).toContain('Unmute agent'));
});

test('r1_local_refusal_is_at_the_control_and_retract_resets_an_unsaved_choice', async () => {
  const { root } = mount({ retractError: 'self_state_not_granted' });
  await openCell(root);
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '3'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  expect(root.querySelector('.inspect-rate .unsaved')?.textContent).toBe('not saved');
  root.querySelector<HTMLButtonElement>('.retract-own')!.focus();
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate [role="alert"]')?.textContent).toContain('Rating was refused when stating as you'));
  expect(document.activeElement).toBe(root.querySelector('.retract-own'));
});

test('r1_successful_retract_resets_a_typed_unsaved_choice', async () => {
  const { root } = mount();
  await openCell(root);
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '3'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Taken back.'));
  expect(slider.value).toBe('5');
  expect(root.querySelector('.inspect-rate .unsaved')).toBeNull();
  expect(document.activeElement).toBe(slider);
});

test('r1_open_scale_space_owns_the_address_and_attitudes_link', async () => {
  const { root } = mount({ draft: true });
  await openCell(root);
  const field = root.querySelector<HTMLInputElement>('.controls input')!;
  field.value = 'typed-other'; field.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Close')!.click();
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate')).not.toBeNull());
  expect(new URL(location.href).searchParams.get('space')).toBe('default');
  const link = Array.from(root.querySelectorAll<HTMLAnchorElement>('.inspection a')).find(a => a.textContent === 'Confirm drafts on Attitudes');
  expect(link).toBeDefined();
  expect(new URL(link!.href).searchParams.get('space')).toBe('default');
  expect(new URL(link!.href).hash).toBe('#drafts');
});

test('r1_saving_sign_stays_until_the_new_inspection_value_shows', async () => {
  let release!: () => void;
  const rateGate = new Promise<void>(resolve => { release = resolve; });
  const { root } = mount({ rateGate });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  expect(root.querySelector('.inspect-rate .saving')?.textContent).toBe('Saving…');
  expect(root.textContent).toContain('Your rating: 7');
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Your rating: 4'));
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate .saving')).toBeNull());
});

test('r1_refused_inspection_re_rate_explains_consent_at_the_control', async () => {
  const { root } = mount({ rateError: 'self_state_not_granted' });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspect-rate [role="alert"]')?.textContent).toContain('Rating was refused when stating as you'));
  expect(root.querySelector('main > [role="alert"]')).toBeNull();
  expect(root.textContent).toContain('Your rating: 7');
});

test('r1_linked_inspection_reads_annotations_and_ignores_a_stale_reply', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  let release!: () => void;
  const inspectGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ inspectGate });
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.inspect')).toBe(true));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scales')!.click();
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Your scales'));
  expect(root.querySelector('.inspect-rate')).toBeNull();
});

test('r2_cell_inspection_reply_cannot_reopen_after_navigation_back_to_same_scale', async () => {
  let release!: () => void;
  const inspectGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ inspectGate });
  await vi.waitFor(() => expect(root.textContent).toContain('1 entry'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.cell button')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.inspect')).toBe(true));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.attributions').length).toBeGreaterThanOrEqual(2));
  const attributionsBefore = calls.filter(call => call.name === 'api.attributions').length;
  release();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.attributions').length).toBe(attributionsBefore);
  expect(root.querySelector('.inspection')).toBeNull();
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
});

test('r2_linked_inspection_reply_cannot_reopen_after_navigation_back_to_same_scale', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  let release!: () => void;
  const inspectGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ inspectGate });
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.inspect')).toBe(true));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'All scales')!.click();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.cell button')).not.toBeNull());
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.attributions').length).toBeGreaterThanOrEqual(2));
  const attributionsBefore = calls.filter(call => call.name === 'api.attributions').length;
  release();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(calls.filter(call => call.name === 'api.attributions').length).toBe(attributionsBefore);
  expect(root.querySelector('.inspection')).toBeNull();
  expect(new URL(location.href).searchParams.has('entry')).toBe(false);
});
