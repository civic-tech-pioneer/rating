/** D2.1: refresh keeps the person's picked cell until they rate it or it disappears. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'little', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entries = ['look', 'open', 'next'].map(subject => ({ id: `e-${subject}`, subject, title: subject, body: '', link: null, origin: 'page' }));
const own = (subject: string, value: number) => ({ id: `own-${subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 });

function mount() {
  const present = [...entries];
  const rated = new Map([['look', 7000]]);
  const calls: { name: string; args: any }[] = [];
  let onEvent: (event: unknown) => void = () => undefined;
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: present.length, ratings: rated.size, splits: 1 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: present, roles: [] } };
    if (name === 'api.cells') return { ok: present.map(entry => ({ subject: entry.subject, dimension: 'd', count: rated.has(entry.subject) ? 1 : 0, mean: rated.has(entry.subject) ? rated.get(entry.subject)! / 1000 : null, spread: 0, split: entry.subject === 'look', divergence: false, ratings: rated.has(entry.subject) ? [own(entry.subject, rated.get(entry.subject)!)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.inspect') return { ok: rated.has(args.subject) ? [own(args.subject, rated.get(args.subject)!)] : [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self'
      ? present.filter(entry => !rated.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null }))
      : [{ subject: 'look', dimension: 'd', need: 'second-look', reason: 'split', priority: 2, lens: args.lens, 'decided-by': null }] };
    if (name === 'api.rate-as') { rated.set(args.subject, args.value.milli); return { ok: 'new' }; }
    if (name === 'api.remove') { present.splice(present.findIndex(entry => entry.subject === args.subjects[0]), 1); return { ok: null }; }
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}

const panel = (root: HTMLElement) => root.querySelector('.rate-panel')?.textContent ?? '';
async function open(root: HTMLElement) {
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('3 entries'))!.click();
  await vi.waitFor(() => expect(panel(root)).toContain('Rate open'));
}
async function showSecondLook(root: HTMLElement) {
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show scores')!.click();
  await vi.waitFor(() => expect(root.querySelector('.work-panel button[data-subject="look"]')).not.toBeNull());
}

test('d2_1_picked_second_look_survives_three_events_and_digit_rates_it', async () => {
  const { root, calls, emit } = mount();
  await open(root);
  await showSecondLook(root);
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="look"]')!.click();
  expect(panel(root)).toContain('Rate look');
  for (let count = 0; count < 3; count++) {
    emit();
    await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBe(count + 2));
    await vi.waitFor(() => expect(panel(root)).toContain('Rate look'));
  }
  Array.from(root.querySelectorAll<HTMLButtonElement>('.rate-panel button')).find(button => button.textContent === '4')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'look' && call.args.value.milli === 4000)).toBe(true));
});

test('d2_1_rating_the_panel_cell_from_inspection_moves_to_next_open_cell', async () => {
  const { root, calls } = mount();
  await open(root);
  root.querySelector<HTMLButtonElement>('tr[data-subject="open"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.rate-as' && call.args.subject === 'open')).toBe(true));
  await vi.waitFor(() => expect(panel(root)).toContain('Rate next'));
});

test('d2_1_removed_picked_entry_clears_panel_without_choosing_another', async () => {
  const { root, calls, emit } = mount();
  await open(root);
  await showSecondLook(root);
  root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="look"]')!.click();
  expect(panel(root)).toContain('Rate look');
  root.querySelector<HTMLButtonElement>('tr[data-subject="look"] td:first-child button')!.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.remove')).toBe(true));
  await vi.waitFor(() => expect(root.querySelector('tr[data-subject="look"]')).toBeNull());
  expect(root.querySelector('.rate-panel')).toBeNull();
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBe(3));
  expect(root.querySelector('.rate-panel')).toBeNull();
});
