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
  const rated = new Map<string, number>();
  const calls: { name: string; args: any }[] = [];
  let onEvent: (event: unknown) => void = () => undefined;
  // Like the real channel, every reply is fresh JSON: no object is shared between two reads.
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: entries.length, ratings: rated.size, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ ...dimension }], entries: entries.map(entry => ({ ...entry })), roles: [] } };
    if (name === 'api.cells') return { ok: entries.map(entry => ({ subject: entry.subject, dimension: 'd', count: rated.has(entry.subject) ? 1 : 0, mean: rated.has(entry.subject) ? rated.get(entry.subject)! / 1000 : null, spread: 0, split: false, divergence: false, ratings: rated.has(entry.subject) ? [own(entry.subject, rated.get(entry.subject)!)] : [], lens: args.lens, 'decided-by': null })) };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.inspect') return { ok: rated.has(args.subject) ? [own(args.subject, rated.get(args.subject)!)] : [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !rated.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.rate-as') { rated.set(args.subject, args.value.milli); return { ok: 'new' }; }
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}

test.each(['worklist button', 'matrix cell'])('regress_S633_digit_after_other_raters_read_rates_the_focused_cell (%s)', async where => {
  history.replaceState(null, '', '/?space=default&scale=s');
  const { root, calls, emit } = mount();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')?.textContent).toContain('Rate first'));
  const target = () => where === 'worklist button'
    ? root.querySelector<HTMLButtonElement>('.work-panel button[data-subject="meant"]')!
    : root.querySelector<HTMLButtonElement>('tr[data-subject="meant"] .cell button[data-dimension="d"]')!;
  target().focus();
  expect(document.activeElement).toBe(target());
  const reads = calls.filter(call => call.name === 'api.cells').length;
  emit(); // another rater rated somewhere: scores-changed, the page reads again
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBeGreaterThan(reads));
  await new Promise(resolve => setTimeout(resolve, 50));
  // The person did not move; the browser sends the key to whatever has focus now.
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: '4', bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 100));
  // F-RAT-1: the person's focus was on "meant"; the press must not store a rating on "first".
  expect(calls.filter(call => call.name === 'api.rate-as').map(call => call.args.subject)).not.toContain('first');
});
