/** S642 r2: a change that hides scores must not flash the new member batch (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('s642_F-SHA-5_new_batch_detail_never_flashes_while_scores_hide', async () => {
  const frame = { title: 'Shared', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimension = { id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  const entries = [{ id: 'e0', subject: 's0', title: 'First', body: '', link: null, origin: 'page' }, { id: 'e1', subject: 's1', title: 'Second', body: '', link: null, origin: 'page' }];
  let changed = false;
  let cellsReads = 0;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let listener: ((event: any) => void) | undefined;
  window.watane = { on: handler => { listener = handler; }, call: (async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: [{ id: 's', frame, entries: 1, 'own-rated': 1, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 's', space: 'shared:team', creator: 'me', frame, dimensions: [dimension], entries: changed ? entries : entries.slice(0, 1), roles: [] } };
    if (name === 'api.members') return { ok: [
      { key: 'me', convener: false, 'this-home': true, state: 'shared', seq: 1, seen: 1, reason: null },
      { key: 'other', convener: true, 'this-home': false, state: changed ? 'shared' : 'missing', seq: changed ? 2 : null, seen: changed ? 2 : null, reason: null },
    ] };
    if (name === 'api.cells') { cellsReads++; if (changed) await gate; return { ok: [] }; }
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.worklist') return { ok: changed && args.taker === 'self' ? [{ subject: 's1', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  history.replaceState(null, '', '/?space=shared%3Ateam&scale=s');
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.querySelector('.members-panel')?.textContent).toContain('missing: not shared yet'));
  expect(root.textContent).toContain('Hide scores');
  changed = true;
  listener?.({ type: 'event', function: 'scores-changed', args: { scale: 's' } });
  await vi.waitFor(() => expect(cellsReads).toBe(2));
  expect(root.querySelector('.members-panel')?.textContent).not.toContain('batch 2');
  release();
  await vi.waitFor(() => expect(root.textContent).toContain('Show scores'));
  expect(root.querySelector('.members-panel')?.textContent).not.toContain('batch 2');
  expect(root.querySelector('.members-panel')?.textContent).toContain('What members shared shows inside a scale once its scores show.');
});
