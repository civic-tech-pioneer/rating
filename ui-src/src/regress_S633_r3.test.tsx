/** S633 r3 user-sim red: another rater's event re-renders a focused worklist or matrix button, and the next digit rates the panel's cell instead (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entries = ['first', 'meant'].map(subject => ({ id: `e-${subject}`, subject, title: subject, body: '', link: null, origin: 'page' }));
const own = (subject: string, value: number) => ({ id: `own-${subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 });

function mount() {
  const present = entries.map(entry => ({ ...entry }));
  const rated = new Map<string, number>();
  const calls: { name: string; args: any }[] = [];
  let onEvent: (event: unknown) => void = () => undefined;
  // Like the real channel, every reply is fresh JSON: no object is shared between two reads.
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: present.length, ratings: rated.size, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ ...dimension }], entries: present.map(entry => ({ ...entry })), roles: [] } };
    if (name === 'api.cells') return { ok: present.map(entry => ({ subject: entry.subject, dimension: 'd', count: rated.has(entry.subject) ? 1 : 0, mean: rated.has(entry.subject) ? rated.get(entry.subject)! / 1000 : null, spread: 0, split: false, divergence: false, ratings: rated.has(entry.subject) ? [own(entry.subject, rated.get(entry.subject)!)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.inspect') return { ok: rated.has(args.subject) ? [own(args.subject, rated.get(args.subject)!)] : [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? present.filter(entry => !rated.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.rate-as') { rated.set(args.subject, args.value.milli); return { ok: 'new' }; }
    if (name === 'api.retract') { rated.delete(args.subject); return { ok: null }; }
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }), remove: (subject: string) => { present.splice(present.findIndex(entry => entry.subject === subject), 1); }, add: (subject: string) => { present.push({ ...entries[0], id: `e-${subject}`, subject, title: subject }); } };
}

test.each(['worklist button', 'matrix cell'])('regress_S633_digit_after_other_raters_read_rates_the_focused_cell (%s)', async where => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  const target = () => where === 'worklist button'
    ? root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="meant"]')!
    : root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button[data-dimension="d"]')!;
  const focusedControl = target();
  focusedControl.focus();
  expect(document.activeElement).toBe(focusedControl);
  const reads = calls.filter(call => call.name === 'api.cells').length;
  emit(); // another rater rated somewhere: scores-changed, the page reads again
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(reads));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(document.activeElement).toBe(focusedControl);
  // The person did not move; the browser sends the key to whatever has focus now.
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // F-RAT-1: the person's focus was on "meant"; the press must not store a rating on "first".
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).toEqual(['meant']);
});

test('regress_S633_removed_focused_row_blocks_body_digit_until_next_action', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, emit, remove } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  const target = root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button')!;
  target.focus();
  expect(document.activeElement).toBe(target);
  remove('meant'); emit();
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="meant"]')).toBeNull());
  expect(document.activeElement).toBe(document.body);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
  root.querySelector<HTMLElement>('.rate-panel')!.focus();
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'first')).toBe(true));
});

test('r3_new_work_after_finishing_by_keyboard_is_offered', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, emit, add } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  for (const subject of ['first', 'meant']) {
    const panel = root.querySelector('.rate-panel')!;
    (panel as HTMLElement).focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
    await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent ?? '').not.toContain(`Rate ${subject}`));
  }
  expect(root.querySelector('.rate-panel')).toBeNull();
  add('new'); emit();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate new'));
});

test('r3_retracted_cell_is_offered_again_after_finishing', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  for (let count = 0; count < 2; count++) {
    const panel = root.querySelector<HTMLElement>('.rate-panel')!;
    panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
    await vi.waitFor(() => expect(root.querySelectorAll('.work-panel button[data-subject]').length).toBe(1 - count));
  }
  root.querySelector<HTMLButtonElement>('tr[data-subject="first"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
});

test('r3_close_returns_focus_to_the_same_cell_after_a_read', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const cell = root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button')!;
  cell.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  const before = calls.filter(call => call.name === 'api.cells').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(before));
  await new Promise(resolve => setTimeout(resolve, 20));
  Array.from(root.querySelectorAll<HTMLButtonElement>('.inspection button')).find(button => button.textContent === 'Close')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(cell));
});

test('r3_clicking_inspection_text_then_a_digit_rates_that_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLElement>('.inspection h3')!.click();
  expect(document.activeElement).toBe(root.querySelector('.inspection'));
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'meant')).toBe(true));
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('first');
});

test('r3_focused_rate_panel_rates_its_cell_even_with_an_inspection_open', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  const slider = root.querySelector<HTMLInputElement>('.rate-panel input[type="range"]')!;
  slider.focus();
  slider.dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'first')).toBe(true));
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('meant');
});
