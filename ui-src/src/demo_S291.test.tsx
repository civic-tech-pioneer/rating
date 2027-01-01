/** The demo and the confirm link say what is true (#37, #39, #17; design/TECHNICAL.md section 6, Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const FUEL = 'call exhausted its fuel';
const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
const ideas = ['Better bus stops', 'Open budget data'];
const view = { id: 'demo', space: 'rating-demo', creator: 'page', frame, dimensions: dims, roles: [],
  entries: ideas.map((title, i) => ({ id: `e${i}`, subject: `item${i}`, title, body: '', link: null, origin: 'local/rating' })) };
const cassettes = () => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
  const suffix = /idea-\d+-(.+)\.json$/.exec(url)?.[1] ?? '';
  return { ok: true, json: async () => ({ role: `demo-${suffix}`, answer: [55] }) } as unknown as Response;
}));

async function mount(handler: (name: string, args: any) => unknown) {
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: async (name, args: any): Promise<any> => {
    calls.push(name);
    const answer = await handler(name, args);
    if (answer !== undefined) return answer;
    if (name === 'api.attributions') return { ok: [] };
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [] };
    if (name === 'api.get') return { ok: view };
    if (name === 'api.inspect') return { ok: [] };
    if (['api.cells', 'api.scores', 'api.worklist'].includes(name)) return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const demo = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'Rate twelve ideas · demo') as HTMLButtonElement;
  await vi.waitFor(() => expect(demo()?.disabled).toBe(false));
  return { root, calls, demo };
}
const alert = (root: HTMLElement) => root.querySelector('[role="alert"]')?.textContent ?? '';

test('ac1_two_fuel_stops_in_a_row_say_the_app_is_past_the_limit', async () => {
  cassettes();
  const { root, calls, demo } = await mount(name => { if (name === 'api.run-demo') throw new Error(FUEL); });
  demo().click();
  await vi.waitFor(() => expect(alert(root)).toContain('too much for one step of the demo'));
  expect(alert(root)).not.toContain('continues where it stopped');
  expect(calls.filter(name => name === 'api.run-demo').length).toBe(2);
});

test('ac1_one_fuel_stop_continues_where_it_stopped', async () => {
  cassettes();
  let n = 0;
  const { root, demo } = await mount(name => {
    if (name !== 'api.run-demo') return undefined;
    n += 1;
    if (n === 2) throw new Error(FUEL);
    return { ok: { scale: 'demo', done: n === 1 ? 12 : 152, total: 152 } };
  });
  demo().click();
  await vi.waitFor(() => expect(root.textContent).toContain('Demo ready'));
  expect(alert(root)).toBe('');
});

test('ac2_ac5_handoff_fuel_stop_reads_as_ordinary_and_shows_progress_before', async () => {
  cassettes();
  let prepared = 0;
  const notes: string[] = [];
  const { root, demo } = await mount(name => {
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if (name === 'api.open-scale' || name === 'api.set-dim') return { ok: 'demo' };
    if (name === 'api.create' || name === 'api.configure-role') return { ok: null };
    if (name === 'api.prepare-role-item') {
      notes.push(root.querySelector('[role="status"]')?.textContent ?? '');
      if (++prepared === 3) throw new Error(FUEL);
      return { ok: `item${prepared}` };
    }
  });
  demo().click();
  await vi.waitFor(() => expect(alert(root)).toContain('ran out of room before it finished. Try it again.'));
  expect(alert(root)).not.toContain('Run the demo again');
  expect(notes.slice(0, 3)).toEqual(['Preparing role items: 0 of 36.', 'Preparing role items: 1 of 36.', 'Preparing role items: 2 of 36.']);
  expect(root.textContent).not.toContain('Preparing role items');
});

test('ac3_a_fresh_app_first_load_shows_no_refusal', async () => {
  const { root } = await mount(name => { if ((name === 'api.scales' || name === 'api.page-scales')) return { err: 'not_declared' }; });
  expect(alert(root)).toBe('');
});

test('ac4_a_stopped_run_leaves_no_step_note', async () => {
  cassettes();
  let n = 0;
  const { root, demo } = await mount(name => {
    if (name !== 'api.run-demo') return undefined;
    return ++n === 1 ? { ok: { scale: 'demo', done: 60, total: 152 } } : { err: 'role_disabled' };
  });
  demo().click();
  await vi.waitFor(() => expect(alert(root)).toContain('enable demo-rater-one'));
  expect(root.textContent).not.toContain('Running the demo');
});

test('ac6_inspection_draft_links_carry_the_space_and_the_drafts_view', async () => {
  const one = { ...view, entries: [view.entries[0]] };
  const { root } = await mount((name, args) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'demo', frame, entries: 1, ratings: 0, splits: 0 }] };
    if (name === 'api.get') return { ok: one };
    if (name === 'api.worklist' && args.taker === 'self') return { ok: [{ subject: 'item0', dimension: 'importance', need: 'rate', reason: '', priority: 1000 }] };
    if (name === 'api.inspect') return { ok: [{ id: 'a:1', author: 'self', voice: 'agent:local/rating', basis: 'opinion', state: 'draft', value: 6000, source: 'rating page', seq: null }] };
  });
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('1 entry'))?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  (root.querySelector('.cell button') as HTMLButtonElement).click();
  await vi.waitFor(() => expect(root.querySelector('.inspection')).not.toBeNull());
  const confirm = Array.from(root.querySelectorAll<HTMLAnchorElement>('.inspection a')).find(a => a.textContent === 'Confirm drafts on Attitudes');
  expect(confirm).toBeDefined();
  expect(new URL(confirm!.href).search).toBe('?space=rating-demo');
  expect(new URL(confirm!.href).hash).toBe('#drafts');
});
