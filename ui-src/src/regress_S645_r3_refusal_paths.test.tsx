/** S645 r3: the rating queue owns one lasting refusal per cell (TECHNICAL 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

function mount(options: { held?: boolean; refused?: Record<string, string>; seed?: Record<string, number>; roles?: boolean; holdInspect?: string } = {}) {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 3 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map(Object.entries(options.seed ?? {}));
  let releaseWrite!: () => void;
  const writeGate = new Promise<void>(resolve => { releaseWrite = resolve; });
  let releaseInspect!: () => void;
  const inspectGate = new Promise<void>(resolve => { releaseInspect = resolve; });
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 3, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries,
      roles: options.roles ? [{ name: 'rater-one', profile: 'p', dimension: 'd', judge: false }] : [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.inspect') {
      const value = saved.get(args.subject);
      const records = value === undefined ? [] : [{ id: `a:${args.subject}`, author: 'self', voice: 'self', basis: 'opinion', state: 'stated', value, source: 'rating page', seq: 1 }];
      if (args.subject === options.holdInspect) await inspectGate;
      return { ok: records };
    }
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.rate-as' || name === 'api.retract') {
      if (options.held) await writeGate;
      const key = `${name}:${args.subject}`;
      const refused = options.refused?.[key];
      if (refused) { delete options.refused![key]; return { err: refused }; }
      if (name === 'api.retract') saved.delete(args.subject);
      else saved.set(args.subject, args.value.milli);
      return { ok: args.subject };
    }
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, saved, releaseWrite, releaseInspect };
}

async function open(root: HTMLElement) {
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('3 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
}
function press(root: HTMLElement, subject: string, digit: number) {
  const cell = root.querySelector<HTMLButtonElement>(`tr[data-subject="${subject}"] button[data-dimension="d"]`)!;
  cell.focus(); cell.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
}
const messages = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('.rating-refusal, .approval-note'));

test.each([false, true])('r3 refused panel digit stays after another matrix digit, held=%s', async held => {
  const { root, saved, releaseWrite } = mount({ held, refused: { 'api.rate-as:item0': 'entry_missing' } });
  await open(root);
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  press(root, 'item1', 5);
  releaseWrite();
  await vi.waitFor(() => expect(saved.get('item1')).toBe(5000));
  await vi.waitFor(() => expect(messages(root)).toHaveLength(1));
  expect(messages(root)[0].textContent).toContain('Entry 0 · Impact: That entry is no longer on this scale.');
  expect(messages(root)[0].textContent).not.toContain('item0');
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(messages(root)).toHaveLength(1);
});

test.each([false, true])('r3 refused Retract stays on its inspection and then at page level, held=%s', async held => {
  const { root, saved, releaseWrite } = mount({ held, seed: { item0: 5000 }, refused: { 'api.retract:item0': 'state_unavailable' } });
  await open(root);
  root.querySelector<HTMLButtonElement>('tr[data-subject="item0"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.retract-own')!.click();
  releaseWrite();
  await vi.waitFor(() => expect(root.querySelector('.inspection .rating-refusal')?.textContent).toContain('This rating could not be read just now.'));
  expect(saved.get('item0')).toBe(5000);
  expect(messages(root)).toHaveLength(1);
  root.querySelector<HTMLButtonElement>('.inspection button')!.click(); // Close moves the same notice to page level.
  await vi.waitFor(() => expect(root.querySelector('.rating-refusals .rating-refusal')?.textContent).toContain('Entry 0 · Impact:'));
  expect(messages(root)).toHaveLength(1);
});

test.each([false, true])('r3 two refused cells keep two titled lines, held=%s', async held => {
  const { root, releaseWrite } = mount({ held, refused: { 'api.rate-as:item1': 'entry_missing', 'api.rate-as:item2': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4); press(root, 'item2', 6);
  releaseWrite();
  await vi.waitFor(() => expect(messages(root)).toHaveLength(2));
  expect(messages(root).map(row => row.textContent)).toEqual([
    expect.stringContaining('Entry 1 · Impact: That entry is no longer on this scale.'),
    expect.stringContaining('Entry 2 · Impact: That entry is no longer on this scale.'),
  ]);
});

test.each([false, true])('r3 missing grant tells the inspected and remaining cells beside their controls, held=%s', async held => {
  const { root, releaseWrite } = mount({ held, refused: { 'api.rate-as:item1': 'self_state_not_granted', 'api.rate-as:item2': 'self_state_not_granted' } });
  await open(root);
  press(root, 'item1', 4); press(root, 'item2', 6);
  releaseWrite();
  await vi.waitFor(() => expect(root.querySelector('.inspection .rating-refusal')?.textContent).toContain('Entry 2 · Impact:'));
  expect(root.querySelector('.rating-refusals .rating-refusal')?.textContent).toContain('Entry 1 · Impact:');
  expect(messages(root)).toHaveLength(2);
  expect(messages(root).every(row => row.textContent?.includes('allow Rating to state as you'))).toBe(true);
});

test.each([false, true])('r3 staying on refused cell tells once until dismissed, held=%s', async held => {
  const { root, releaseWrite } = mount({ held, refused: { 'api.rate-as:item1': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4);
  releaseWrite();
  await vi.waitFor(() => expect(root.querySelector('.inspection .rating-refusal')).not.toBeNull());
  expect(messages(root)).toHaveLength(1);
  expect(root.querySelector('.rating-refusals .rating-refusal')).toBeNull();
  root.querySelector<HTMLButtonElement>('.inspection .rating-refusal button')!.click();
  expect(messages(root)).toHaveLength(0);
});

test('r3 acting on the same cell again dismisses the earlier held refusal', async () => {
  const { root, saved, releaseWrite } = mount({ held: true, refused: { 'api.rate-as:item1': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4); press(root, 'item1', 5);
  releaseWrite();
  await vi.waitFor(() => expect(saved.get('item1')).toBe(5000));
  expect(messages(root)).toHaveLength(0);
});

test('r3 leaving the scale removes its refusal', async () => {
  const { root } = mount({ refused: { 'api.rate-as:item1': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4);
  await vi.waitFor(() => expect(messages(root)).toHaveLength(1));
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'All scales')!.click();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')).toBeNull());
  expect(messages(root)).toHaveLength(0);
});

test('r3 foreign matrix digit leaves the open inspection on its own cell until the read', async () => {
  const { root, releaseInspect } = mount({ seed: { item0: 5000 }, holdInspect: 'item1' });
  await open(root);
  root.querySelector<HTMLButtonElement>('tr[data-subject="item0"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection h3')?.textContent).toContain('Entry 0'));
  press(root, 'item1', 7);
  expect(root.querySelector('.inspection h3')?.textContent).toContain('Entry 0');
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')?.value).toBe('5');
  expect(root.querySelector('.inspect-rate')?.textContent).not.toContain('Saving…');
  releaseInspect();
  await vi.waitFor(() => expect(root.querySelector('.inspection h3')?.textContent).toContain('Entry 1'));
  expect(root.querySelector<HTMLInputElement>('.inspect-rate input[type="range"]')?.value).toBe('7');
});

test('r3 role controls stay locked while a rating save is pending', async () => {
  const { root, releaseWrite } = mount({ held: true, roles: true });
  await open(root);
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button')!.click();
  const all = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Run all role ratings')!;
  const one = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Run rater-one role turn')!;
  expect(all.disabled).toBe(true);
  expect(one.disabled).toBe(true);
  releaseWrite();
  await vi.waitFor(() => expect(all.disabled).toBe(false));
  await vi.waitFor(() => expect(one.disabled).toBe(false));
});

test('r4 matrix digit refused for a missing grant on the active panel cell is told once', async () => {
  const { root } = mount({ refused: { 'api.rate-as:item0': 'self_state_not_granted' } });
  await open(root);
  expect(root.querySelector('.rate-panel strong')?.textContent).toContain('Entry 0');
  press(root, 'item0', 4);
  await vi.waitFor(() => expect(root.querySelector('.inspection h3')?.textContent).toContain('Entry 0'));
  await vi.waitFor(() => expect(messages(root).length).toBeGreaterThan(0));
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(messages(root).map(row => row.textContent)).toHaveLength(1);
});

test('r4 dismissing a panel grant clears its chosen digit and returns focus to the panel', async () => {
  const { root } = mount({ refused: { 'api.rate-as:item0': 'self_state_not_granted' } });
  await open(root);
  root.querySelector<HTMLButtonElement>('.rate-panel .actions button[data-digit], .rate-panel .actions button')!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel .approval-note')).not.toBeNull());
  expect(root.querySelector('.rate-panel .chosen-rating')?.textContent).toContain('Chosen rating:');
  root.querySelector<HTMLButtonElement>('.approval-note button[aria-label^="Dismiss rating error"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel .chosen-rating')).toBeNull());
  expect(root.querySelector('.rate-panel button[aria-pressed="true"]')).toBeNull();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.rate-panel')));
});

test('r4 dismissing one of two notices focuses the next Dismiss', async () => {
  const { root } = mount({ refused: { 'api.rate-as:item1': 'entry_missing', 'api.rate-as:item2': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4); press(root, 'item2', 6);
  await vi.waitFor(() => expect(messages(root)).toHaveLength(2));
  root.querySelector<HTMLButtonElement>('.inspection button.secondary')!.click();
  await vi.waitFor(() => expect(root.querySelectorAll('.rating-refusals .rating-refusal')).toHaveLength(2));
  const first = messages(root)[0].querySelector<HTMLButtonElement>('button')!;
  first.focus(); first.click();
  await vi.waitFor(() => expect(messages(root)).toHaveLength(1));
  await vi.waitFor(() => expect(document.activeElement).toBe(messages(root)[0].querySelector('button')));
});

test('r4 dismissing the last inspection notice returns focus to its slider', async () => {
  const { root } = mount({ seed: { item0: 5000 }, refused: { 'api.rate-as:item0': 'entry_missing' } });
  await open(root);
  root.querySelector<HTMLButtonElement>('tr[data-subject="item0"] button[data-dimension="d"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspect-rate button[data-digit="4"]')!.click();
  await vi.waitFor(() => expect(root.querySelector('.inspection .rating-refusal')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspection .rating-refusal button')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.inspection input[type="range"]')));
});

test('r5 dismissing the last of three page notices focuses the one before it', async () => {
  const { root } = mount({ refused: {
    'api.rate-as:item0': 'entry_missing', 'api.rate-as:item1': 'entry_missing', 'api.rate-as:item2': 'entry_missing',
  } });
  await open(root);
  press(root, 'item0', 4); press(root, 'item1', 5); press(root, 'item2', 6);
  await vi.waitFor(() => expect(messages(root)).toHaveLength(3));
  root.querySelector<HTMLButtonElement>('.inspection button.secondary')!.click();
  await vi.waitFor(() => expect(root.querySelectorAll('.rating-refusals .rating-refusal')).toHaveLength(3));
  const notices = Array.from(root.querySelectorAll<HTMLElement>('.rating-refusals .rating-refusal'));
  const box = root.querySelector<HTMLElement>('.rating-refusals')!;
  box.getBoundingClientRect = () => DOMRect.fromRect({ y: 20, width: 375, height: 300 });
  const previous = notices[1].querySelector<HTMLButtonElement>('button')!;
  previous.getBoundingClientRect = () => DOMRect.fromRect({ y: 100, width: 80, height: 44 });
  previous.scrollIntoView = vi.fn();
  const last = notices[2].querySelector<HTMLButtonElement>('button')!;
  last.focus(); last.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(previous));
  expect(previous.scrollIntoView).not.toHaveBeenCalled();
});

test('r5 dismissing the inspection notice keeps focus in the inspection while page notices remain', async () => {
  const { root } = mount({ refused: { 'api.rate-as:item1': 'entry_missing', 'api.rate-as:item2': 'entry_missing' } });
  await open(root);
  press(root, 'item1', 4); press(root, 'item2', 6);
  await vi.waitFor(() => expect(root.querySelector('.rating-refusals .rating-refusal')).not.toBeNull());
  await vi.waitFor(() => expect(root.querySelector('.inspection .rating-refusal')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.inspection .rating-refusal button')!.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('.inspection input[type="range"]')));
});
