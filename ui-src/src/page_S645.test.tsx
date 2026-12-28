/** S645 rapid ratings and unordered change events, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

function mount(options: { getGate?: Promise<void> } = {}) {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = [{ id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }];
  const entries = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, subject: `item${i}`, title: `Entry ${i}`, body: '', link: null, origin: 'page' }));
  const saved = new Map<string, number>();
  const calls: string[] = [];
  let handler: (event: unknown) => void = () => undefined;
  let releaseFirst!: () => void;
  const firstWrite = new Promise<void>(resolve => { releaseFirst = resolve; });
  let holdFirst = true;
  window.watane = { on: next => { handler = next as typeof handler; }, call: async (name: string, args: any) => {
    calls.push(name);
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 8, 'own-rated': saved.size, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') { await options.getGate; return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions, entries, roles: [] } }; }
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? entries.filter(entry => !saved.has(entry.subject)).map(entry => ({ subject: entry.subject, dimension: 'd', need: 'rate', reason: '', priority: 1 })) : [] };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    if (name === 'api.create') return { ok: 'new-entry' };
    if (name === 'api.rate-as') {
      if (holdFirst) { holdFirst = false; await firstWrite; }
      saved.set(args.subject, args.value.milli);
      return { ok: args.subject };
    }
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls, saved, releaseFirst, emit: () => handler({ type: 'event', function: 'scores-changed', args: { scale: 's' } }) };
}

test('s645_ac1_ac2_f_pag_9_f_rat_3_eight_digits_survive_events_and_progress_waits_for_saves', async () => {
  const { root, calls, saved, releaseFirst, emit } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  for (let digit = 1; digit <= 8; digit++) {
    const panel = root.querySelector('.rate-panel') as HTMLElement;
    panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: String(digit), bubbles: true }));
    emit();
  }
  expect(root.textContent).toContain('Saving your ratings'); // F-RAT-3: no premature 8 of 8.
  expect(root.textContent).not.toContain('8 of 8 entries rated');
  releaseFirst();
  await vi.waitFor(() => expect(saved.size).toBe(8));
  emit();
  await vi.waitFor(() => expect(root.textContent).toContain('Hide scores'));
  expect(root.textContent).not.toContain('Saving your ratings');
  expect(calls.filter(name => name === 'api.rate-as')).toHaveLength(8); // F-RAT-1: one write per typed digit.
  expect([...saved.values()]).toEqual([1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000]);
});

test('s645_f_pag_3_enter_in_entry_title_submits_once', async () => {
  const { root, calls } = mount();
  await vi.waitFor(() => expect(root.textContent).toContain('8 entries'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('8 entries'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  const title = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.trim() === 'Title')!.querySelector('input')!;
  title.value = 'New idea'; title.dispatchEvent(new Event('input', { bubbles: true }));
  title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.waitFor(() => expect(calls.filter(name => name === 'api.create')).toHaveLength(1)); // F-PAG-3: Enter creates the shown entry once.
});

test('s645_f_rat_3_mismatched_deep_link_never_paints_the_wrong_scale', async () => {
  history.replaceState(null, '', '/?space=another&scale=s');
  let release!: () => void;
  const getGate = new Promise<void>(resolve => { release = resolve; });
  const { root, calls } = mount({ getGate });
  await vi.waitFor(() => expect(calls).toContain('api.get'));
  let paintedWrongScale = false;
  const observer = new MutationObserver(() => { paintedWrongScale ||= !!root.querySelector('.scale-heading'); });
  observer.observe(root, { subtree: true, childList: true });
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('That rating link cannot be opened here.'));
  observer.disconnect();
  expect(paintedWrongScale).toBe(false); // F-RAT-3: the wrong scale is rejected before it paints.
  expect(root.querySelector('.scale-heading')).toBeNull();
});
