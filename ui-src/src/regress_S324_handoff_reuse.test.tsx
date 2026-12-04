/** regress_S324_handoff_reuse: a second demo click in a live space resumes the handoff scale it prepared (design/TECHNICAL.md section 6, Demo). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] };
const dims = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));

test('regress_S324_handoff_reuse', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const suffix = /idea-\d+-(.+)\.json$/.exec(url)?.[1] ?? '';
    const role = { 'rater-one': 'demo-rater-one', 'rater-two': 'demo-rater-two', 'effort-judge': 'demo-effort-judge' }[suffix];
    return { ok: Boolean(role), json: async () => ({ role, answer: [55] }) } as unknown as Response;
  }));
  // The handoff preset stores an internal mark, returned by run-demo with empty answers.
  const opened: string[] = [];
  let prepared = 0;
  window.watane = { on: () => undefined, call: async (name: string, args: any) => {
    if (name === 'api.scales') return { ok: [{ id: 'personal', frame, entries: 0, ratings: 0, splits: 0 },
      ...opened.map(id => ({ id, frame, entries: 12, ratings: 0, splits: 0 }))] };
    if (name === 'api.run-demo') return args.answers.length ? { err: 'live_attitudes_present' }
      : opened.length ? { ok: { scale: opened[0], done: 0, total: 0 } } : { err: 'demo_answers_missing' };
    if (name === 'api.open-scale') { opened.push(`handoff-${opened.length}`); return { ok: opened[opened.length - 1] }; }
    if (name === 'api.get') return { ok: { id: args.scale, space: 'rating-demo', creator: 'page', frame, dimensions: dims, roles: [],
      entries: [{ id: 'e', subject: 'item', title: 'Better bus stops', body: '', link: null, origin: 'local/rating' }] } };
    if (name === 'api.create' || name === 'api.configure-role') return { ok: null };
    if (name === 'api.prepare-role-item') return { ok: `todo-${prepared++}` };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } } as any;
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const demo = () => Array.from(root.querySelectorAll('button')).find(item => item.textContent === 'Rate twelve ideas · demo');
  for (const _ of [1, 2]) {
    await vi.waitFor(() => expect(demo()?.disabled).toBe(false));
    demo()?.click();
    await vi.waitFor(() => expect(root.textContent).toContain('Recorded demo handoff'));
    await vi.waitFor(() => expect(demo()?.disabled).toBe(false));
  }
  expect(opened).toHaveLength(1); // one handoff scale per space, not one per click; the person's scale untouched
});
