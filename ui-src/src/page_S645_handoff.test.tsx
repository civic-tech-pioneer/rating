/** S645 handoff navigation focus, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; vi.unstubAllGlobals(); document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test.each([false, true])('s645_f_pag_9_prepare_handoff_focus_respects_person_moved_%s', async moved => {
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ role: 'rater-one', answer: 5 }) }));
  const frame = { title: 'Rate twelve ideas', purpose: '', 'open-entries': true, preset: null, archived: false, muted: [] };
  const dimensions = ['importance', 'urgency', 'effort'].map(name => ({ id: name, name, description: '', low: 'low', high: 'high', direction: 'value', weight: 1000, dropped: false }));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let gets = 0;
  const calls: string[] = [];
  window.watane = { on: () => undefined, call: async (name: string) => {
    calls.push(name);
    if (name === 'api.page-scales' || name === 'api.scales') return { ok: [] };
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if (name === 'api.open-scale') return { ok: 's' };
    if (name === 'api.get') { if (++gets === 4) await gate; return { ok: { id: 's', space: 'rating-demo', creator: 'page', frame, dimensions, entries: [], roles: [] } }; }
    if (name === 'api.create') return { ok: 'item' };
    if (name === 'api.configure-role') return { ok: null };
    if (name === 'api.cells' || name === 'api.scores' || name === 'api.worklist') return { ok: [] };
    return { err: 'unexpected call' };
  } };
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root);
  await vi.waitFor(() => expect(root.textContent).toContain('Your scales'));
  const demo = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rate twelve ideas'))!;
  await vi.waitFor(() => expect(demo.getAttribute('aria-disabled')).toBe('false'));
  await vi.waitFor(() => expect(demo.disabled).toBe(false));
  demo.focus(); demo.click();
  await vi.waitFor(() => expect(gets).toBe(4));
  const space = Array.from(root.querySelectorAll('label')).find(label => label.textContent?.startsWith('Space'))!.querySelector('input')!;
  if (moved) space.focus();
  release();
  await vi.waitFor(() => expect(root.querySelector('.scale-heading')).not.toBeNull());
  await vi.waitFor(() => expect(document.activeElement).toBe(moved ? space : root.querySelector('.scale-heading'))); // F-PAG-9: handoff obeys the navigation focus rule.
  expect(calls.filter(name => name === 'api.run-demo')).toHaveLength(1);
});
