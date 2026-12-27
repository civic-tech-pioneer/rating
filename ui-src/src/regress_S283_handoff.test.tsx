/** regress_S283_handoff_after_partial_replay: a half-replayed handoff is not a finished demo (design/TECHNICAL.md section 6, Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
const view = { id: 'demo', space: 'rating-demo', creator: 'page', frame, dimensions: dims,
  entries: [{ id: 'e', subject: 'item', title: 'Better bus stops', body: '', link: null, origin: 'local/rating' }], roles: [] };

test('regress_S283_handoff_after_partial_replay', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const suffix = /idea-\d+-(.+)\.json$/.exec(url)?.[1] ?? '';
    const role = { 'rater-one': 'demo-rater-one', 'rater-two': 'demo-rater-two', 'effort-judge': 'demo-effort-judge' }[suffix];
    return { ok: Boolean(role), json: async () => ({ role, answer: [55] }) } as unknown as Response;
  }));
  let prepared = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if ((name === 'api.scales' || name === 'api.page-scales')) return { ok: [{ id: 'demo', frame, entries: 12, ratings: 1, splits: 0 }] };
    if (name === 'api.run-demo') return args.answers.length === 0
      ? { ok: { scale: 'demo', done: 0, total: 0 } }
      : { err: 'live_attitudes_present' };
    if (name === 'api.get') return { ok: view };
    if (name === 'api.create' || name === 'api.configure-role') return { ok: null };
    if (name === 'api.prepare-role-item') return { ok: `todo-${args.name}-${prepared++}` };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const demo = () => Array.from(root.querySelectorAll('button')).find(item => item.textContent === 'Rate twelve ideas · demo');
  await vi.waitFor(() => expect(demo()?.disabled).toBe(false));
  demo()?.click();
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  expect(root.textContent).not.toContain('The demo already ran');
  await vi.waitFor(() => expect(root.textContent).toContain('Recorded demo handoff'));
});
