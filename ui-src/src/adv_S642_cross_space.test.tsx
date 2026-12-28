/** Adversary S642 r3: Back into a shown scale of another space must not show the previous space's batch detail (F-RAT-3, F-SHA-5; TECHNICAL 8). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('adv_S642_back_to_shown_scale_in_other_space_keeps_previous_batch_hidden', async () => {
  const frame = { title: 'B scale', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimension = { id: 'd', name: 'Impact', description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false };
  const entries = [{ id: 'e0', subject: 's0', title: 'First', body: '', link: null, origin: 'page' }];
  let gateCells = false;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  window.watane = { on: () => undefined, call: (async (name: string, args: any) => {
    if (name === 'api.page-scales') return { ok: args.space === 'shared:a'
      ? [{ id: 'xa', frame: { ...frame, title: 'A scale' }, entries: 3, 'own-rated': 0, ratings: null, splits: null }]
      : [{ id: 'yb', frame, entries: 1, 'own-rated': 0, ratings: null, splits: null }] };
    if (name === 'api.run-demo') return { err: 'not_demo' };
    if (name === 'api.get') return { ok: { id: 'yb', space: 'shared:b', creator: 'me', frame, dimensions: [dimension], entries, roles: [] } };
    if (name === 'api.members') return { ok: args.space === 'shared:a'
      ? [{ key: 'me', convener: false, 'this-home': true, state: 'missing', seq: null, seen: null, reason: null },
         { key: 'otherA', convener: true, 'this-home': false, state: 'shared', seq: 7, seen: 7, reason: null }]
      : [{ key: 'me', convener: true, 'this-home': true, state: 'missing', seq: null, seen: null, reason: null }] };
    if (name === 'api.cells') { if (gateCells) await gate; return { ok: [] }; }
    if (name === 'api.scores' || name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
    if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 's0', dimension: 'd', need: 'rate', reason: '', priority: 1 }] : [] };
    return { err: 'unexpected call' };
  }) as Window['watane']['call'] };
  history.replaceState(null, '', '/?space=shared%3Ab&scale=yb');
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  const button = (text: string) => Array.from(root.querySelectorAll('button')).find(b => b.textContent === text)!;
  await vi.waitFor(() => expect(button('Show scores')).toBeTruthy());
  button('Show scores').click();
  history.pushState(null, '', '/?space=shared%3Aa');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await vi.waitFor(() => expect(root.textContent).toContain('A scale'));
  await vi.waitFor(() => expect(root.querySelector('.members-panel')?.textContent).toContain('otherA'));
  expect(root.querySelector('.members-panel')?.textContent).not.toContain('batch 7');
  gateCells = true;
  history.pushState(null, '', '/?space=shared%3Ab&scale=yb');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await vi.waitFor(() => expect(root.textContent).toContain('Matrix and scores'));
  const shown = root.querySelector('.members-panel')?.textContent ?? '';
  release();
  expect(shown).not.toContain('batch 7');
});
