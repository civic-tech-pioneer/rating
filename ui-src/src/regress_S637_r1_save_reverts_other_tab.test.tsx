/** Review S637 r1: a save must keep a field another tab saved before its event, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

// user-sim: ui-src/src/regress_S637_r1_save_reverts_other_tab.test.tsx
test('regress_S637_save_frame_keeps_purpose_saved_in_another_tab_before_its_event', async () => {
  let remote = { title: 'Backlog', purpose: 'Original', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  const dim = { id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame: remote, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'demo_answers_missing' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame: { ...remote }, dimensions: [dim], entries: [{ id: 'e', subject: 'item', title: 'Crossing', body: '', link: null, origin: 'page' }], roles: [] } };
    if (name === 'api.worklist') return { ok: [] };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.set-frame') { remote = { ...args.frame }; return { ok: null }; }
    return { err: 'unexpected call' };
  } } as any;
  history.replaceState(null, '', '/?space=default&scale=s');
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const field = (label: string) => Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith(label))?.querySelector('input') as HTMLInputElement | undefined;
  await vi.waitFor(() => expect(field('Scale title')?.value).toBe('Backlog'));
  const title = field('Scale title')!;
  title.value = 'My backlog'; title.dispatchEvent(new Event('input', { bubbles: true }));
  remote = { ...remote, purpose: 'Purpose from tab B' }; // saved in tab B; its event has not arrived
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save frame')!.click();
  await vi.waitFor(() => expect(remote.title).toBe('My backlog'));
  expect(remote.purpose).toBe('Purpose from tab B'); // F-SCL-8
});

test('adv_S637_list_focus_survives_others_rating', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  let handler: (event: unknown) => void = () => undefined; let pageScales = 0;
  window.watane = { on: (next: (event: unknown) => void) => { handler = next; }, call: async (name: string) => {
    if (name === 'api.page-scales') { pageScales++; return { ok: [{ id: 's', frame, entries: 2, 'own-rated': 0, ratings: null, splits: null }] }; }
    if (name === 'api.run-demo') return { err: 'demo_answers_missing' };
    return { err: 'unexpected call' };
  } } as never;
  const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('0 of 2 entries rated'));
  const row = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Backlog'))!;
  row.focus(); const before = pageScales;
  handler({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await vi.waitFor(() => expect(pageScales).toBeGreaterThan(before));
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(document.activeElement).toBe(row); // F-RAT-3: nothing on the list moves when only others rate
});

test('regress_S637_save_dimension_keeps_description_saved_in_another_tab_before_its_event', async () => {
  const frame = { title: 'Backlog', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] };
  let dimension = { id: 'd', name: 'Impact', description: 'Original', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'demo_answers_missing' };
    if (name === 'api.get') return { ok: { id: 's', space: 'default', creator: 'page', frame, dimensions: [{ ...dimension }], entries: [], roles: [] } };
    if (name === 'api.worklist' || name === 'api.cells' || name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    if (name === 'api.set-dim') { dimension = { ...args.dimension }; return { ok: 'd' }; }
    return { err: 'unexpected call' };
  } } as any;
  history.replaceState(null, '', '/?space=default&scale=s');
  const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Name'))?.querySelector('input')?.value).toBe('Impact'));
  const name = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Name'))!.querySelector('input')!;
  name.value = 'My impact'; name.dispatchEvent(new Event('input', { bubbles: true }));
  dimension = { ...dimension, description: 'Description from tab B' };
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save dimension')!.click();
  await vi.waitFor(() => expect(dimension.name).toBe('My impact'));
  expect(dimension.description).toBe('Description from tab B'); // F-SCL-3
});

test('regress_S637_draft_on_old_scale_never_enters_new_scale_during_navigation', async () => {
  const frame = (title: string) => ({ title, purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] as string[] });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let gettingDemo = false;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame: frame('Backlog'), entries: 0, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.scales') return { ok: [{ id: 'd', frame: frame('Demo scale'), entries: 12, ratings: 36, splits: 0 }] };
    if (name === 'api.run-demo') return args.space === 'rating-demo' ? { ok: { scale: 'd', done: 36, total: 36 } } : { err: 'demo_answers_missing' };
    if (name === 'api.get') { if (args.scale === 'd') { gettingDemo = true; await pending; } return { ok: { id: args.scale, space: args.scale === 'd' ? 'rating-demo' : 'default', creator: 'page', frame: frame(args.scale === 'd' ? 'Demo scale' : 'Backlog'), dimensions: [], entries: [], roles: [] } }; }
    if (name === 'api.worklist' || name === 'api.cells' || name === 'api.scores' || name === 'api.attributions') return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  history.replaceState(null, '', '/?space=default&scale=s');
  const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')?.textContent).toBe('Backlog'));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Rate twelve ideas · demo')!.click();
  await vi.waitFor(() => expect(gettingDemo).toBe(true));
  const old = Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Scale title'))?.querySelector('input');
  if (old) { old.value = 'Typed on Backlog'; old.dispatchEvent(new Event('input', { bubbles: true })); }
  release();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')?.textContent).toBe('Demo scale'));
  expect(Array.from(root.querySelectorAll('label')).find(row => row.textContent?.startsWith('Scale title'))?.querySelector('input')?.value).toBe('Demo scale'); // F1.3
});
