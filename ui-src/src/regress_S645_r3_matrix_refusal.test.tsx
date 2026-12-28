/** S645 r3: a refused matrix digit stays told when the person moves on, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

const setup = (handle: (name: string, args: any) => Promise<unknown> | undefined) => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 3 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map<string, number>();
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    const special = handle(name, args); if (special) return await special;
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 3, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.inspect') return { ok: [] };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.rate-as') { saved.set(args.subject, args.value.milli); return { ok: args.subject }; }
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return root;
};
const open = async (root: HTMLElement) => {
  await vi.waitFor(() => expect(root.textContent).toContain('3 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('3 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
};
const press = (root: HTMLElement, subject: string, key: string) => {
  const cell = root.querySelector<HTMLButtonElement>(`tr[data-subject="${subject}"] button[data-dimension="d"]`)!;
  cell.focus(); cell.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

// Path 1: the refusal goes to fail(), and the next cell's inspect, through run(), clears it.
test('s645_r3_superseded_matrix_refusal_is_not_erased_by_the_next_cell', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const root = setup((name, args) => name === 'api.rate-as' && args.subject === 'item1'
    ? gate.then(() => ({ err: 'state_unavailable' })) : undefined);
  await open(root);
  press(root, 'item1', '3');
  press(root, 'item2', '4');
  release();
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('h3')).some(h => h.textContent?.includes('Ratings behind Entry 2'))).toBe(true));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(root.textContent).toContain('This rating could not be saved just now.'); // fails: run() clears it
});

// Path 2: the refusal arrives while its inspect read is slow; the person moves on; it is never shown.
test('s645_r3_matrix_refusal_before_its_inspection_is_told_after_moving_on', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let held = false;
  const root = setup((name, args) =>
    name === 'api.inspect' && args.subject === 'item1' && !held ? (held = true, gate.then(() => ({ ok: [] })))
    : name === 'api.rate-as' && args.subject === 'item1' ? Promise.resolve({ err: 'entry_missing' }) : undefined);
  await open(root);
  press(root, 'item1', '4');
  await new Promise(resolve => setTimeout(resolve, 30));
  press(root, 'item2', '6');
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('h3')).some(h => h.textContent?.includes('Ratings behind Entry 2'))).toBe(true));
  release();
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(root.textContent).toContain('That entry is no longer on this scale.'); // fails: never shown
});
