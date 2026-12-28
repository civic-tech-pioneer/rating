/** S642 user-sim: opening a scale never takes focus from a field the person chose while it loaded, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const DIM = 'local/rating#rating.dimension:3';
function mount(gate: { enabled: boolean; promise: Promise<void> }) {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  const calls: { name: string; args: any }[] = [];
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.scales') return { ok: [{ id: 's', frame, entries: 1, ratings: 36, splits: 0 }] };
    if (name === 'api.run-demo') return { ok: { scale: 's', done: 36, total: 36 } };
    if (name === 'api.open-scale') return { ok: 's' };
    if (name === 'api.get') { if (gate.enabled) await gate.promise; return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ id: DIM, name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }], entries: [{ id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' }], roles: [] } }; }
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'item', dimension: DIM, need: 'rate', reason: '', priority: 1 }] : [] };
    if (name === 'api.cells') return { ok: [] };
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.rate-as') return { ok: 'mine' };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  return { root, calls };
}
const spaceInput = (root: HTMLElement) => Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Space'))!.querySelector('input') as HTMLInputElement;

for (const how of ['list', 'create'] as const) {
  test(`regress_S642_open_from_${how}_keeps_focus_the_person_moved_while_it_loads`, async () => {
    let release!: () => void; const gate = { enabled: false, promise: new Promise<void>(resolve => { release = resolve; }) };
    const { root, calls } = mount(gate);
    await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
    gate.enabled = true;
    const label = how === 'list' ? '1 entry' : 'Open Eisenhower scale';
    Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes(label))!.click();
    await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
    const space = spaceInput(root); space.focus();
    release();
    await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(space); // TECHNICAL 6
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
    expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0); // S633 digit rule
  });
}

test('regress_S642_demo_keeps_focus_the_person_moved_while_it_loads', async () => {
  let release!: () => void; const gate = { enabled: false, promise: new Promise<void>(resolve => { release = resolve; }) };
  const { root, calls } = mount(gate);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  gate.enabled = true;
  const demo = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rate twelve ideas'))!;
  demo.focus(); demo.click();
  await vi.waitFor(() => expect(calls.some(call => call.name === 'api.get')).toBe(true));
  expect(document.activeElement).toBe(demo); // S645: busy does not drop focus to the body.
  const space = spaceInput(root); space.focus();
  release();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  expect(document.activeElement).toBe(space);
  space.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
  expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
});

test('regress_S642_back_to_list_keeps_a_field_chosen_during_load', async () => {
  const { root } = mount({ enabled: false, promise: Promise.resolve() });
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  history.replaceState(null, '', '/?space=default');
  window.dispatchEvent(new PopStateEvent('popstate'));
  const space = spaceInput(root); space.focus();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).toBeNull());
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(document.activeElement).toBe(space);
});

test('s642_r2_a_focused_open_control_can_hand_focus_to_the_loaded_scale', async () => {
  const { root } = mount({ enabled: false, promise: Promise.resolve() });
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
  const open = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!;
  open.focus(); open.click();
  await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
  expect(document.activeElement).toBe(root.querySelector('.rate-panel'));
});

for (const direction of ['Back', 'Forward'] as const) {
  test(`s642_r2_${direction}_keeps_focus_in_a_field_already_being_typed`, async () => {
    const { root, calls } = mount({ enabled: false, promise: Promise.resolve() });
    await vi.waitFor(() => expect(root.textContent).toContain('0 of 1 entry rated'));
    if (direction === 'Back') {
      Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('1 entry'))!.click();
      await vi.waitFor(() => expect(root.querySelector('.rate-panel')).not.toBeNull());
    }
    const demoSpace = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Demo space'))!.querySelector('input')!;
    demoSpace.focus();
    history.replaceState(null, '', direction === 'Back' ? '/?space=default' : '/?space=default&scale=s');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(root.querySelector('.rate-panel') === null).toBe(direction === 'Back'));
    if (direction === 'Back') await new Promise(resolve => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(demoSpace);
    demoSpace.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
    expect(calls.filter(call => call.name === 'api.rate-as')).toHaveLength(0);
  });
}
