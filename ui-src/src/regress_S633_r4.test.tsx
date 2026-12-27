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

function mount() {
  const present = subjects.map(subject => ({ id: `e-${subject}`, subject, title: subject, body: '', link: null, origin: 'page' }));
  let places = ['first', 'meant', 'third'];
  const calls: { name: string; args: any }[] = [];
  let onEvent: (event: unknown) => void = () => undefined;
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: present.length, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ ...dimension }], entries: present.map(entry => ({ ...entry })), roles: [] } };
    if (name === 'api.cells') return { ok: present.map(entry => ({ subject: entry.subject, dimension: 'd', count: 1, mean: 5, spread: 0, split: false, divergence: false, ratings: [], lens: args.lens, 'decided-by': 'agents' })) };
    if (name === 'api.scores') return { ok: present.map(entry => ({ subject: entry.subject, score: 5, 'override-value': null, place: places.indexOf(entry.subject) + 1, value: 5, factor: null, cost: null, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens })) };
    if (name === 'api.attributions' || name === 'api.agent-judges' || name === 'api.inspect') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? present.map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.rate-as') return { ok: 'new' };
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, reorder: (next: string[]) => { places = next; }, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}

test('regress_S633_reorder_by_other_raters_then_digit_rates_no_other_cell', async () => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, reorder, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  [...root.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Show scores')!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button[data-dimension="d"]')!.focus();
  reorder(['meant', 'third', 'first']); // outside raters moved "meant" to the top
  const reads = calls.filter(call => call.name === 'api.scores').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.scores').length).toBeGreaterThan(reads));
  await vi.waitFor(() => expect(root.querySelector('tbody tr[data-subject]')?.getAttribute('data-subject')).toBe('meant'));
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // Focus was on "meant"; the panel shows "first". A press may rate "meant" or nothing, never "first".
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('first');
});
