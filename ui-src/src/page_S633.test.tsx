/** S633 page journeys for design/TECHNICAL.md sections 6 and 8. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entry = { id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' };
const rating = (value: number) => ({ id: `a${value}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: value });
function mount(options: { initial?: number; outside?: boolean; unfinished?: boolean; many?: boolean; secondScale?: boolean; shared?: boolean; rateGate?: Promise<void>; getGate?: Promise<void>; slowCells?: { enabled: boolean; started: number; inFlight: number; max: number }; retractError?: string } = {}) {
  let value = options.initial ?? 7000;
  let retracted = false;
  let eventHandler: (event: { type: string; function: string; args: { scale: string } }) => void = () => undefined;
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: handler => { eventHandler = handler as typeof eventHandler; }, call: async (name, args: any) => {
    calls.push({ name, args });
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: 1, splits: 0 }, ...(options.secondScale ? [{ id: 's2', frame: { ...frame, title: 'Second' }, entries: 0, ratings: 0, splits: 0 }] : [])] };
    if (name === 'api.get') { await options.getGate; return args.scale === 's' || args.scale === 's2' && options.secondScale ? { ok: { id: args.scale, space: options.shared ? 'shared:home' : 'default', creator: 'page', frame, dimensions: [dimension], entries: args.scale === 's' ? [entry] : [], roles: [] } } : { err: 'not_found' }; }
    if (name === 'api.cells') {
      const slow = options.slowCells;
      if (slow?.enabled) { slow.started++; slow.inFlight++; slow.max = Math.max(slow.max, slow.inFlight); await new Promise(resolve => setTimeout(resolve, 260)); slow.inFlight--; }
      return { ok: [{ subject: 'item', dimension: 'd', count: retracted ? 0 : 1, mean: retracted ? null : value / 1000 + (slow?.enabled ? slow.started / 10 : 0), spread: 0, split: false, divergence: false, ratings: retracted ? [] : [rating(value), ...(options.many ? Array.from({ length: 1025 }, (_, id) => ({ ...rating(2000), id: `agent-${id}` })) : []), ...(options.outside ? [{ ...rating(2000), id: 'agent', voice: 'agent:local/rating/for:local/triage', basis: 'opinion' }] : [])], lens: args.lens, 'decided-by': 'people' }] };
    }
    if (name === 'api.inspect') return { ok: retracted ? [] : [rating(value)] };
    if (name === 'api.rate-as') { await options.rateGate; value = args.value.milli; retracted = false; return { ok: 'new' }; }
    if (name === 'api.retract') { if (options.retractError) return { err: options.retractError }; retracted = true; return { ok: null }; }
    if (name === 'api.attributions') return { ok: options.outside ? [{ id: 'agent', 'stated-by': 'local/rating', 'named-mod': 'local/triage' }] : [] };
    if (name === 'api.set-frame') { frame.muted = args.frame.muted; return { ok: null }; }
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
  await new Promise(resolve => setTimeout(resolve, 180));
  expect(root.textContent).toContain('Counts now.'); // F-RAT-1: the note follows the action through change events
  expect(root.textContent).toContain('Your rating: 4');
});
test('ac2_f_api_1_link_opens_and_focuses_a_cell_without_showing_hidden_scores', async () => {
  history.replaceState(null, '', '/?space=default&scale=s&entry=item&dimension=d');
  const { root } = mount({ unfinished: true });
  await vi.waitFor(() => expect(root.querySelector('.linked-cell')).not.toBeNull()); // F-API-1
  expect(document.activeElement).toBe(root.querySelector('.linked-cell'));
  expect(root.querySelector('.hidden-score')).not.toBeNull(); // F-RAT-3
  expect(root.textContent).not.toContain('People ↔ agents');
});
test('ac3_f_rat_1_typed_inspection_number_survives_refresh_and_opinion_mod_can_be_muted', async () => {
  const { root, calls, emit } = mount({ outside: true });
  await openCell(root);
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '3'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 180));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!.value).toBe('3'); // F-RAT-1
  const details = root.querySelector<HTMLDetailsElement>('.agent-judges')!;
  details.open = true; details.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(root.querySelector('.mute-opinion-mod')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.mute-opinion-mod')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.set-frame' && call.args.frame.muted.includes('agent:local/rating/for:local/triage'))).toBe(true)); // F-AGT-2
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
  await new Promise(resolve => setTimeout(resolve, 140));
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Counts now.'));
  emit();
  await new Promise(resolve => setTimeout(resolve, 140));
  expect(root.textContent).toContain('Counts now.'); // F-AGT-6
  const slider = root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')!;
  slider.value = '6'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  emit(); emit();
  await new Promise(resolve => setTimeout(resolve, 180));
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
  await new Promise(resolve => setTimeout(resolve, 145));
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
  await new Promise(resolve => setTimeout(resolve, 145));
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
    await new Promise(resolve => setTimeout(resolve, 140));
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
  await new Promise(resolve => setTimeout(resolve, 160));
  expect(root.textContent).toContain('Taken back.');
  expect(root.textContent).toContain('Your rating: none');
});
test('d0_2_retract_refusal_keeps_the_rating_and_names_self_consent', async () => {
  const { root } = mount({ retractError: 'self_state_not_granted' });
  await openCell(root);
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Rating cannot state as you'));
  expect(root.textContent).toContain('Your rating: 7'); // F-RAT-6: refusal changes nothing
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
