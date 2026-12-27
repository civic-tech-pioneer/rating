/** S633 r3: writes keep other voices hidden even when an older read lands or the next read fails. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
const dimension = { id: 'd', name: 'Impact', description: '', low: 'lo', high: 'hi', direction: 'value', weight: 1000, dropped: false };

function mount() {
  const entries = [{ id: 'e-first', subject: 'first', title: 'First', body: '', link: null, origin: 'page' }];
  const mine = new Map([['first', 3000]]);
  const failOnce = new Set<string>();
  let gate: Promise<void> | undefined;
  let onEvent: (event: unknown) => void = () => undefined;
  const calls: { name: string; args: any }[] = [];
  const agent = (subject: string) => ({ id: `agent-${subject}`, author: 'agent', voice: 'agent:local/rating', basis: 'opinion', state: 'stated', value: 9000, source: 'outside', seq: 2 });
  const own = (subject: string) => ({ id: `own-${subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value: mine.get(subject)!, source: 'rating page', seq: 1 });
  const records = (subject: string) => [...(mine.has(subject) ? [own(subject)] : []), agent(subject)];
  window.watane = { on: (handler: (event: unknown) => void) => { onEvent = handler; }, call: async (name: string, args: any) => {
    calls.push({ name, args });
    if (failOnce.delete(name)) return { err: 'state_unavailable' };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 's', frame, entries: entries.length, ratings: mine.size, splits: 0 }] };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [dimension], entries: entries.map(entry => ({ ...entry })), roles: [] } };
    if (name === 'api.cells') {
      const result = entries.map(entry => ({ subject: entry.subject, dimension: 'd', count: records(entry.subject).length, mean: 6, spread: 0, split: true, divergence: false, ratings: records(entry.subject), lens: args.lens, 'decided-by': null }));
      if (gate) await gate;
      return { ok: result };
    }
    if (name === 'api.scores') return { ok: entries.map((entry, index) => ({ subject: entry.subject, score: 6, 'override-value': null, place: index + 1, value: 6, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens })) };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !mine.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: 'unrated', priority: 1, lens: args.lens, 'decided-by': null })) : [] };
    if (name === 'api.inspect') return { ok: records(args.subject) };
    if (name === 'api.retract') { mine.delete(args.subject); return { ok: null }; }
    if (name === 'api.add') { entries.push({ id: 'e-new', subject: 'new', title: 'New', body: '', link: null, origin: 'other' }); return { ok: null }; }
    if (name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    return { err: 'not_found' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, failOnce, emit: () => onEvent({ type: 'event', function: 'scores-changed', args: { scale: 's' } }), holdCells: (wait: Promise<void> | undefined) => { gate = wait; } };
}
const button = (root: HTMLElement, name: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.includes(name));
async function openFinished(root: HTMLElement) {
  await vi.waitFor(() => expect(button(root, '1 entry')).toBeDefined());
  button(root, '1 entry')!.click();
  await vi.waitFor(() => expect(root.querySelector('.score')).not.toBeNull());
}

test('adv_S633_stale_read_reveals_after_retract', async () => {
  const { root, calls, failOnce, emit, holdCells } = mount();
  await openFinished(root);
  root.querySelector<HTMLButtonElement>('tr[data-subject="first"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.retract-own')).not.toBeNull());
  let release!: () => void;
  holdCells(new Promise<void>(resolve => { release = resolve; }));
  const before = calls.filter(call => call.name === 'api.cells').length;
  emit();
  await vi.waitFor(() => expect(calls.filter(call => call.name === 'api.cells').length).toBe(before + 1));
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  await vi.waitFor(() => expect(root.querySelector('.hidden-score')).not.toBeNull());
  holdCells(undefined);
  failOnce.add('api.cells');
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.score')).toBeNull();
  expect(root.querySelectorAll('.inspect-row').length).toBe(0);
  expect(root.querySelectorAll('.dot.agent').length).toBe(0);
});

test('adv_S633_add_existing_after_failed_read_keeps_scores_shown', async () => {
  const { root, failOnce } = mount();
  await openFinished(root);
  const id = Array.from(root.querySelectorAll<HTMLInputElement>('input')).find(input => input.closest('label')?.textContent?.includes('Existing subject ID'))!;
  id.value = 'new'; id.dispatchEvent(new Event('input', { bubbles: true }));
  failOnce.add('api.cells');
  button(root, 'Add subject')!.click();
  await vi.waitFor(() => expect(root.textContent).toContain('could not be read just now'));
  expect(root.querySelector('.hidden-score')).not.toBeNull();
  root.querySelector<HTMLButtonElement>('tr[data-subject="new"] .cell button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  expect(root.querySelectorAll('.inspect-row').length).toBe(0);
});
